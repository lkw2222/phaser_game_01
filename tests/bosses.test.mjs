import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import Geom from "phaser/src/geom/index.js";
import { BOSSES } from "../src/enemies/BossData.js";
import { GAZE, gazeTarget, touchesLine } from "../src/enemies/GazeRush.js";
import { BITE, BURROW, bitePoint, emergencePoint, drainHit } from "../src/enemies/LeechAttack.js";
import { bladeAngle, planSawAttack, sweptByBlade } from "../src/enemies/SawAttack.js";
import { stageById } from "../src/stages/StageData.js";
import VillageRoutes from "../src/utils/VillageRoutes.js";
import WaveManager from "../src/waves/WaveManager.js";

globalThis.Phaser = { Geom };
const forest = stageById("forest");
const daughter = forest.bosses[0];
const leech = forest.bosses[1];
const worker = forest.bosses[2];
const bounds = new Geom.Rectangle(0, 0, forest.width, forest.height);
const tower = new Geom.Rectangle(1640, 1686, 176, 84);
const routes = new VillageRoutes(forest.width, forest.height, [tower]).forBody(daughter);

test("숲길에서만 5분에 언덕의 딸이 한 번 등장한다", () => {
    const waves = new WaveManager(forest);
    const spawned = [];
    const step = ms => waves.advance(ms, 150, () => false, boss => spawned.push(boss));
    step(299999);
    assert.equal(spawned.length, 0);
    step(1);
    step(16);
    assert.deepEqual(spawned, [daughter]);
    assert.equal(daughter.name, "언덕의 딸");
    assert.deepEqual(daughter.patterns, ["gaze"]);
    assert.equal(daughter.hp, 3000);
    assert.equal(stageById("village").bosses[0].name, "굶주린 사냥꾼");
});

test("응시 시점에 경로를 고정하고 한 프레임에 지나친 전차도 판정한다", () => {
    const origin = { x: 1540, y: 1960 };
    const player = { x: 1728, y: 1960 };
    const target = gazeTarget(origin, player, routes, bounds);
    assert.deepEqual(target, { x: 1728 + GAZE.overshoot, y: 1960 });
    assert.ok(touchesLine(origin, target, player, GAZE.radius));
    player.y += GAZE.radius + 1;
    assert.ok(!touchesLine(origin, target, player, GAZE.radius));
    assert.equal(gazeTarget(origin, { x: 1800, y: 1960 }, routes, bounds), null);
});

test("송신탑 뒤는 안전하고 돌진은 탑 밑동과 맵 경계 앞에서 멈춘다", () => {
    const player = { x: 1728, y: 1815 };
    assert.equal(gazeTarget({ x: 1728, y: 1640 }, player, routes, bounds), null);
    assert.deepEqual(gazeTarget({ x: 1728, y: 2020 }, player, routes, bounds),
        { x: 1728, y: tower.bottom + routes.clearance + 1 });
    // 전차까지의 직선은 비어 있지만 보스의 몸이 모서리에 걸리는 경우
    assert.equal(gazeTarget({ x: 1620, y: 1620 }, { x: 1620, y: 1850 }, routes, bounds), null);
    const end = gazeTarget({ x: 3300, y: 100 }, { x: 3410, y: 210 }, routes, bounds);
    assert.equal(end.x, forest.width - routes.clearance);
    assert.equal(end.y - 100, end.x - 3300);
});

test("숲길 10분 보스는 기존 보스와 같은 체력과 보상을 가진 철을 먹는 자다", () => {
    const waves = new WaveManager(forest);
    const spawned = [];
    const step = ms => waves.advance(ms, 150, () => false, boss => spawned.push(boss));
    step(599999);
    assert.deepEqual(spawned, [daughter]);
    step(1);
    step(50);
    assert.deepEqual(spawned, [daughter, leech]);
    assert.equal(leech.name, "철을 먹는 자");
    for (const key of ["hp", "exp", "reward"]) assert.deepEqual(leech[key], BOSSES[1][key]);
    assert.equal(stageById("village").bosses[1].name, "통곡의 어미");
    assert.ok(!leech.isFinal);
});

test("잠복 후 송신탑 밑동과 맵 바깥을 피해 전차 근처에 출현한다", () => {
    const origin = { x: 1500, y: 1960 };
    for (const player of [{ x: 1728, y: 1788 }, { x: 17, y: 20 }, { x: 1960, y: 2050 }]) {
        const spot = emergencePoint(player, origin, routes);
        assert.ok(!routes.blocked[routes.index(spot)]);
        assert.ok(routes.clear(spot, spot, routes.padded));
        assert.ok(routes.clear(spot, player));
        assert.ok(Math.hypot(spot.x - player.x, spot.y - player.y) <= BURROW.radius);
    }
    assert.deepEqual(emergencePoint({ x: 1728, y: 1728 }, origin, routes), origin);
});

test("물기는 실제 피해량만큼 비례 회복하고 최대 체력을 넘지 않는다", () => {
    const boss = { x: 1620, y: 1960, m_hp: 5400, stats: leech, routes };
    const player = { x: 1728, y: 1960, m_hp: 150, hit(dmg) { this.m_hp -= dmg / 2; } };
    const cast = { target: bitePoint(boss, player), radius: BITE.radius };
    assert.equal(drainHit(boss, player, cast, 30), 15 * leech.drainMultiplier);
    assert.equal(boss.m_hp, 5490);
    boss.m_hp = 5991;
    assert.equal(drainHit(boss, player, cast, 30), 9);
    assert.equal(boss.m_hp, leech.hp);
    boss.m_hp = 5400;
    player.hit = () => {};
    assert.equal(drainHit(boss, player, cast, 30), 0);
    assert.equal(boss.m_hp, 5400);
});

test("경고 범위에서 빠져나가거나 엄폐하면 피해와 흡혈이 모두 없다", () => {
    const boss = { x: 1728, y: 1808, m_hp: 5000, stats: leech, routes };
    const player = { x: 1728, y: 1808, hit: () => assert.fail("공격이 빗나가야 한다") };
    const cast = { target: emergencePoint(player, boss, routes), radius: BURROW.radius };
    player.x += 120;
    assert.equal(drainHit(boss, player, cast, 30), 0);
    const corner = { x: 1830, y: 1750, hit: player.hit };
    const nearWall = { ...boss, x: 1795, y: 1776 };
    assert.equal(drainHit(nearWall, corner, { target: nearWall, radius: BITE.radius }, 30), 0);
});

test("숲길 15분에는 성난 임금체불 노동자가 한 번만 등장하며 처치 시 탈출을 연다", () => {
    const waves = new WaveManager(forest);
    const spawned = [];
    const step = ms => waves.advance(ms, 150, () => false, boss => spawned.push(boss));
    step(899999);
    assert.deepEqual(spawned, [daughter, leech]);
    step(1);
    step(60000);
    assert.deepEqual(spawned, [daughter, leech, worker]);
    assert.deepEqual(forest.bosses.filter(boss => boss.isFinal), [worker]);
    assert.equal(worker.name, "성난 임금체불 노동자");
    assert.equal(worker.enrageAt * worker.hp, 6000);
    assert.equal(stageById("village").bosses[2].name, "천 개의 얼굴");
    for (const key of ["hp", "exp", "reward"]) assert.deepEqual(worker[key], BOSSES[2][key]);
});

const giant = { x: 1728, y: 1960, routes, stats: worker, patternIndex: 0, enraged: false };

test("전기톱은 좌우 모두 지나간 각도만 타격하며 프레임이 건너뛰어도 맞는다", () => {
    for (const side of [-1, 1]) {
        const player = { x: giant.x + side * 120, y: giant.y };
        const cast = planSawAttack(giant, player, bounds);
        assert.equal(cast.type, "sweep");
        assert.ok(Math.sin(bladeAngle(cast, 0)) > 0);
        assert.ok(!sweptByBlade(cast, player, 0, 0.4));
        assert.ok(sweptByBlade(cast, player, 0.4, 0.6));
        assert.ok(!sweptByBlade(cast, player, 0.6, 1));
        player.y += 120;
        assert.ok(!sweptByBlade(cast, player, 0, 1));
        player.x = giant.x - side * 80;
        assert.ok(!sweptByBlade(cast, player, 0, 1));
    }
});

test("광폭화는 다음 공격부터 휘두르는 범위를 넓히고 예고 시간을 단축한다", () => {
    const boss = { ...giant };
    const player = { x: boss.x + 100, y: boss.y };
    const normal = planSawAttack(boss, player, bounds);
    boss.enraged = true;
    const rage = planSawAttack(boss, player, bounds);
    assert.equal(Math.round(normal.arc * 180 / Math.PI), 150);
    assert.equal(Math.round(rage.arc * 180 / Math.PI), 210);
    assert.ok(rage.warning < normal.warning && rage.duration < normal.duration);
    const flank = { x: boss.x, y: boss.y - 100 };
    assert.ok(!sweptByBlade(normal, flank, 0, 1));
    assert.ok(sweptByBlade(rage, flank, 0, 1));
});

test("돌진은 처음 겨눈 방향을 유지하고 송신탑, 월드 경계와 사거리 제한을 지킨다", () => {
    const player = { x: 1728, y: 1815 };
    const charge = planSawAttack({ ...giant, y: 2020 }, player, bounds);
    assert.equal(charge.type, "charge");
    player.x += 110;
    assert.deepEqual(charge.targets[0], { x: 1728, y: tower.bottom + routes.clearance + 1 });
    assert.equal(planSawAttack(giant, { x: 1728, y: 1640 }, bounds), null);
    assert.equal(planSawAttack(giant, { x: 2200, y: 1960 }, bounds), null);
    const edge = planSawAttack({ ...giant, x: 200 }, { x: 35, y: 1960 }, bounds);
    assert.equal(edge.targets[0].x, routes.clearance);
    const close = { x: giant.x - 100, y: giant.y };
    assert.equal(planSawAttack({ ...giant, patternIndex: 1 }, close, bounds).type, "charge");
});

test("일반 적 상한에서도 5, 10, 15분에 보스를 각각 한 번 생성한다", () => {
    const waves = new WaveManager();
    const spawned = [];
    const step = ms => waves.advance(ms, 150, () => assert.fail("일반 적 상한 초과"),
        stats => spawned.push(stats.hp));
    for (let i = 0; i < 3; i++) {
        step(299999);
        assert.equal(spawned.length, i);
        step(1);
        assert.equal(spawned.length, i + 1);
    }
    assert.equal(waves.current, undefined);
    step(60000);
    waves.seek(0);
    step(900000);
    assert.deepEqual(spawned, [3000, 6000, 12000]);
});

test("한 프레임에 여러 구간을 넘은 경우와 생성 위치가 없는 경우를 처리한다", () => {
    const waves = new WaveManager();
    const attempts = [];
    const spawn = stats => {
        attempts.push(stats.atMs);
        return attempts.length !== 2;
    };
    waves.speed = 8;
    waves.advance(112500, 150, () => false, spawn);
    assert.deepEqual(attempts, [300000, 600000]);
    waves.advance(16, 150, () => false, spawn);
    assert.deepEqual(attempts, [300000, 600000, 600000, 900000]);
});

test("테스트 모드에서 15분으로 건너뛰면 최종 보스만 생성한다", () => {
    const waves = new WaveManager();
    const bosses = [];
    waves.seek(900000);
    waves.advance(16, 0, () => false, stats => bosses.push(stats));
    assert.deepEqual(bosses, [BOSSES[2]]);
});

test("보스별 동작과 파편 6개가 설정 크기에 맞는다", () => {
    function dimensions(folder, key) {
        const png = readFileSync(new URL(`../public/assets/${folder}/${key}.png`, import.meta.url));
        return [png.readUInt32BE(16), png.readUInt32BE(20)];
    }
    assert.deepEqual(dimensions("forest", "corpse-saw"), [184 * 4, 64]);
    for (const boss of [...BOSSES, ...forest.bosses]) {
        const { texture, frameWidth, frameHeight, partsSize, folder = "village" } = boss;
        const frames = boss === daughter ? 13 : folder === "forest" ? 12 : 8;
        assert.deepEqual(dimensions(folder, texture), [frames * frameWidth, frameHeight]);
        assert.deepEqual(dimensions(folder, texture + "-parts"), [6 * partsSize, partsSize]);
    }
});

test("응시 효과음은 경고 시간과 맞고 돌진 효과음은 이동 내내 이어진다", () => {
    function duration(key) {
        const wav = readFileSync(new URL(`../public/assets/sounds/effect/daughter-${key}.wav`, import.meta.url));
        return 1000 * wav.readUInt32LE(40) / wav.readUInt32LE(28);
    }
    assert.equal(duration("gaze"), GAZE.warning);
    assert.ok(duration("rush") >= GAZE.duration);
});
