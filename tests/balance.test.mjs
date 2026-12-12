import test from "node:test";
import assert from "node:assert/strict";
import { requiredExp } from "../src/upgrades/Progression.js";
import { BOSSES } from "../src/enemies/BossData.js";
import { ENEMY_DATA } from "../src/enemies/EnemyData.js";
import { WAVES, DURATION_MS } from "../src/waves/WaveData.js";
import { SHOP_DATA } from "../src/shop/ShopData.js";

function expectedStat(wave, stat) {
    return Object.entries(wave.weights).reduce((total, [type, pct]) =>
        total + ENEMY_DATA[type][stat] * pct / 100, 0);
}

test("초반 레벨업 속도는 유지하고 8레벨 이후 필요 경험치는 일정하게 늘어난다", () => {
    assert.deepEqual(Array.from({ length: 8 }, (_, i) => requiredExp(i + 1)),
        [10, 15, 22, 33, 50, 75, 113, 170]);
    for (let level = 8; level < 30; level++) {
        assert.equal(requiredExp(level + 1) - requiredExp(level), 60);
    }
});

test("일반 적의 초당 기대 체력은 계속 증가하되 5분부터 한 번에 50% 넘게 뛰지 않는다", () => {
    let previous = 0;
    for (const wave of WAVES) {
        const pressure = expectedStat(wave, "hp") * 1000 / wave.intervalMs;
        assert.ok(pressure > previous);
        if (wave.startMs >= 300_000) assert.ok(pressure <= previous * 1.5);
        previous = pressure;
    }
});

test("소환과 생성 상한을 제외한 기준 성장 곡선은 보스 직전 Lv.9, 13, 17이다", () => {
    let level = 1;
    let exp = 0;
    const levels = [];
    WAVES.forEach((wave, index) => {
        const end = WAVES[index + 1]?.startMs ?? DURATION_MS;
        const count = Math.floor((end - wave.startMs) / wave.intervalMs);
        exp += expectedStat(wave, "exp") * count;
        while (exp >= requiredExp(level)) exp -= requiredExp(level++);
        const boss = BOSSES.find(b => b.atMs === end);
        if (boss) {
            levels.push(level);
            exp += boss.exp;
        }
    });
    assert.deepEqual(levels, [9, 13, 17]);
});

test("첫 보스 보상으로 두 보급을 함께 살 수 있고 체력 회복은 더 비싸다", () => {
    const prices = Object.fromEntries(SHOP_DATA.map(item => [item.key, item.price]));
    assert.equal(prices.mainAmmo, prices.subAmmo);
    assert.ok(prices.mainAmmo + prices.subAmmo <= BOSSES[0].reward[0]);
    assert.ok(prices.hp > BOSSES[0].reward[0]);
});
