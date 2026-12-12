import test from "node:test";
import assert from "node:assert/strict";
import { dayNightAt } from "../src/environment/DayNightManager.js";
import { DURATION_MS } from "../src/waves/WaveData.js";
import WaveManager from "../src/waves/WaveManager.js";

test("마을 시각과 시야가 시간표를 따르고 일출 후에는 아침을 유지한다", () => {
    for (const [minute, clock, multiplier] of [
        [0, "00:00", 1], [3, "01:12", 1], [6, "02:24", 1.05],
        [9, "03:36", 1.15], [11, "04:24", 1.35], [12, "04:48", 1.6],
        [13, "05:12", 2], [14, "05:36", 3]
    ]) {
        const light = dayNightAt(minute * 60_000);
        assert.ok(light.label.endsWith(clock));
        assert.equal(light.radius, 248 * multiplier);
    }
    const dawn = dayNightAt(DURATION_MS);
    assert.equal(dawn.label, "일출  06:00");
    assert.equal(dawn.fullView, 1);
    assert.equal(dawn.sun, 1);
    for (const key of ["dark", "lamp", "blast", "mist"]) assert.equal(dawn[key], 0);
    assert.deepEqual(dayNightAt(DURATION_MS + 60_000), dawn);
});

test("새벽이 밝아지면 시야가 넓어지고 가로등과 폭발 조명이 점차 약해진다", () => {
    let prev = dayNightAt(0);
    for (let ms = 1000; ms <= DURATION_MS; ms += 1000) {
        const now = dayNightAt(ms);
        assert.ok(now.radius >= prev.radius && now.fullView >= prev.fullView);
        assert.ok(now.dark <= prev.dark && now.lamp <= prev.lamp && now.blast <= prev.blast);
        assert.ok(now.sun >= prev.sun && now.sun - prev.sun < 0.01);
        assert.ok(now.mist >= 0 && now.mist <= 1);
        prev = now;
    }
    assert.equal(dayNightAt(12 * 60_000).mist, 1);
});

test("배속 진행과 시간 이동으로 같은 시각에 도달하면 조명이 동일하다", () => {
    const waves = new WaveManager();
    waves.seek(12 * 60_000);
    waves.speed = 8;
    waves.advance(3750, 150, () => assert.fail("상한 초과"));
    const midway = dayNightAt(waves.elapsedMs);
    assert.equal(midway.label, "여명  05:00");
    assert.equal(midway.sun, 0.25);
    waves.seek(DURATION_MS);
    waves.seek(12.5 * 60_000);
    assert.deepEqual(dayNightAt(waves.elapsedMs), midway);
    waves.seek(0);
    assert.deepEqual(dayNightAt(waves.elapsedMs), dayNightAt(0));
});
