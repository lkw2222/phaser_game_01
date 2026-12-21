import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dayNightAt } from "../src/environment/DayNightManager.js";
import { forestWind } from "../src/environment/ForestWind.js";
import { forestMix } from "../src/audio/ForestAmbience.js";

test("밤부터 일출 이후까지 돌풍 세기에 맞춰 안개와 잎의 이동량이 증가한다", () => {
    assert.equal(forestWind(0).drift, 0);
    for (let ms = 0; ms < 960000; ms += 250) {
        const wind = forestWind(ms);
        assert.ok(wind.gust >= 0 && wind.gust <= 1);
        const next = forestWind(ms + 1);
        const speed = (next.drift - wind.drift) * 1000;
        assert.ok(speed >= -1e-8 && Math.abs(speed - wind.gust) < 0.001);
    }
    assert.ok(forestWind(915000).drift > forestWind(900000).drift);
});

test("밤벌레 소리는 여명에 새소리로 바뀌며 환경음은 전투 중에 줄어든다", () => {
    const mixAt = (ms, battle = false) => forestMix(dayNightAt(ms, "forest"), 0.5, 100, battle);
    const night = mixAt(0);
    const dawn = mixAt(720000);
    const day = mixAt(900000);
    assert.ok(night.crickets > dawn.crickets && dawn.crickets > 0);
    assert.ok(day.birds > dawn.birds && dawn.birds > 0);
    assert.equal(night.birds, 0);
    assert.equal(day.crickets, 0);
    const battle = mixAt(720000, true);
    for (const key of Object.keys(dawn)) assert.ok(dawn[key] > battle[key]);
});

test("탑에서 멀어지면 전기 소리가 사라지고 바람 소리는 돌풍에 반응한다", () => {
    const mix = (distance, gust = 0) => forestMix(dayNightAt(0, "forest"), gust, distance, false);
    assert.ok(mix(0).hum > mix(250).hum && mix(250).hum > 0);
    assert.equal(mix(475).hum, 0);
    assert.equal(mix(1300).hum, 0);
    assert.ok(mix(0, 1).wind > mix(0).wind);
});

test("숲길 효과음 다섯 개가 재생 가능한 길이의 PCM 데이터를 포함한다", () => {
    for (const key of ["wind", "crickets", "hum", "birds", "alert"]) {
        const path = new URL(`../public/assets/sounds/effect/forest-${key}.wav`, import.meta.url);
        const wav = readFileSync(path);
        assert.equal(wav.toString("ascii", 8, 12), "WAVE");
        assert.equal(wav.readUInt16LE(20), 1);
        assert.equal(wav.readUInt32LE(40), wav.length - 44);
        assert.ok(wav.length - 44 > wav.readUInt32LE(28));
    }
});
