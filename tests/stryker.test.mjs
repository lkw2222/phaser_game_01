import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { VEHICLES } from "../src/units/Vehicles.js";
import { Drive, BASE_TURN_RATE } from "../src/units/Movement.js";
import { CANISTER, SABOT, pelletCount } from "../src/weapons/StrykerAmmo.js";
import { shotDirections, traceRound } from "../src/weapons/StrykerRound.js";
import { acquireUpgrade, availableUpgrades, basicUpgrades, pickRandomUpgrades } from "../src/upgrades/UpgradeData.js";
import SkillState from "../src/upgrades/SkillState.js";

const stryker = VEHICLES.find(v => v.id === "stryker");
const { loadout } = stryker;

test("스트라이커 출격 데이터와 3프레임 차체, 포탑, 선택 화면 리소스가 일치한다", () => {
    assert.deepEqual([loadout.hp, loadout.speed, loadout.main, loadout.sub], [90, 150, "canister", "sabot"]);
    for (const [name, width, height] of [["deploy", 512, 384], ["hull", 120, 54], ["turret", 28, 64]]) {
        const png = readFileSync(new URL(`../public/assets/village/stryker-${name}.png`, import.meta.url));
        assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], [width, height]);
    }
});

test("차륜형은 제자리에서 돌지 않고, 후진 조향 방향이 바뀌며 2초에 최고속도에 도달한다", () => {
    const drive = new Drive(loadout.wheeled);
    const input = { forward: false, reverse: false, brake: false,
        turn: 1, heading: 0, max: 150, min: -75, turnRate: BASE_TURN_RATE, slide: 1 };
    drive.update(1000, input);
    assert.equal(drive.turnRate, 0);
    drive.update(500, { ...input, forward: true });
    const low = drive.turnRate;
    assert.equal(drive.speed, 37.5);
    drive.update(1500, { ...input, forward: true });
    assert.equal(drive.speed, 150);
    assert.ok(low > drive.turnRate && drive.turnRate > 0);
    drive.update(50, { ...input, brake: true });
    assert.ok(drive.drifting);
    drive.stop(90);
    assert.equal(drive.turnRate, 0);
    drive.update(500, { ...input, reverse: true });
    assert.ok(drive.turnRate < 0);
});

test("차륜형은 폭발 계열 대신 산탄 수를 강화한다", () => {
    const blocked = ["splashRadius", "chain", "fire"];
    const counts = { subPierce: 3, splashRadius: 3 };
    const player = { vehicle: stryker, m_upgradeCounts: counts };
    const choices = availableUpgrades(counts, loadout);
    assert.ok(choices.every(up => !blocked.includes(up.key)));
    for (const up of availableUpgrades(counts).filter(up => blocked.includes(up.key))) {
        assert.equal(acquireUpgrade(player, up), false);
    }
    const first = pickRandomUpgrades(counts, "subPierce", () => 0, loadout);
    const reroll = pickRandomUpgrades(counts, null, () => 0.8, loadout, first);
    assert.ok([...first, ...reroll].every(up => !blocked.includes(up.key)));
    const pellets = choices.find(up => up.key === "pellets");
    for (let n = 1; n <= 5; n++) {
        assert.ok(acquireUpgrade(player, pellets));
        assert.equal(pelletCount(counts.pellets), 15 + 2 * n);
    }
    assert.equal(acquireUpgrade(player, pellets), false);
    for (const v of VEHICLES.filter(v => v !== stryker)) assert.ok(!basicUpgrades(v.loadout).includes(pellets));
});

test("스트라이커만 주무기 관통을 배우고 3레벨에 관통 강화와 도비탄을 해금한다", () => {
    const card = v => basicUpgrades(v.loadout).find(up => up.key === "subPierce");
    assert.equal(card(VEHICLES[0]).name, "보조무기 관통");
    assert.equal(card(VEHICLES[1]), undefined);
    const up = card(stryker);
    assert.equal(up.name, "주무기 관통");
    assert.match(up.cardText(0), /발사당 10%.*\n산탄마다 0 → 1마리/);
    const player = {
        vehicle: stryker, m_upgradeCounts: {}, m_stats: { subPierce: 0 },
        upgradeSubPierce() { this.m_stats.subPierce++; }
    };
    const skills = new SkillState(player);
    assert.equal(skills.rollPierce(() => 0), 0);
    for (let level = 1; level <= 3; level++) {
        assert.ok(acquireUpgrade(player, up));
        assert.equal(skills.rollPierce(() => 0.0999), level);
        assert.equal(skills.rollPierce(() => 0.10), 0);
    }
    assert.equal(player.unlocked, "subPierce");
    const choices = pickRandomUpgrades(player.m_upgradeCounts, player.unlocked, () => 0, loadout);
    const [enhance, bounce] = choices;
    assert.deepEqual([enhance.key, bounce.key], ["pierce", "bounce"]);
    assert.match(enhance.summary(1, loadout), /주무기 관통/);
    assert.match(enhance.summary(1, VEHICLES[0].loadout), /보조무기 관통/);
    assert.match(bounce.summary(1, loadout), /산탄 1개/);
    for (const chance of [35, 45, 55]) {
        assert.ok(acquireUpgrade(player, enhance));
        assert.equal(skills.rollPierce(() => (chance - 0.01) / 100), 3);
        assert.equal(skills.rollPierce(() => chance / 100), 0);
    }
    assert.equal(acquireUpgrade(player, bounce), false);
});

const point = x => ({ x, y: 0 });
const rect = left => ({ left, right: left + 20, top: -10, bottom: 10 });
const enemy = x => ({ active: true, m_canHit: true, body: rect(x) });

test("산탄은 각자 남은 관통 수만큼만 통과하며 같은 적을 다시 맞히지 않는다", () => {
    const targets = [10, 40, 70, 100].map(enemy);
    const enemies = targets.slice().reverse();
    const first = new Set();
    const near = traceRound(point(0), point(15), [], enemies, first, 1);
    assert.equal(near.contact, null);
    first.add(near.hits[0].enemy);
    const next = traceRound(point(15), point(140), [rect(90)], enemies, first, 1);
    assert.deepEqual(next.hits.map(hit => hit.enemy), [targets[1]]);
    assert.equal(next.contact.x, 40);
    assert.equal(next.wall, null);
    const other = traceRound(point(0), point(140), [], enemies, new Set(), 2);
    assert.deepEqual(other.hits.map(hit => hit.enemy), targets.slice(0, 3));
    assert.equal(other.contact.x, 70);
    const blocked = traceRound(point(0), point(140), [rect(40)], enemies, new Set(), 5);
    assert.deepEqual(blocked.hits.map(hit => hit.enemy), [targets[0]]);
    assert.deepEqual(blocked.contact, point(40));
});

test("캐니스터탄은 45도 안에 15개가 퍼지고 근접한 적에게 중복 명중한다", () => {
    assert.deepEqual([CANISTER.maxAmmo, CANISTER.fireDelay, CANISTER.range], [40, 1200, 350]);
    const rays = shotDirections(0, CANISTER);
    assert.equal(rays.length, 15);
    assert.deepEqual(rays[7], { x: 1, y: 0 });
    assert.ok(Math.abs(Math.atan2(rays[14].y, rays[14].x) - Math.PI / 8) < 1e-9);
    const near = enemy(12), far = enemy(140);
    const hits = rays.flatMap(({ x, y }) =>
        traceRound(point(0), { x: x * 350, y: y * 350 }, [], [far, near], null).hits);
    assert.equal(hits.length * CANISTER.damage, 525);
    assert.ok(hits.every(hit => hit.enemy === near));
    assert.equal(traceRound(point(0), point(350), [rect(12)], [near], null).hits.length, 0);
});

test("날탄은 적은 무제한 관통하고 벽과 동시에 맞거나 벽 뒤에 있는 적은 건너뛴다", () => {
    assert.deepEqual([SABOT.maxAmmo, SABOT.fireDelay, SABOT.range, SABOT.damage], [25, 1800, 1000, 250]);
    assert.equal(shotDirections(0, SABOT, 5).length, 1);
    const targets = Array.from({ length: 14 }, (_, i) => enemy(10 + 30 * i));
    const hidden = { ...enemy(45), m_canHit: false };
    const lineup = [hidden, ...targets.slice().reverse()];
    const pierced = new Set();
    const wall = rect(310);
    const first = traceRound(point(0), point(20), [wall], lineup, pierced);
    assert.deepEqual(first.hits.map(h => h.enemy), [targets[0]]);
    pierced.add(targets[0]);
    const next = traceRound(point(20), point(1000), [wall], lineup, pierced);
    assert.deepEqual(next.hits.map(h => h.enemy), targets.slice(1, 10));
    assert.deepEqual(next.wall, point(310));
    assert.equal(traceRound(point(0), point(1000), [], lineup, new Set()).hits.length, 14);
});
