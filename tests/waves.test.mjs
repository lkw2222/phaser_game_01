import test from "node:test";
import assert from "node:assert/strict";
import WaveManager, { pickEnemy } from "../src/waves/WaveManager.js";
import { DURATION_MS, WAVES } from "../src/waves/WaveData.js";
import { stageById } from "../src/stages/StageData.js";

test("마을 보스는 등장 5초 전부터 예고하고 등장한 보스는 시간을 되감아도 다시 예고하지 않는다", () => {
    const waves = new WaveManager(stageById("village"));
    for (const boss of waves.bosses) {
        waves.seek(boss.atMs - 5001);
        assert.equal(waves.upcomingBoss, null);
        waves.advance(1, 0);
        assert.equal(waves.upcomingBoss, boss);
        waves.seek(boss.atMs - 1);
        assert.equal(waves.upcomingBoss, boss);
        waves.advance(1, 0, null, stats => stats === boss);
        assert.equal(waves.upcomingBoss, null);
        waves.seek(boss.atMs - 3000);
        assert.equal(waves.upcomingBoss, null);
    }
});

test("숲길은 보스가 나타날 때 경보를 울리므로 사전 경고가 없다", () => {
    const waves = new WaveManager(stageById("forest"));
    for (const boss of waves.bosses) {
        waves.seek(boss.atMs - 1000);
        assert.equal(waves.upcomingBoss, null);
    }
});

test("15분 동안 각 시간대의 생성 주기와 비율을 지킨다", () => {
    assert.equal(DURATION_MS, 900_000);
    assert.deepEqual(WAVES.map(w => w.startMs / 60_000), [0, 2, 4, 5, 7, 9, 10, 14]);
    assert.deepEqual(WAVES.map(w => w.intervalMs), [2000, 1000, 700, 850, 600, 470, 420, 300]);
    for (const { weights } of WAVES) {
        const counts = {};
        for (let i = 0; i < 100; i++) {
            const type = pickEnemy(weights, (i + 0.5) / 100);
            counts[type] = (counts[type] ?? 0) + 1;
        }
        assert.deepEqual(counts, weights);
    }
    const waves = new WaveManager();
    const totals = WAVES.map(() => 0);
    // 처치가 충분히 빠를 때를 가정하고 경계에 맞지 않는 프레임 간격으로 진행한다.
    while (waves.elapsedMs < DURATION_MS + 1000) {
        waves.advance(137, 0, () => {
            totals[waves.index]++;
            return true;
        });
    }
    assert.deepEqual(totals, [60, 120, 85, 141, 200, 127, 571, 200]);
    assert.equal(waves.current, undefined);
    waves.advance(5000, 0, () => assert.fail("종료 후 생성"));
});

test("숲길의 모든 웨이브를 순서대로 진행하면 세 보스가 한 번씩 등장하고 일반 적 생성이 끝난다", () => {
    const forest = stageById("forest");
    const waves = new WaveManager(forest);
    const totals = forest.waves.map(() => 0);
    const bosses = [];
    while (waves.elapsedMs < DURATION_MS + 1000) {
        waves.advance(137, 0, () => {
            totals[waves.index]++;
            return true;
        }, boss => {
            assert.ok(waves.elapsedMs >= boss.atMs && waves.elapsedMs - boss.atMs < 137);
            bosses.push(boss);
            return true;
        });
    }
    assert.deepEqual(totals, [60, 111, 73, 153, 200, 127, 571, 200]);
    assert.deepEqual(bosses, forest.bosses);
    assert.equal(waves.current, undefined);
    waves.advance(5000, 0, () => assert.fail("종료 후 생성"), () => assert.fail("보스 재등장"));
});

test("생성 상한 및 위치 탐색 실패 시 다음 주기로 미룬다", () => {
    const waves = new WaveManager();
    const limit = waves.current.limit;
    let count = 0;
    const spawn = () => { count++; return true; };
    waves.advance(10_000, limit - 1, spawn);
    assert.equal(count, 1);
    waves.advance(2000, limit, spawn);
    waves.advance(1999, 0, spawn);
    assert.equal(count, 1);
    waves.advance(1, 0, () => false);
    waves.advance(1999, 0, spawn);
    assert.equal(count, 1);
    waves.advance(1, 0, spawn);
    assert.equal(count, 2);
});

test("시간 이동은 누적 생성을 건너뛰고 배속은 경계를 넘어서도 적용한다", () => {
    const waves = new WaveManager();
    waves.speed = 4;
    waves.seek(239_500);
    waves.advance(299, 0, () => assert.fail("경계에서 너무 이른 생성"));
    assert.equal(waves.index, 2);
    let count = 0;
    waves.advance(1, 0, () => { count++; return true; });
    assert.equal(count, 1);
    waves.seek(DURATION_MS + 100);
    assert.equal(waves.current, undefined);
    waves.seek(840_000);
    assert.equal(waves.index, 7);
    waves.seek(-1);
    assert.equal(waves.elapsedMs, 0);
    assert.equal(waves.index, 0);
    waves.advance(499, 0, () => assert.fail("되감기 전 시간 잔여분"));
});
