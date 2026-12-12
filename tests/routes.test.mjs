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
