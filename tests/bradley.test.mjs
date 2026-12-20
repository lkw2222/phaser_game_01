import test from "node:test";
import assert from "node:assert/strict";
import { VEHICLES } from "../src/units/Vehicles.js";
import { Drive } from "../src/units/Movement.js";
import BradleyRound, { firstHit } from "../src/weapons/BradleyRound.js";
import { acquireUpgrade, availableUpgrades, pickRandomUpgrades, UPGRADE_DATA, ADVANCED } from "../src/upgrades/UpgradeData.js";

const [patton, bradley] = VEHICLES;

test("브래들리는 체력 110, 패튼 대비 최고속도와 가속도 120%로 출격한다", () => {
    assert.equal(bradley.loadout.hp, 110);
    assert.equal(bradley.loadout.main, "m242");
    assert.equal(bradley.loadout.sub, "tow");
    for (const vehicle of [patton, bradley]) {
        const drive = new Drive();
        const max = vehicle.loadout.speed;
        drive.advance(1500, true, false, false, max, -max / 2);
        assert.equal(drive.speed, vehicle === patton ? 50 : 60);
        drive.advance(1500, true, false, false, max, -max / 2);
        assert.equal(drive.speed, vehicle === patton ? 100 : 120);
    }
});

test("관통 계열은 브래들리의 추첨, 해금, 획득에서 제외되고 패튼에 남는다", () => {
    const blocked = ["subPierce", "pierce", "bounce"];
    const counts = { subPierce: 3 };
    const player = { vehicle: bradley, m_upgradeCounts: counts };
    for (const key of blocked) {
        const card = [...UPGRADE_DATA, ...ADVANCED].find(up => up.key === key);
        assert.ok(availableUpgrades(counts, patton.loadout).includes(card));
        assert.ok(!availableUpgrades(counts, bradley.loadout).includes(card));
        assert.equal(acquireUpgrade(player, card), false);
    }
    const choices = pickRandomUpgrades(counts, "subPierce", () => 0.5, bradley.loadout);
    assert.equal(choices.length, 3);
    assert.ok(choices.every(card => !blocked.includes(card.key)));
});

test("탄이 한 프레임에 여러 대상을 지나도 먼저 닿은 적 또는 장애물에서 멈춘다", () => {
    const enemy = left => ({ active: true, m_canHit: true, body: { left, right: left + 10, top: -5, bottom: 5 } });
    const near = enemy(15), far = enemy(60);
    const wall = { left: 40, right: 46, top: -3, bottom: 3 };
    const start = { x: 0, y: 0 }, end = { x: 100, y: 0 };
    const trace = to => firstHit(start, to, [wall], [far, near]);
    assert.equal(trace({ x: 14, y: 0 }), null);
    assert.equal(trace(end).target, near);
    assert.equal(firstHit(end, start, [wall], [near, far]).target, far);
    near.m_canHit = false;
    assert.equal(trace(end).wall, true);
    assert.equal(trace(end).x, 40);
    assert.equal(firstHit({ x: 60, y: 20 }, { x: 60, y: 0 }, [], [far]).y, 5);
});

// 렌더링 대신 착탄점을 기록해 프레임률별 비행을 검증한다.
function simulate(guided, fps) {
    const round = Object.assign(Object.create(BradleyRound.prototype), {
        guided, x: 0, y: 0, angle: 0, speed: guided ? 320 : 800, life: 6000,
        destination: { x: 360, y: 0 }, smokeMs: Infinity,
        image: { setPosition() { return this; }, setRotation() {} },
        trace() { return null; },
        explode(point) { this.impact = point; }
    });
    const cursor = { worldX: 360, worldY: 0 };
    for (let frame = 0; frame < fps * 6 && !round.impact; frame++) {
        if (frame >= fps * 0.2) Object.assign(cursor, { worldX: 40, worldY: 225 });
        round.update(1000 / fps, cursor);
    }
    return round.impact;
}

test("발사 후 커서를 옮겨도 M242는 최초 클릭 지점에, TOW는 이동한 커서에 착탄한다", () => {
    for (const fps of [30, 60, 144]) {
        assert.deepEqual(simulate(false, fps), { x: 360, y: 0 });
        assert.deepEqual(simulate(true, fps), { x: 40, y: 225 });
    }
});
