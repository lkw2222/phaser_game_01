import test from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import Geom from "phaser/src/geom/index.js";
import { stageById } from "../src/stages/StageData.js";
import { FOREST_OBSTACLES, POWER_LINES } from "../src/stages/ForestObstacles.js";
import { CLEARING, EXIT_ROADS, inClearing, TRAILS } from "../src/stages/ForestLayout.js";
import EscapeZone from "../src/scenes/EscapeZone.js";
import VillageRoutes from "../src/utils/VillageRoutes.js";
import { ENEMY_DATA } from "../src/enemies/EnemyData.js";
import { FOREST_BOSSES } from "../src/enemies/BossData.js";

globalThis.Phaser = { Geom };
const { width, height, spawn } = stageById("forest");
const groundEnemies = [ENEMY_DATA.zombie, ENEMY_DATA.maggot, ENEMY_DATA.larva, ENEMY_DATA.soldier,
    ...FOREST_BOSSES];
const footprints = FOREST_OBSTACLES.map(({ x, y, width: w, height: h }) =>
    new Geom.Rectangle(x - w / 2, y - h, w, h));

test("공터에는 송신탑만 두고 흙길과 맵 가장자리의 이동 공간을 비워 둔다", () => {
    assert.deepEqual(new Set(FOREST_OBSTACLES.map(o => o.kind)), new Set(["house", "rock", "tree", "radio", "pylon"]));
    for (const [index, rect] of footprints.entries()) {
        const { name } = FOREST_OBSTACLES[index];
        assert.ok(existsSync(new URL(`../public/assets/forest/${name}.png`, import.meta.url)));
        assert.ok(rect.left > 80 && rect.top > 80 && rect.right < width - 80 && rect.bottom < height - 80);
        const x = Math.max(rect.left, Math.min(width / 2, rect.right));
        const y = Math.max(rect.top, Math.min(height / 2, rect.bottom));
        assert.equal(inClearing(x, y), FOREST_OBSTACLES[index].kind === "radio");
        for (const { radius, points } of TRAILS) {
            for (const [px, py] of points) {
                const dx = Math.max(rect.left - px, 0, px - rect.right);
                const dy = Math.max(rect.top - py, 0, py - rect.bottom);
                assert.ok(dx * dx + dy * dy > (radius + 30) ** 2);
            }
        }
    }
});

test("송신탑 기초는 공터 중앙에 있고 출발 위치와 순환로 사이에 전차가 지날 수 있다", () => {
    const radio = footprints.filter((_, i) => FOREST_OBSTACLES[i].kind === "radio");
    assert.equal(radio.length, 1);
    assert.equal(radio[0].centerX, CLEARING.x);
    assert.equal(radio[0].centerY, CLEARING.y);
    const routes = new VillageRoutes(width, height, footprints, 32);
    assert.ok(routes.clear(spawn, { x: CLEARING.x, y: radio[0].bottom + 40 }, routes.padded));
    assert.ok(!routes.clear(spawn, CLEARING));
});

test("전차가 출발점에서 네 탈출 구역까지 차체가 장애물에 걸리지 않는 경로가 있다", () => {
    const routes = new VillageRoutes(width, height, footprints, 27);
    const start = routes.index(spawn);
    routes.rebuild(start);
    for (const y of EXIT_ROADS) {
        for (const x of [900, width - 900]) {
            const exit = new EscapeZone({ x, y }, EXIT_ROADS, width);
            let cell = routes.index(exit);
            assert.ok(routes.findPathTo(cell));
            assert.ok(routes.clear(exit, routes.center(cell), routes.padded));
            while (cell !== start) {
                const next = routes.next[cell];
                assert.ok(routes.distance[next] < routes.distance[cell]);
                assert.ok(routes.clear(routes.center(cell), routes.center(next), routes.padded));
                cell = next;
            }
            assert.ok(routes.clear(routes.center(cell), spawn, routes.padded));
        }
    }
});

test("송전탑은 각 전선에서 서쪽부터 이어지며 기초 주변에 우회할 공간이 있다", () => {
    for (const line of POWER_LINES) {
        assert.ok(line.length >= 2);
        for (let i = 1; i < line.length; i++) assert.ok(line[i][0] - line[i - 1][0] > 236);
    }
    const pylons = FOREST_OBSTACLES.filter(o => o.kind === "pylon");
    assert.deepEqual(pylons.map(({ x, y }) => [x, y]), POWER_LINES.flat());
    for (const [i, rect] of footprints.entries()) {
        if (FOREST_OBSTACLES[i].kind !== "pylon") continue;
        for (const other of footprints) {
            if (rect === other) continue;
            const dx = Math.max(rect.left - other.right, other.left - rect.right, 0);
            const dy = Math.max(rect.top - other.bottom, other.top - rect.bottom, 0);
            assert.ok(Math.hypot(dx, dy) >= 80);
        }
    }
});

test("장애물의 밑동은 사격을 막고 경계 바깥은 통과시킨다", () => {
    const routes = new VillageRoutes(width, height, footprints);
    for (const rect of footprints) {
        const left = rect.left - 8, right = rect.right + 8;
        const clearAt = y => routes.clear({ x: left, y }, { x: right, y });
        assert.equal(clearAt(rect.centerY), false);
        assert.equal(clearAt(rect.top - 1), true);
        assert.equal(clearAt(rect.bottom + 1), true);
    }
});

test("일반 적부터 보스까지 이동 가능한 모든 칸에서 공터로 돌아올 수 있다", () => {
    for (const clearance of [13, 20, 32]) {
        const routes = new VillageRoutes(width, height, footprints, clearance);
        const goal = routes.index(spawn);
        assert.equal(routes.blocked[goal], 0);
        routes.rebuild(goal);
        for (let i = 0; i < routes.blocked.length; i++) {
            if (!routes.blocked[i]) assert.ok(routes.findPathTo(i));
        }
    }
});

test("밑동에 붙은 전차까지 네 방향에서 접근할 때 모서리에서 맴돌거나 몸이 겹치지 않는다", () => {
    const base = new VillageRoutes(width, height, footprints);
    for (const stats of groundEnemies) {
        const routes = base.forBody(stats);
        const step = stats.speed / 10; // 100ms마다 방향을 갱신한다.
        const range = stats.range ?? 85;
        for (const rect of footprints) {
            const { left, right, top, bottom, centerX: x, centerY: y } = rect;
            for (const [sx, sy, tx, ty] of [
                [left - 64, y, right + 27, y], [right + 64, y, left - 27, y],
                [x, top - 64, x, bottom + 24], [x, bottom + 64, x, top - 24]
            ]) {
                const enemy = { x: sx, y: sy }, goal = { x: tx, y: ty };
                const arrived = () => Math.hypot(enemy.x - tx, enemy.y - ty) <= range && routes.clear(enemy, goal);
                const label = `${stats.texture} (${sx},${sy}) → (${tx},${ty})`;
                for (let travel = 0; travel < 700 && !arrived(); travel += step) {
                    const target = routes.waypoint(enemy, goal);
                    const dx = target.x - enemy.x, dy = target.y - enemy.y;
                    const ratio = Math.min(1, step / Math.hypot(dx, dy));
                    enemy.x += dx * ratio;
                    enemy.y += dy * ratio;
                    assert.ok(Math.abs(enemy.x - x) >= (rect.width + stats.bodyWidth) / 2 ||
                        Math.abs(enemy.y - y) >= (rect.height + stats.bodyHeight) / 2, label);
                }
                assert.ok(arrived(), label);
            }
        }
    }
});

test("장애물 모서리에 밀착한 적은 몸이 걸리는 방향으로 파고들지 않고 빠져나온다", () => {
    const base = new VillageRoutes(width, height, footprints);
    for (const stats of groundEnemies) {
        const routes = base.forBody(stats);
        for (const rect of footprints) {
            const enemy = { x: rect.right + stats.bodyWidth / 2 - 1, y: rect.top - stats.bodyHeight / 2 };
            const target = routes.waypoint(enemy, { x: rect.left - 27, y: rect.bottom });
            assert.ok(target.x >= enemy.x && target.y <= enemy.y);
            assert.ok(routes.clear(target, target, routes.padded));
        }
    }
});
