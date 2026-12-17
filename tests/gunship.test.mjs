import test from "node:test";
import assert from "node:assert/strict";
import { TARGET_RADIUS } from "../src/items/Artillery.js";
import { AirSupport, APPROACH_MS, ATTACK_MS, END_MS, GUNS, GUNSHIP_ITEM,
    ORBIT_RADIUS, SUPPORT_RADIUS, flightPose, hitArea } from "../src/items/Gunship.js";
import ItemSlots from "../src/items/ItemSlots.js";

const center = { x: 1000, y: 1500 };
const distance = p => Math.hypot(p.x - center.x, p.y - center.y);
const enemy = dx => ({ x: center.x + dx, y: center.y, active: true, m_canHit: true });
const noop = () => {};

test("지정 반경은 포격의 두 배이고, 기체는 진입부터 이탈까지 원 밖에서 한 바퀴 돈다", () => {
    assert.equal(GUNSHIP_ITEM.targetRadius, TARGET_RADIUS * 2);
    const first = flightPose(center, APPROACH_MS);
    for (let ms = 0; ms <= END_MS; ms += 50) {
        const pose = flightPose(center, ms);
        assert.ok(distance(pose) > SUPPORT_RADIUS);
        if (ms >= APPROACH_MS && ms <= APPROACH_MS + ATTACK_MS) {
            assert.ok(Math.abs(distance(pose) - ORBIT_RADIUS) < 1e-6);
        }
    }
    const last = flightPose(center, APPROACH_MS + ATTACK_MS);
    assert.ok(Math.hypot(first.x - last.x, first.y - last.y) < 1e-6);
    assert.ok(Math.abs(first.angle - last.angle - Math.PI * 2) < 1e-6);
});

test("취소와 중복 요청은 아이템을 소모하지 않고, 요청 성공 시에만 소모한다", () => {
    const slots = new ItemSlots();
    const index = slots.store(GUNSHIP_ITEM);
    const gunship = { start: () => false };
    const player = { scene: { gunship } };
    assert.equal(slots.use(index, player), false);
    assert.equal(slots.use(index, player, center), false);
    assert.equal(slots.items[index], GUNSHIP_ITEM);
    gunship.start = point => point === center;
    assert.equal(slots.use(index, player, center), true);
    assert.equal(slots.items[index], null);
});

test("10초간 세 무장으로 사격하고 마지막 탄까지 착탄한 뒤 종료한다", () => {
    const run = new AirSupport(center);
    const fired = [], landed = [];
    const shoot = shot => {
        assert.ok(distance(shot) <= SUPPORT_RADIUS);
        assert.ok(shot.start >= shot.gun.delay && shot.start < ATTACK_MS);
        fired.push(shot);
    };
    const impact = shot => {
        assert.ok(run.elapsed >= APPROACH_MS + shot.start + shot.gun.flight);
        landed.push(shot);
    };
    for (let ms = 0; ms < END_MS; ms += 10) run.advance(10, [], shoot, impact);
    assert.deepEqual(GUNS.map(gun => fired.filter(shot => shot.gun === gun).length), [228, 25, 6]);
    assert.deepEqual(new Set(landed), new Set(fired));
    assert.equal(run.shots.length, 0);
});

test("원 안에 새로 들어온 적으로 표적을 바꾸고 쓰러진 적과 이탈한 적은 제외한다", () => {
    const run = new AirSupport(center);
    const a = enemy(100), b = enemy(SUPPORT_RADIUS + 1);
    const enemies = [{ ...enemy(0), active: false }, { ...enemy(0), m_canHit: false }, a, b];
    const targets = [];
    const tick = delta => run.advance(delta, enemies, shot => targets.push(shot.x), noop, () => 0);
    tick(APPROACH_MS);
    a.x = center.x - SUPPORT_RADIUS - 1;
    b.x = center.x - 50;
    tick(44);
    assert.deepEqual(targets, [center.x + 100, center.x - 50]);
});

test("폭발이 경계에 걸쳐도 원 밖이나 벽 뒤에는 피해가 없고 25mm는 일반 처치로 판정한다", () => {
    const hits = [];
    const targets = [enemy(SUPPORT_RADIUS), enemy(SUPPORT_RADIUS + 1), enemy(SUPPORT_RADIUS - 1)];
    for (const target of targets) {
        target.hit = (source, damage) => hits.push([target.x, damage, source.m_isExplosive]);
    }
    for (const gun of GUNS) {
        hitArea(center, targets[0], gun, targets, { clear: (_, target) => target !== targets[2] });
    }
    const edge = center.x + SUPPORT_RADIUS;
    assert.deepEqual(hits, [[edge, 24, false], [edge, 85, true], [edge, 320, true]]);
});
