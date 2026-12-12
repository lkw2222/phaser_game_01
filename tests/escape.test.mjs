import test from "node:test";
import assert from "node:assert/strict";
import { BOSSES } from "../src/enemies/BossData.js";
import { DURATION_MS } from "../src/waves/WaveData.js";
import EscapeZone from "../src/scenes/EscapeZone.js";

const roads = [512, 1536, 2560];
const width = 3072;

test("탈출을 여는 보스는 마지막 웨이브 종료 시점의 한 마리뿐이다", () => {
    assert.deepEqual(BOSSES.filter(boss => boss.isFinal).map(boss => boss.atMs), [DURATION_MS]);
});

test("세 도로의 양끝 모두 탈출 가능하고, 전차 바로 앞의 출구는 선택하지 않는다", () => {
    for (const y of roads) {
        for (const direction of [-1, 1]) {
            const x = width / 2 + direction * 480;
            const zone = new EscapeZone({ x, y }, roads, width);
            assert.equal(zone.y, y);
            assert.equal(zone.direction, direction);
            assert.ok(zone.x > zone.halfWidth && zone.x < width - zone.halfWidth);
            assert.ok(zone.halfHeight < 62);
            const next = new EscapeZone(zone, roads, width);
            assert.equal(next.x, zone.x);
            assert.equal(Math.abs(next.y - zone.y), 1024);
            assert.ok(next.distanceTo(zone) > 0);
        }
    }
});

test("표시된 구역의 경계까지 도달하면 남은 거리가 0이다", () => {
    const zone = new EscapeZone({ x: 1536, y: 1536 }, roads, width);
    assert.equal(zone.distanceTo(zone), 0);
    for (const dx of [-1, 1]) {
        for (const dy of [-1, 1]) {
            const x = zone.x + dx * zone.halfWidth;
            const y = zone.y + dy * zone.halfHeight;
            assert.equal(zone.distanceTo({ x, y }), 0);
            assert.equal(zone.distanceTo({ x: x + dx, y }), 1);
            assert.equal(zone.distanceTo({ x: x + 3 * dx, y: y + 4 * dy }), 5);
        }
    }
});
