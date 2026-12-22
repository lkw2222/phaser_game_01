import { ENEMY_DATA } from "./EnemyData.js";

export const SCREAM_SPEED_FACTOR = 1 + ENEMY_DATA.screamer.screamSpeedPercent / 100;

// 다음 경로 갱신 전에도 현재 이동 방향을 유지한 채 속도를 바꾼다. 넉백은 제외한다.
function setBoost(enemy, durationMs) {
    const wasBoosted = enemy.screamBoostMs > 0;
    enemy.screamBoostMs = durationMs;
    if (wasBoosted !== (durationMs > 0) && !enemy.pushMs) {
        enemy.body.velocity.scale(durationMs ? SCREAM_SPEED_FACTOR : 1 / SCREAM_SPEED_FACTOR);
    }
}

export function tickScreamBoost(enemy, delta) {
    if (enemy.screamBoostMs <= delta) setBoost(enemy, 0);
    else enemy.screamBoostMs -= delta;
}

export function finishScream(caster) {
    const { scene, stats } = caster;
    const wave = scene.waves.current;
    if (!wave) return;
    for (let i = 0; i < stats.summonCount && scene.regularEnemyCount < wave.limit; i++) {
        if (!scene.spawnEnemy("zombie")) break;
    }

    // 소환할 자리가 없어도 비명이 끝난 순간 범위 안에 있는 아군은 가속한다.
    for (const enemy of scene.m_enemies.getChildren()) {
        if (enemy === caster || !enemy.active || !enemy.m_canHit || scene.bosses.has(enemy)) continue;
        const dx = enemy.x - caster.x, dy = enemy.y - caster.y;
        if (dx * dx + dy * dy <= stats.screamRange ** 2) setBoost(enemy, stats.screamBoostMs);
    }
}
