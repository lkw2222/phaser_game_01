import test from "node:test";
import assert from "node:assert/strict";
import { requiredExp } from "../src/upgrades/Progression.js";
import { BOSSES, FOREST_BOSSES } from "../src/enemies/BossData.js";
import { ENEMY_DATA } from "../src/enemies/EnemyData.js";
import { WAVES, FOREST_WAVES, DURATION_MS } from "../src/waves/WaveData.js";
import { SHOP_DATA } from "../src/shop/ShopData.js";
import { BURROW } from "../src/enemies/LeechAttack.js";
import { Drive } from "../src/units/Movement.js";
import { VEHICLES } from "../src/units/Vehicles.js";

function expectedStat(wave, stat) {
    return Object.entries(wave.weights).reduce((total, [type, pct]) =>
        total + (ENEMY_DATA[type][stat] + (type === "maggot" ? 2 * ENEMY_DATA.larva[stat] : 0)) * pct / 100, 0);
}

test("초반 레벨업 속도는 유지하고 8레벨 이후 필요 경험치는 일정하게 늘어난다", () => {
    assert.deepEqual(Array.from({ length: 8 }, (_, i) => requiredExp(i + 1)),
        [10, 15, 22, 33, 50, 75, 113, 170]);
    for (let level = 8; level < 30; level++) {
        assert.equal(requiredExp(level + 1) - requiredExp(level), 60);
    }
});

for (const [name, waves, bosses] of [["마을", WAVES, BOSSES], ["숲길", FOREST_WAVES, FOREST_BOSSES]]) {
    test(`${name} 일반 적의 초당 기대 체력은 계속 증가하되 5분부터 한 번에 50% 넘게 뛰지 않는다`, () => {
        let previous = 0;
        for (const wave of waves) {
            const pressure = expectedStat(wave, "hp") * 1000 / wave.intervalMs;
            assert.ok(pressure > previous);
            if (wave.startMs >= 300_000) assert.ok(pressure <= previous * 1.5);
            previous = pressure;
        }
    });

    test(`${name} 소환과 생성 상한을 제외한 기준 성장 곡선은 보스 직전 Lv.9, 13, 17이다`, () => {
        let level = 1;
        let exp = 0;
        const levels = [];
        waves.forEach((wave, index) => {
            const end = waves[index + 1]?.startMs ?? DURATION_MS;
            const count = Math.floor((end - wave.startMs) / wave.intervalMs);
            exp += expectedStat(wave, "exp") * count;
            while (exp >= requiredExp(level)) exp -= requiredExp(level++);
            const boss = bosses.find(b => b.atMs === end);
            if (boss) {
                levels.push(level);
                exp += boss.exp;
            }
        });
        assert.deepEqual(levels, [9, 13, 17]);
    });
}

test("잠복 경고를 보고 0.25초 뒤 출발해도 두 기본 차량 모두 공터에서 회피할 수 있다", () => {
    assert.equal(BURROW.dive + BURROW.warning, 2550);
    for (const { id, loadout: { speed } } of VEHICLES) {
        for (const fps of [30, 60, 144]) {
            const drive = new Drive();
            const step = 1000 / fps;
            let distance = 0;
            for (let t = 250; t + step <= BURROW.warning; t += step) {
                distance += drive.speed * step / 1000;
                drive.advance(step, true, false, false, speed, -speed / 2);
            }
            assert.ok(distance > BURROW.radius, `${id} @ ${fps}fps: ${distance}px`);
        }
    }
});

test("상점의 탄약 충전과 체력 30% 회복 가격을 유지한다", () => {
    assert.deepEqual(SHOP_DATA.filter(item => !item.smoke && !item.targeted).map(({ key, name, price }) => [key, name, price]), [
        ["ammo", "탄약 충전", 300],
        ["hp", "체력 30% 회복", 540]
    ]);
});
