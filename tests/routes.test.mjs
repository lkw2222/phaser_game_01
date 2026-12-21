import test from "node:test";
import assert from "node:assert/strict";
import Geom from "phaser/src/geom/index.js";
import VillageRoutes from "../src/utils/VillageRoutes.js";

globalThis.Phaser = { Geom };

const obstacles = [
    new Geom.Rectangle(0, 240, 60, 14),
    new Geom.Rectangle(120, 72, 64, 80),
    new Geom.Rectangle(260, 240, 14, 14),
    new Geom.Rectangle(461, 288, 50, 96)
];

test("일반·대형·보스 경로 지도의 경계와 장애물 셀이 중심점 검사와 일치한다", () => {
    for (const clearance of [13, 20, 32]) {
        const routes = new VillageRoutes(512, 384, obstacles, clearance);
        const edge = Math.max(16, clearance);
        for (let i = 0; i < routes.blocked.length; i++) {
            const { x, y } = routes.center(i);
            const blocked = x < edge || y < edge || x > 512 - edge || y > 384 - edge ||
                routes.padded.some(rect => rect.contains(x, y));
            assert.equal(Boolean(routes.blocked[i]), blocked);
        }
    }
});

test("장애물 후보를 줄여도 모서리와 수평·수직 선분의 판정은 동일하다", () => {
    const routes = new VillageRoutes(512, 384, obstacles);
    const points = [0, 72, 120, 152, 184, 240, 261, 320].flatMap(x =>
        [0, 72, 128, 152, 240, 254, 380].map(y => ({ x, y })));
    for (const a of points) {
        for (const b of points) {
            const line = new Geom.Line(a.x, a.y, b.x, b.y);
            const blocked = obstacles.some(rect => Geom.Intersects.LineToRectangle(line, rect));
            assert.equal(routes.clear(a, b), !blocked);
        }
    }
});

test("부분 탐색은 다음 적에게 이어지고 목표가 바뀌면 새 경로를 찾는다", () => {
    const routes = new VillageRoutes(512, 384, obstacles);
    const goal = routes.index({ x: 88, y: 120 });
    const near = routes.index({ x: 88, y: 136 });
    const far = routes.index({ x: 408, y: 120 });
    routes.rebuild(goal);
    assert.ok(routes.findPathTo(near));
    assert.equal(routes.next[far], -1);
    const first = routes.head;
    assert.ok(routes.findPathTo(far));
    assert.ok(routes.head > first);
    const last = routes.head;
    assert.ok(routes.findPathTo(near));
    assert.equal(routes.head, last);
    let i = far;
    for (let n = 0; n < routes.next.length && i !== goal; n++) {
        assert.equal(routes.blocked[i], 0);
        assert.ok(routes.steps.includes(routes.next[i] - i));
        i = routes.next[i];
    }
    assert.equal(i, goal);
    routes.rebuild(far);
    assert.equal(routes.next[near], -1);
    assert.equal(routes.next[far], far);
    assert.equal(routes.head, 0);
});

test("보스가 벽이나 맵 끝에 붙은 전차를 추적할 때 막힌 칸을 열지 않고 우회 경로를 공유한다", () => {
    const routes = new VillageRoutes(512, 384, obstacles, 32);
    const enemy = { x: 360, y: 120 };
    for (const player of [{ x: 93, y: 120 }, { x: 27, y: 24 }]) {
        const requested = routes.index(player);
        assert.equal(routes.blocked[requested], 1);
        const target = routes.waypoint(enemy, player);
        assert.notDeepEqual(target, enemy);
        assert.ok(routes.clear(enemy, target, routes.padded));
        assert.equal(routes.blocked[routes.goal], 0);
        assert.ok(routes.clear(routes.center(routes.goal), player));
        assert.equal(routes.next[requested], -1);
        const processed = routes.head;
        assert.deepEqual(routes.waypoint(enemy, player), target);
        assert.equal(routes.head, processed);
    }
});

test("직선 구간이 끊긴 벽의 반대편에 적을 두면 벽을 뚫는 이동을 지시하지 않는다", () => {
    const routes = new VillageRoutes(512, 384, [new Geom.Rectangle(220, 0, 40, 384)]);
    const enemy = { x: 300, y: 216 };
    assert.equal(routes.waypoint(enemy, { x: 124, y: 240 }), enemy);
});

test("조준선과 보스 돌진은 인덱스 순서에 상관없이 가장 가까운 충돌면에서 끝난다", () => {
    const routes = new VillageRoutes(512, 384, obstacles);
    const points = [{ x: -20, y: 248 }, { x: 500, y: 248 }, { x: 130, y: 100 },
        { x: 184, y: 72 }, { x: 184, y: 350 }, { x: 600, y: 408 }, { x: 0, y: 0 }];
    for (const rectangles of [routes.footprints, routes.padded]) {
        for (const a of points) for (const b of points) {
            const line = new Geom.Line(a.x, a.y, b.x, b.y);
            const hits = rectangles.flatMap(rect => Geom.Intersects.GetLineToRectangle(line, rect));
            const distance = p => Math.hypot(p.x - a.x, p.y - a.y);
            assert.deepEqual(routes.firstContact(a, b, rectangles), hits.sort((u, v) => distance(u) - distance(v))[0]);
        }
    }
});
