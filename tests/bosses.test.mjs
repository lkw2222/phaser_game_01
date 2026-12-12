import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { BOSSES } from "../src/enemies/BossData.js";
import WaveManager from "../src/waves/WaveManager.js";

test("일반 적 상한에서도 5, 10, 15분에 보스를 각각 한 번 생성한다", () => {
    const waves = new WaveManager();
    const spawned = [];
    const step = ms => waves.advance(ms, 150, () => assert.fail("일반 적 상한 초과"),
        stats => spawned.push(stats.hp));
    for (let i = 0; i < 3; i++) {
        step(299999);
        assert.equal(spawned.length, i);
        step(1);
        assert.equal(spawned.length, i + 1);
    }
    assert.equal(waves.current, undefined);
    step(60000);
    waves.seek(0);
    step(900000);
    assert.deepEqual(spawned, [3000, 6000, 12000]);
});

test("한 프레임에 여러 구간을 넘은 경우와 생성 위치가 없는 경우를 처리한다", () => {
    const waves = new WaveManager();
    const attempts = [];
    const spawn = stats => {
        attempts.push(stats.atMs);
        return attempts.length !== 2;
    };
    waves.speed = 8;
    waves.advance(112500, 150, () => false, spawn);
    assert.deepEqual(attempts, [300000, 600000]);
    waves.advance(16, 150, () => false, spawn);
    assert.deepEqual(attempts, [300000, 600000, 600000, 900000]);
});

test("테스트 모드에서 15분으로 건너뛰면 최종 보스만 생성한다", () => {
    const waves = new WaveManager();
    const bosses = [];
    waves.seek(900000);
    waves.advance(16, 0, () => false, stats => bosses.push(stats));
    assert.deepEqual(bosses, [BOSSES[2]]);
});

test("보스별 8개 동작과 파편 6개가 설정 크기에 맞는다", () => {
    function dimensions(key) {
        const png = readFileSync(new URL(`../public/assets/village/${key}.png`, import.meta.url));
        return [png.readUInt32BE(16), png.readUInt32BE(20)];
    }
    for (const { texture, frameWidth, frameHeight, partsSize } of BOSSES) {
        assert.deepEqual(dimensions(texture), [8 * frameWidth, frameHeight]);
        assert.deepEqual(dimensions(texture + "-parts"), [6 * partsSize, partsSize]);
    }
});
