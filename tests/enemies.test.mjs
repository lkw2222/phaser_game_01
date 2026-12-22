import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { ENEMY_DATA } from "../src/enemies/EnemyData.js";
import { finishScream, tickScreamBoost } from "../src/enemies/Scream.js";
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

function screamGroup(limit) {
    const enemies = [];
    const scene = {
        waves: { current: { limit } }, bosses: new Map(),
        m_enemies: { getChildren: () => enemies },
        get regularEnemyCount() { return enemies.length - this.bosses.size; },
        spawnEnemy: type => add(400, 0, type)
    };
    function add(x, y, type = "zombie") {
        const stats = ENEMY_DATA[type];
        const velocity = { x: stats.speed, scale(factor) { this.x *= factor; } };
        const enemy = { scene, stats, x, y, body: { velocity }, active: true, m_canHit: true, screamBoostMs: 0 };
        enemies.push(enemy);
        return enemy;
    }
    return { caster: add(0, 0, "screamer"), add, enemies };
}

test("비명은 반경 220px 안의 살아 있는 일반 적만 가속하고 기존 소환을 유지한다", () => {
    const { caster, add, enemies } = screamGroup(30);
    const nearby = [add(220, 0), add(0, -40, "dog"), add(60, 60, "giant"), add(5, 5, "exploder"), add(50, 0, "screamer")];
    const boss = add(40, 0);
    caster.scene.bosses.set(boss, {});
    add(160, 160);
    add(0, 20).active = false;
    add(30, 0).m_canHit = false;
    const before = enemies.length;
    finishScream(caster);
    assert.equal(enemies.length, before + 3);
    assert.deepEqual(enemies.filter(e => e.screamBoostMs), nearby);
    for (const enemy of nearby) assert.equal(enemy.body.velocity.x, enemy.stats.speed * 1.3);
});

test("개체 수 상한에서도 비명은 속도 증가를 중첩하지 않고 5초를 갱신한다", () => {
    const { caster, add, enemies } = screamGroup(3);
    const second = add(40, 0, "screamer");
    const target = add(80, 0);
    finishScream(caster);
    tickScreamBoost(target, 4000);
    assert.equal(target.screamBoostMs, 1000);
    finishScream(second);
    assert.equal(enemies.length, 3);
    assert.equal(target.body.velocity.x, 32.5);
    tickScreamBoost(target, 4999);
    assert.equal(target.screamBoostMs, 1);
    tickScreamBoost(target, 16);
    assert.equal(target.screamBoostMs, 0);
    assert.ok(Math.abs(target.body.velocity.x - 25) < 1e-9);
});

test("비명은 감속된 이동 속도에 적용되고 넉백 속도와 웨이브 종료 후에는 영향을 주지 않는다", () => {
    const { caster, add, enemies } = screamGroup(4);
    const slow = add(10, 0), pushed = add(30, 0);
    slow.body.velocity.x = 10;
    pushed.pushMs = 150;
    pushed.body.velocity.x = 310;
    finishScream(caster);
    assert.equal(enemies.length, 4);
    assert.equal(slow.body.velocity.x, 13);
    assert.equal(pushed.body.velocity.x, 310);
    tickScreamBoost(slow, 5000);
    caster.scene.waves.current = undefined;
    finishScream(caster);
    assert.ok(Math.abs(slow.body.velocity.x - 10) < 1e-9);
    assert.equal(slow.screamBoostMs, 0);
});
