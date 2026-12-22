import test from "node:test";
import assert from "node:assert/strict";
import {
    ADVANCED, UPGRADE_DATA, acquireUpgrade, availableUpgrades, maxLevel, pickRandomUpgrades, rollSubPierce
} from "../src/upgrades/UpgradeData.js";
import SkillState, { weaponDamage, bounceTargets } from "../src/upgrades/SkillState.js";
import SkillEffects from "../src/effects/SkillEffects.js";

const find = key => [...UPGRADE_DATA, ...ADVANCED].find(up => up.key === key);
const weapon = (m_maxAmmo, m_ammo) => ({
    m_maxAmmo, m_ammo, addAmmo(n) { this.m_ammo = Math.min(this.m_maxAmmo, this.m_ammo + n); }
});
function build(levels) {
    return new SkillState({
        m_upgradeCounts: levels, m_hp: 50, m_maxHp: 150,
        m_mainWeapon: weapon(30, 3), m_subWeapon: weapon(300, 250)
    });
}

test("전투 숙련을 제외한 기본 8종은 3회 획득 시 해당 계열 2종을 보장한다", () => {
    assert.equal(UPGRADE_DATA.length, 9);
    assert.equal(ADVANCED.length, 16);
    for (const basic of UPGRADE_DATA) {
        if (basic.key === "mastery") continue;
        const earlier = { [basic.key]: 2 };
        assert.deepEqual(availableUpgrades(earlier), UPGRADE_DATA);
        const player = {
            m_upgradeCounts: earlier,
            upgradeDamage() {}, upgradeMoveSpeed() {}, upgradeMaxHp() {}, upgradeMaxAmmo() {},
            upgradeFireRate() {}, upgradeBulletSpeed() {}, upgradeSplashRadius() {}, upgradeSubPierce() {}
        };
        assert.ok(acquireUpgrade(player, basic));
        const options = pickRandomUpgrades(earlier, player.unlocked, () => 0.25);
        assert.equal(new Set(options).size, 3);
        const [a, b] = options;
        assert.equal(a.parent, basic.key);
        assert.equal(b.parent, basic.key);
        assert.ok(acquireUpgrade(player, a));
        assert.equal(acquireUpgrade(player, b), false);
        assert.equal(player.unlocked, null);
        for (let n = 1; n <= 3; n++) assert.ok(a.summary(n).includes(String(a.values[n - 1])));
        assert.ok(acquireUpgrade(player, a));
        assert.ok(acquireUpgrade(player, a));
        assert.equal(acquireUpgrade(player, a), false);
    }
});

test("보유한 기본·상위 스킬은 첫 추첨 가중치가 두 배이고 같은 카드는 중복되지 않는다", () => {
    const counts = { damage: 4, critical: 1, mastery: 2 };
    const pool = availableUpgrades(counts);
    const tickets = pool.length + 3;
    const draws = {};
    for (let i = 0; i < tickets; i++) {
        const choices = pickRandomUpgrades(counts, null, () => (i + 0.5) / tickets);
        assert.equal(new Set(choices).size, 3);
        const key = choices[0].key;
        draws[key] = (draws[key] || 0) + 1;
    }
    for (const { key } of pool) assert.equal(draws[key], counts[key] ? 2 : 1);
});

test("다시 뽑기는 방금 해금한 카드까지 교체하고 다음 레벨에도 사용 횟수가 복구되지 않는다", () => {
    const counts = { damage: 3 };
    const skills = build(counts);
    const first = pickRandomUpgrades(counts, "damage", () => 0);
    const next = skills.reroll(first, () => 0);
    assert.equal(new Set([...first, ...next]).size, 6);
    assert.deepEqual(counts, { damage: 3 });
    assert.equal(skills.reroll(next), null);
    assert.ok(acquireUpgrade(skills.player, find("mastery")));
    const later = pickRandomUpgrades(counts);
    assert.equal(skills.canReroll(later), false);
    assert.equal(skills.reroll(later), null);
    assert.equal(build({}).canReroll(later), true);
});

test("다른 후보가 부족하면 가능한 만큼 교체하고 바꿀 수 없으면 횟수를 보존한다", () => {
    const counts = Object.fromEntries(UPGRADE_DATA.map(up => [up.key, maxLevel(up)]));
    Object.assign(counts, { critical: 2, frenzy: 2, instant: 2, bounce: 3 });
    const skills = build(counts);
    const first = pickRandomUpgrades(counts);
    assert.equal(skills.reroll(first), null);
    assert.equal(skills.rerollUsed, false);
    counts.bounce = 2;
    const next = skills.reroll(first);
    assert.equal(new Set(next).size, 3);
    assert.ok(next.includes(find("bounce")));
    assert.equal(next.filter(up => first.includes(up)).length, 2);
});

test("전투 숙련은 3회까지 선택할 수 있고 상위 스킬을 해금하지 않는다", () => {
    const up = find("mastery");
    const player = { m_upgradeCounts: {} };
    assert.equal(maxLevel(up), 3);
    for (const pct of [25, 50, 75]) {
        assert.ok(acquireUpgrade(player, up));
        const level = player.m_upgradeCounts.mastery;
        assert.ok(up.cardText(level - 1).endsWith(`+${pct}%`));
        assert.ok(up.summary(level).endsWith(`+${pct}%`));
        assert.equal(player.unlocked, null);
    }
    assert.equal(acquireUpgrade(player, up), false);
    assert.deepEqual(availableUpgrades(player.m_upgradeCounts), UPGRADE_DATA.filter(item => item !== up));
});

test("전투 숙련은 경험치와 돈의 소수 보상을 따로 모아 레벨당 25%씩 지급한다", () => {
    for (let mastery = 0; mastery <= 3; mastery++) {
        const skills = build({ mastery });
        let exp = 0, money = 0;
        for (let i = 1; i <= 4; i++) {
            const gained = skills.onKill(2, 3);
            exp += gained.exp;
            money += gained.money;
            assert.equal(exp, Math.floor(i * 2 * (1 + mastery / 4)));
            assert.equal(money, Math.floor(i * 3 * (1 + mastery / 4)));
        }
    }
    const s = build({ mastery: 1 });
    assert.deepEqual(s.onKill(2, 2), { exp: 2, money: 2 });
    s.levels.mastery = 2;
    assert.deepEqual(s.onKill(3, 3), { exp: 5, money: 5 });
    assert.deepEqual(s.onKill(200, 500), { exp: 300, money: 750 });
});

test("4계열을 고른 뒤에도 보유 스킬은 강화되고 모두 만렙이면 후보가 비어 있다", () => {
    const counts = Object.fromEntries(UPGRADE_DATA.map(up => [up.key, maxLevel(up)]));
    Object.assign(counts, { critical: 3, frenzy: 2, instant: 3, bounce: 3 });
    const player = { m_upgradeCounts: counts };
    assert.deepEqual(pickRandomUpgrades(counts), [find("frenzy")]);
    assert.equal(acquireUpgrade(player, find("armor")), false);
    assert.equal(acquireUpgrade(player, find("damage")), false);
    assert.ok(acquireUpgrade(player, find("frenzy")));
    assert.deepEqual(pickRandomUpgrades(counts), []);
});

test("기본 스킬 강화는 정확히 다섯 번만 적용하고 잠긴 스킬은 선택할 수 없다", () => {
    let times = 0;
    const player = { m_upgradeCounts: {}, upgradeDamage() { times++; } };
    assert.equal(acquireUpgrade(player, find("critical")), false);
    for (let i = 0; i < 6; i++) acquireUpgrade(player, find("damage"));
    assert.equal(times, 5);
    assert.equal(player.m_upgradeCounts.damage, 5);
});

test("폭발 범위는 매 레벨 반경 5%, 범위 피해 15%를 곱하고 직격 피해를 유지한다", () => {
    const up = find("splashRadius");
    const player = {
        m_upgradeCounts: {}, m_stats: { damage: 1, splashRadius: 1 },
        upgradeSplashRadius(pct) { this.m_stats.splashRadius *= 1 + pct; }
    };
    const skills = new SkillState(player);
    const enemy = { m_hp: 100, stats: { hp: 100 } };
    for (let n = 0; n <= 5; n++) {
        if (n) assert.ok(acquireUpgrade(player, up));
        assert.ok(Math.abs(player.m_stats.splashRadius - 1.05 ** n) < 1e-10);
        for (const base of [15, 9, 140]) {
            assert.equal(skills.splashDamage(base), Math.round(base * 1.15 ** n));
        }
        assert.equal(weaponDamage(skills, enemy, 35, 0, true, false).damage, 35);
    }
    player.m_stats.damage = 1.15;
    assert.equal(skills.splashDamage(15), Math.round(15 * 1.15 ** 6));
    assert.match(up.cardText(0), /폭발 반경 \+5%.*\n범위 피해 \+15%/);
    assert.equal(up.summary(5), "반경 +28% · 피해 +101%");
});

test("즉사 확률은 1~3%이며 직격에만 적용하고 보스는 3배 피해로 바꾼다", () => {
    const enemy = { m_hp: 500, stats: { hp: 500 } };
    for (let n = 1; n <= 3; n++) {
        const s = build({ instant: n });
        const hit = (direct, boss, r) => weaponDamage(s, enemy, 35, 200, direct, boss, () => r);
        assert.deepEqual(hit(true, false, (n - 0.01) / 100), { damage: 500, instant: true });
        assert.equal(hit(true, false, n / 100).damage, 35);
        assert.equal(hit(true, true, 0).damage, 105);
        assert.equal(hit(false, false, 0).damage, 35);
    }
});

test("치명타, 장거리 특화의 거리 상한, 처형자 체력 경계", () => {
    const enemy = { m_hp: 30, stats: { hp: 100 } };
    const damage = (skills, distance, roll) => weaponDamage(build(skills), enemy, 100, distance, true, false, () => roll).damage;
    assert.equal(damage({ critical: 1 }, 0, 0.19), 200);
    assert.equal(damage({ critical: 1 }, 0, 0.2), 100);
    assert.equal(damage({ range: 1 }, 200), 125);
    assert.equal(damage({ range: 1 }, 900), 150);
    assert.equal(damage({ execute: 1 }, 0), 160);
    enemy.m_hp++;
    assert.equal(damage({ execute: 1 }, 0), 100);
});

test("도비탄은 첫 대상과 장애물 뒤, 사망, 거리 밖을 제외하고 가까운 순서로 선택한다", () => {
    const e = x => ({ x, y: 0, active: true, m_canHit: true });
    const first = e(0), a = e(12), b = e(55), c = e(75), d = e(150);
    const enemies = [first, c, b, e(151), a, d, e(10), { ...e(5), m_canHit: false }];
    const routes = { clear: (_, target) => target.x !== 10 };
    assert.deepEqual(bounceTargets(first, enemies, routes, 1), [a, b, c]);
    assert.deepEqual(bounceTargets(first, enemies, routes, 2), [a, b, c, d]);
    const s = build({ pierce: 1 });
    assert.equal(rollSubPierce(3, 0.34, s.value("pierce") / 100), 3);
    assert.equal(rollSubPierce(3, 0.35, s.value("pierce") / 100), 0);
});

test("광폭화, 긴급 기동은 발동 조건과 종료 시간 및 재사용 대기시간을 따른다", () => {
    const s = build({ frenzy: 1, evade: 1 });
    for (let i = 0; i < 19; i++) s.onKill();
    assert.equal(s.fireRate, 1);
    s.onKill();
    s.onHit(5);
    assert.equal(s.fireRate, 1.5);
    assert.equal(s.movement, 1.5);
    s.advance(3000);
    s.onHit(5);
    assert.equal(s.movement, 1);
    s.advance(2000);
    assert.equal(s.fireRate, 1);
    s.advance(5000);
    s.onHit(5);
    assert.equal(s.movement, 1.5);
});

test("자동 수리 중 피격 시 대기 시간을 초기화하고 철벽은 소수점 피해도 누적한다", () => {
    const s = build({ repair: 1 });
    s.advance(5999);
    assert.equal(s.player.m_hp, 50);
    s.onHit(1);
    s.advance(5999);
    assert.equal(s.player.m_hp, 50);
    s.advance(1);
    assert.equal(s.player.m_hp, 53);
    s.advance(50000);
    assert.equal(s.player.m_hp, 150);
    const armor = build({ armor: 1 });
    assert.equal(Array.from({ length: 10 }, () => armor.onHit(2)).reduce((a, b) => a + b), 16);
});

test("긴급 보급은 하나만 10% 이하라도 둘 다 충전하되 60초 동안 다시 발동하지 않는다", () => {
    const s = build({ supply: 1 });
    const { m_mainWeapon: a, m_subWeapon: b } = s.player;
    s.advance(1);
    assert.equal(a.m_ammo, 12);
    assert.equal(b.m_ammo, 300);
    b.m_ammo = 0;
    s.advance(59999);
    assert.equal(b.m_ammo, 0);
    s.advance(1);
    assert.equal(b.m_ammo, 90);
    assert.equal(a.m_ammo, 21);
});

test("동시 처치 시 Phaser의 chain 메서드를 보존하고 한 발당 추가 폭발은 세 번으로 제한한다", () => {
    const skills = build({ chain: 1 });
    skills.roll = key => key === "chain";
    const scheduled = [];
    const effects = Object.create(SkillEffects.prototype);
    effects.skills = skills;
    effects.scene = { bosses: new Map(), time: { delayedCall: delay => scheduled.push(delay) } };
    const bullet = {
        chain() {}, x: 30, y: 0, start: { x: 0, y: 0 },
        m_isExplosive: true, m_dmg: 35, m_blastScale: 1
    };
    for (let i = 0; i < 8; i++) {
        const enemy = { x: 30, y: i, m_hp: 1, stats: { hp: 100 }, m_canHit: true,
            hit() { this.m_canHit = false; } };
        effects.hit(bullet, enemy, i ? 15 : 35, i === 0);
    }
    assert.equal(typeof bullet.chain, "function");
    assert.deepEqual(scheduled, [160, 160, 160]);
});

test("백린탄은 프레임이 늦어져도 마지막 초까지 피해를 준 뒤 제거된다", () => {
    for (let n = 1; n <= 3; n++) {
        let total = 0;
        const effects = Object.create(SkillEffects.prototype);
        effects.skills = build({ fire: n });
        const graphic = { setDepth() { return this; }, destroy() { this.destroyed = true; } };
        effects.scene = {
            add: { graphics: () => graphic }, nightLighting: { illuminateBlast() {} }
        };
        effects.fires = [];
        effects.targets = () => [{ hit: (_, damage) => { total += damage; } }];
        effects.ignite({ x: 0, y: 0 }, 1);
        effects.updateFires(5050);
        assert.equal(total, (n + 2) * (5 + n * 5));
        assert.equal(graphic.destroyed, true);
        assert.equal(effects.fires.length, 0);
    }
});
