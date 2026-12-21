import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { ENEMY_DATA } from "../src/enemies/EnemyData.js";
import { WAVES } from "../src/waves/WaveData.js";

test("신규 적은 예정된 웨이브부터 등장한다", () => {
    const firstMinute = { zombie: 0, dog: 2, giant: 5, exploder: 7, screamer: 10 };
    for (const [type, minute] of Object.entries(firstMinute)) {
        assert.equal(WAVES.find(w => w.weights[type] > 0).startMs, minute * 60_000);
    }
    for (const wave of WAVES) {
        for (const type of Object.keys(wave.weights)) assert.ok(ENEMY_DATA[type], type);
    }
});

function dimensions(key, folder = "village") {
    const png = readFileSync(new URL(`../public/assets/${folder}/${key}.png`, import.meta.url));
    return [png.readUInt32BE(16), png.readUInt32BE(20)];
}

test("각 적의 이동, 특수 동작, 사망 시트와 파편 6장의 크기가 맞는다", () => {
    for (const { texture, frameWidth, frameHeight, folder } of Object.values(ENEMY_DATA)) {
        const original = texture === "zombie";
        const size = original ? 24 : 48;
        assert.deepEqual(dimensions(texture, folder), [frameWidth * (original ? 2 : 8), frameHeight], texture);
        assert.deepEqual(dimensions(`${texture}-parts`, folder), [size * 6, size], texture);
    }
    assert.deepEqual(dimensions("zombie-fall"), [64 * 4, 44]);
});
