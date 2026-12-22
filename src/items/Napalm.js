export const STRIP_WIDTH = 600;
export const STRIP_HEIGHT = 160;
export const COLUMNS = 8;
export const COLUMN_WIDTH = STRIP_WIDTH / COLUMNS;
export const FIRST_HIT_MS = 1500;
export const STEP_MS = 75;
export const BURN_MS = 8000;
const TICK_MS = 500;
const BURN_DAMAGE = 25;
const IMPACT_DAMAGE = 120;

export const NAPALM_ITEM = {
    key: "napalm", name: "네이팜 폭격", price: 800, color: "#ff945c", targeted: true,
    description: `착탄 ${IMPACT_DAMAGE} 피해 · ${BURN_MS / 1000}초간 초당 ${BURN_DAMAGE * 1000 / TICK_MS} 피해`,
    apply(player, point) {
        if (!point) return false;
        player.scene.artillery.startNapalm(point);
        return true;
    }
};

// 미리보기와 실제 착탄 구역 모두 맵 안으로 이동해 가장자리에서도 면적을 유지한다.
export function stripCenter(point, bounds) {
    return {
        x: Math.max(STRIP_WIDTH / 2, Math.min(bounds.width - STRIP_WIDTH / 2, point.x)),
        y: Math.max(STRIP_HEIGHT / 2, Math.min(bounds.height - STRIP_HEIGHT / 2, point.y))
    };
}

export class NapalmRun {
    constructor(center) {
        this.center = center;
        this.elapsed = 0;
        this.impacted = new WeakSet();
        this.nextTick = FIRST_HIT_MS + TICK_MS;
        this.columns = Array.from({ length: COLUMNS }, (_, i) => ({
            x: center.x - STRIP_WIDTH / 2 + (i + 0.5) * COLUMN_WIDTH,
            y: center.y, start: FIRST_HIT_MS + i * STEP_MS
        }));
    }

    // 착탄과 화염이 같은 경계를 사용하며 한 위치는 한 구역에만 속한다.
    columnAt(point) {
        const offset = point.x - this.center.x + STRIP_WIDTH / 2;
        if (offset < 0 || offset > STRIP_WIDTH || Math.abs(point.y - this.center.y) > STRIP_HEIGHT / 2) return null;
        return this.columns[Math.min(COLUMNS - 1, Math.floor(offset / COLUMN_WIDTH))];
    }

    burningAt(point, time) {
        const column = this.columnAt(point);
        if (!column) return false;
        const age = time - column.start;
        return age > 0 && age <= BURN_MS;
    }

    advance(delta, enemies, ignite) {
        const before = this.elapsed;
        this.elapsed += delta;
        for (const column of this.columns) {
            if (before >= column.start || this.elapsed < column.start) continue;
            ignite(column);
            // 폭격 진행 방향으로 이동하는 적도 한 번의 폭격에서 착탄 피해는 한 번만 받는다.
            for (const enemy of enemies) {
                if (!enemy.active || !enemy.m_canHit || this.impacted.has(enemy)) continue;
                if (this.columnAt(enemy) !== column) continue;
                this.impacted.add(enemy);
                enemy.hit({ m_isExplosive: true, m_isArtillery: true }, IMPACT_DAMAGE);
            }
        }
        const end = this.columns[COLUMNS - 1].start + BURN_MS;
        while (this.nextTick <= this.elapsed && this.nextTick <= end) {
            for (const enemy of enemies) {
                if (enemy.active && enemy.m_canHit && this.burningAt(enemy, this.nextTick)) {
                    enemy.hit({ fire: true, m_isArtillery: true }, BURN_DAMAGE);
                }
            }
            this.nextTick += TICK_MS;
        }
        return this.elapsed >= end;
    }
}
