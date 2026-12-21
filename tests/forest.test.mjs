import test from "node:test";
import assert from "node:assert/strict";
import { stageById } from "../src/stages/StageData.js";
import { CLEARING, EXIT_ROADS, TRAILS, inClearing, onTrail, surfaceSlide } from "../src/stages/ForestLayout.js";
import EscapeZone from "../src/scenes/EscapeZone.js";

const forest = stageById("forest");

test("숲길은 별도 지형을 쓰며 출발점은 공터 남쪽의 흙길에 있다", () => {
    assert.equal(stageById("village").terrain, "village");
    assert.equal(forest.terrain, "forest");
    const { x, y } = forest.spawn;
    assert.ok(inClearing(x, y) && onTrail(x, y));
    assert.equal(CLEARING.x, forest.width / 2);
    assert.equal(CLEARING.y, forest.height / 2);
    assert.ok(y > CLEARING.y);
    assert.ok(!onTrail(CLEARING.x, CLEARING.y, 110));
    assert.ok(surfaceSlide(x, y) < surfaceSlide(CLEARING.x, CLEARING.y));
    assert.ok(surfaceSlide(CLEARING.x, CLEARING.y) < surfaceSlide(300, 300));
});

test("모든 숲길이 중앙 순환로까지 이어져 있고 길 중간에 끊긴 구간이 없다", () => {
    const ring = TRAILS.find(t => t.points.every(([x, y]) => inClearing(x, y)));
    assert.ok(ring);
    assert.deepEqual(ring.points[0], ring.points.at(-1));
    const visited = new Set([ring]);
    for (const trail of visited) {
        for (const other of TRAILS) {
            if (visited.has(other)) continue;
            if (other.points.some(([x, y]) => trail.points.some(([u, v]) => u === x && v === y))) {
                visited.add(other);
            }
        }
    }
    assert.equal(visited.size, TRAILS.length);
    for (const { points, radius } of TRAILS) {
        for (let i = 1; i < points.length; i++) {
            const [x, y] = points[i], [u, v] = points[i - 1];
            assert.ok(Math.hypot(x - u, y - v) < radius);
        }
    }
});

test("동서 양쪽 탈출 구역의 네 모서리가 모두 흙길 위에 놓인다", () => {
    for (const y of EXIT_ROADS) {
        for (const x of [196, forest.width - 196]) {
            const player = { x: x < forest.width / 2 ? x + 680 : x - 680, y };
            const exit = new EscapeZone(player, EXIT_ROADS, forest.width);
            assert.deepEqual([exit.x, exit.y], [x, y]);
            for (const dx of [-exit.halfWidth, exit.halfWidth]) {
                for (const dy of [-exit.halfHeight, exit.halfHeight]) assert.ok(onTrail(x + dx, y + dy));
            }
        }
    }
});
