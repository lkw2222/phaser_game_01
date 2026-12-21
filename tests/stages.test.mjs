import test from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { STAGES, stageById } from "../src/stages/StageData.js";
import WaveManager from "../src/waves/WaveManager.js";
import EscapeZone from "../src/scenes/EscapeZone.js";

test("선택한 스테이지를 ID로 찾고 누락되거나 잘못된 선택은 시골 마을로 복구한다", () => {
    assert.equal(stageById().id, "village");
    assert.equal(stageById("unknown"), STAGES[0]);
    for (const stage of STAGES) {
        assert.equal(stageById(stage.id), stage);
        assert.ok(existsSync(new URL(`../public/assets/stages/${stage.preview}.png`, import.meta.url)));
    }
});

test("스테이지별 맵 크기와 출발점, 오른쪽 도로의 탈출 지점을 구분한다", () => {
    for (const [id, size, offset] of [["village", 3072, 0], ["forest", 3456, 280]]) {
        const { width, height, spawn } = stageById(id);
        assert.deepEqual([width, height], [size, size]);
        assert.deepEqual(spawn, { x: size / 2, y: size / 2 + offset });
        const exit = new EscapeZone({ x: size - 850, y: 512 }, [512], width);
        assert.equal(exit.x, size - 196);
    }
});

test("스테이지의 일반 적과 보스 일정을 따르고 재시작 시 진행 시간을 초기화한다", () => {
    const stage = {
        waves: [
            { startMs: 0, intervalMs: 1000, limit: 3, weights: { zombie: 100 } },
            { startMs: 1000, intervalMs: 500, limit: 3, weights: { dog: 100 } }
        ],
        bosses: [{ atMs: 1500, name: "boss" }]
    };
    const seen = [];
    const first = new WaveManager(stage);
    first.advance(1500, 0, type => seen.push(type), boss => seen.push(boss.name));
    assert.deepEqual(seen, ["zombie", "dog", "boss"]);
    const retry = new WaveManager(stage);
    assert.equal(retry.current, stage.waves[0]);
    assert.equal(retry.nextBoss, 0);
    assert.equal(retry.elapsedMs, 0);
});
