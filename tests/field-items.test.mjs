import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { DECOY_ITEM, DECOY_MS } from "../src/items/Decoy.js";
import Decoy from "../src/effects/Decoy.js";
import { BURN_MS, FIRST_HIT_MS, NapalmRun, NAPALM_ITEM, stripCenter } from "../src/items/Napalm.js";
import ItemSlots from "../src/items/ItemSlots.js";
import { SmokeStatus } from "../src/items/Smoke.js";
import { STAGES } from "../src/stages/StageData.js";

const center = { x: 1000, y: 1500 };

test("유인기는 맵 밖과 장애물 위에 설치할 수 없고 취소하면 보관된다", () => {
    const slots = new ItemSlots();
    const index = slots.store(DECOY_ITEM);
    const placed = [];
    const scene = {
        physics: { world: { bounds: STAGES[0] } },
        village: { routes: { clear: p => p.x !== 500 } },
        decoy: { deploy: point => placed.push(point) }
    };
    for (const point of [undefined, { x: 500, y: 630 }, { x: 35, y: -5 }]) {
        assert.equal(slots.use(index, { scene }, point), false);
        assert.equal(slots.items[index], DECOY_ITEM);
    }
    assert.equal(slots.use(index, { scene }, center), true);
    assert.equal(slots.items[index], null);
    assert.deepEqual(placed, [center]);
});

test("두 스테이지의 모든 보스는 유인기에 반응하지 않고 일반 적은 거리와 관계없이 추적한다", () => {
    const bosses = new Map(STAGES.flatMap(stage => stage.bosses).map(stats => [{ stats }, true]));
    const decoy = new Decoy({ bosses, add: { graphics: () => ({ setDepth() { return this; }, clear() {} }) } });
    decoy.active = { ...center, type: "decoy", remaining: DECOY_MS };
    for (const boss of bosses.keys()) assert.equal(decoy.targetFor(boss), null);
    const enemy = { x: 30, y: 2600 };
    const status = new SmokeStatus();
    status.update([], enemy, 16, decoy.targetFor(enemy));
    assert.equal(status.control, decoy.active);
    decoy.update(DECOY_MS);
    status.update([], enemy, 16, decoy.targetFor(enemy));
    assert.equal(status.control, null);
});

test("네이팜은 좌표를 확정할 때만 소모되며 두 스테이지 가장자리에서도 전체 영역이 보존된다", () => {
    assert.equal(NAPALM_ITEM.name, "네이팜 폭격");
    const slots = new ItemSlots();
    const index = slots.store(NAPALM_ITEM);
    const calls = [];
    const player = { scene: { artillery: { startNapalm: point => calls.push(point) } } };
    assert.equal(slots.use(index, player), false);
    assert.equal(slots.use(index, player, center), true);
    assert.equal(slots.use(index, player, center), false);
    assert.deepEqual(calls, [center]);
    for (const stage of STAGES) {
        assert.deepEqual(stripCenter({ x: 1, y: 1 }, stage), { x: 300, y: 80 });
        assert.deepEqual(stripCenter(stage.spawn, stage), stage.spawn);
        const { width, height } = stage;
        assert.deepEqual(stripCenter({ x: width, y: height }, stage), { x: width - 300, y: height - 80 });
    }
});

test("네이팜은 왼쪽부터 순차 착탄하고 각 지점에서 8초간만 피해를 준다", () => {
    const run = new NapalmRun(center);
    const left = { x: 700, y: 1420 }, right = { x: 1300, y: 1580 };
    assert.equal(run.burningAt(left, FIRST_HIT_MS - 1), false);
    assert.equal(run.burningAt(left, FIRST_HIT_MS + 1), true);
    assert.equal(run.burningAt(right, FIRST_HIT_MS + 1), false);
    assert.equal(run.burningAt(right, FIRST_HIT_MS + 1000), true);
    assert.equal(run.burningAt(left, FIRST_HIT_MS + BURN_MS + 1), false);
    assert.equal(run.burningAt(right, FIRST_HIT_MS + BURN_MS + 1), true);
    assert.equal(run.burningAt(right, FIRST_HIT_MS + BURN_MS + 1000), false);
});

test("한 폭격에서 이동 중인 적도 착탄 피해를 한 번만 받고 나중에 들어온 적은 화염 피해만 받는다", () => {
    const run = new NapalmRun(center);
    const hits = [];
    const enemy = { x: 700, y: center.y, active: true, m_canHit: true,
        hit(source, amount) { hits.push([source, amount]); } };
    const noop = () => {};
    run.advance(FIRST_HIT_MS - 1, [enemy], noop);
    assert.equal(hits.length, 0);
    run.advance(1, [enemy], noop);
    assert.deepEqual(hits, [[{ m_isExplosive: true, m_isArtillery: true }, 120]]);
    enemy.x = center.x;
    run.advance(450, [enemy], noop);
    assert.equal(hits.length, 1);
    const late = { ...enemy, x: 700, damage: 0, hit(source, amount) {
        assert.ok(source.fire);
        this.damage += amount;
    } };
    run.advance(50, [enemy, late], noop);
    assert.equal(late.damage, 25);
    assert.equal(hits[1][1], 25);
    new NapalmRun(center).advance(FIRST_HIT_MS + 450, [enemy], noop);
    assert.equal(hits[2][1], 120);
});

test("네이팜 피해는 경계에서 중복되지 않고 범위 밖과 잠복 중에는 적용되지 않는다", () => {
    const target = (dx, dy) => ({
        x: center.x + dx, y: center.y + dy, active: true, m_canHit: true, damage: 0,
        hit(source, amount) {
            assert.ok(source.m_isArtillery);
            assert.equal(amount, source.m_isExplosive ? 120 : 25);
            this.damage += amount;
        }
    });
    for (const delta of [1000 / 30, 1000 / 144, 1234]) {
        const run = new NapalmRun(center);
        const enemies = [target(-300, 80), target(0, 0), target(300, -80), target(301, 0), target(0, -81),
            { ...target(0, 0), m_canHit: false }, { ...target(0, 0), active: false }];
        const impacts = [];
        while (!run.advance(delta, enemies, column => impacts.push(column.x))) {
            assert.ok(run.elapsed < 11000);
        }
        assert.deepEqual(impacts, run.columns.map(c => c.x));
        assert.deepEqual(enemies.map(e => e.damage), [520, 520, 520, 0, 0, 0, 0]);
    }
});

test("전투기 통과음은 투하 구간을 포함하는 스테레오 PCM이다", () => {
    const wav = readFileSync(new URL("../public/assets/sounds/effect/jet-pass.wav", import.meta.url));
    assert.equal(wav.toString("ascii", 8, 12), "WAVE");
    assert.equal(wav.readUInt16LE(20), 1);
    assert.equal(wav.readUInt16LE(22), 2);
    assert.equal(wav.readUInt32LE(40), wav.length - 44);
    assert.ok((wav.length - 44) / wav.readUInt32LE(28) > 3);
});
