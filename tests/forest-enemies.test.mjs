import test from "node:test";
import assert from "node:assert/strict";
import Geom from "phaser/src/geom/index.js";
import { ENEMY_DATA } from "../src/enemies/EnemyData.js";
import { splitPositions } from "../src/enemies/LarvaSpawn.js";
import { stageById } from "../src/stages/StageData.js";
import { FOREST_OBSTACLES } from "../src/stages/ForestObstacles.js";
import { pickEnemy } from "../src/waves/WaveManager.js";
import { rocketStep } from "../src/weapons/EnemyRocket.js";

const forest = stageById("forest");
const bounds = new Geom.Rectangle(0, 0, forest.width, forest.height);
const walls = FOREST_OBSTACLES.map(({ x, y, width, height }) =>
    new Geom.Rectangle(x - width / 2, y - height, width, height));

test("숲길 전용 적은 2분, 4분, 7분에 합류하고 마을과 분리된다", () => {
    const village = stageById("village");
    const first = { zombie: 0, maggot: 2, bird: 4, soldier: 7 };
    for (const [type, minute] of Object.entries(first)) {
        assert.equal(forest.waves.find(w => w.weights[type]).startMs, minute * 60_000);
        if (type !== "zombie") assert.ok(village.waves.every(w => !w.weights[type]));
    }
    for (const [i, wave] of forest.waves.entries()) {
        const counts = {};
        for (let n = 0; n < 100; n++) {
            const key = pickEnemy(wave.weights, (n + 0.5) / 100);
            assert.ok(ENEMY_DATA[key] && key in first);
            counts[key] = (counts[key] ?? 0) + 1;
        }
        assert.deepEqual(counts, wave.weights);
        for (const prop of ["startMs", "limit"]) assert.equal(wave[prop], village.waves[i][prop]);
        if (wave.weights.soldier) assert.ok(wave.soldierLimit >= 2 && wave.soldierLimit <= 5);
    }
});

test("숲길의 모든 밑동과 맵 모서리에서도 유충 두 마리가 겹치지 않고 분리된다", () => {
    const parent = ENEMY_DATA.maggot, child = ENEMY_DATA.larva;
    const w = parent.bodyWidth / 2, h = parent.bodyHeight / 2;
    const points = [w, forest.width - w].flatMap(x => [h, forest.height - h].map(y => ({ x, y })));
    for (const rect of walls) {
        for (const x of [rect.left - w, rect.right + w]) points.push({ x, y: rect.centerY });
        for (const y of [rect.top - h, rect.bottom + h]) points.push({ x: rect.centerX, y });
    }
    for (const p of points) {
        const pair = splitPositions(p, walls, bounds);
        assert.equal(pair.length, 2);
        const bodies = pair.map(({ x, y }) => new Geom.Rectangle(x - child.bodyWidth / 2,
            y - child.bodyHeight / 2, child.bodyWidth, child.bodyHeight));
        assert.ok(!Geom.Intersects.RectangleToRectangle(...bodies));
        for (const body of bodies) {
            assert.ok(body.left >= 0 && body.top >= 0 && body.right <= bounds.width && body.bottom <= bounds.height);
            assert.ok(walls.every(rect => !Geom.Intersects.RectangleToRectangle(rect, body)));
        }
    }
});

test("대전차 로켓은 엄폐물을 뚫지 않으며 지나가는 차체와 먼저 만나면 직격한다", () => {
    const from = { x: 10, y: 20 }, target = { x: 280, y: 20 };
    const wall = new Geom.Rectangle(150, 17, 10, 6);
    const player = new Geom.Rectangle(220, 0, 54, 48);
    const stopped = rocketStep(from, target, 300, player, [wall]);
    assert.deepEqual(stopped, { x: 150, y: 20, wall: true, direct: false, arrived: true });
    player.x = 70;
    const hit = rocketStep(from, target, 300, player, [wall]);
    assert.equal(hit.x, 70);
    assert.ok(hit.direct && hit.arrived && !hit.wall);
});

test("전차가 회피하면 로켓은 프레임 속도와 무관하게 처음 조준한 곳에서 끝난다", () => {
    const target = { x: 60, y: 80 };
    const player = new Geom.Rectangle(0, 150, 54, 48);
    for (const fps of [30, 60, 144]) {
        let p = { x: 0, y: 0 }, frames = 0;
        while (!p.arrived && frames < fps) {
            p = rocketStep(p, target, ENEMY_DATA.soldier.rocketSpeed / fps, player, []);
            frames++;
        }
        assert.deepEqual(p, { ...target, wall: false, direct: false, arrived: true });
        assert.equal(frames, Math.ceil(100 * fps / ENEMY_DATA.soldier.rocketSpeed));
    }
});
