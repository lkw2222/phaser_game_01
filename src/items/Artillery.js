export const STRIKE_COUNT = 10;
export const STRIKE_DAMAGE = 100;
export const TARGET_RADIUS = 165;
export const IMPACT_RADIUS = 120;
export const FALL_MS = 460;

export const ARTILLERY_ITEM = {
    key: "artillery", name: "포격 요청", color: "#ffb362", price: 500, targeted: true,
    description: `지정 범위에 ${STRIKE_COUNT}발 · 발당 ${STRIKE_DAMAGE} 피해`,
    apply(player, point) {
        if (!point) return false;
        player.scene.artillery.start(point);
        return true;
    }
};

// 첫 한 발은 지정점에, 나머지는 원 안의 서로 다른 방향에 배치한다.
export function planStrikes(center, bounds, random = Math.random) {
    const start = random() * Math.PI * 2;
    return Array.from({ length: STRIKE_COUNT }, (_, i) => {
        const angle = start + i * 2.4 + (random() - 0.5) * 0.4;
        const radius = i === 0 ? 0 : TARGET_RADIUS * Math.sqrt((i - random()) / (STRIKE_COUNT - 1));
        return {
            x: Math.max(0, Math.min(bounds.width, center.x + Math.cos(angle) * radius)),
            y: Math.max(0, Math.min(bounds.height, center.y + Math.sin(angle) * radius)),
            delay: i === 0 ? 850 : 580 + Math.floor(random() * 200)
        };
    });
}

export function damageArea(point, enemies, routes) {
    for (const enemy of enemies) {
        if (!enemy.active || !enemy.m_canHit) continue;
        const dx = enemy.x - point.x, dy = enemy.y - point.y;
        if (dx * dx + dy * dy <= IMPACT_RADIUS ** 2 && routes.clear(point, enemy)) {
            enemy.hit({ m_isExplosive: true, m_isArtillery: true }, STRIKE_DAMAGE);
        }
    }
}

// 남은 시간을 다음 프레임에 넘기되 긴 프레임에도 여러 발을 동시에 처리하지 않는다.
export class Volley {
    constructor(points) {
        this.points = points;
        this.index = 0;
        this.remaining = points[0].delay;
        this.falling = false;
    }

    // 지정 원의 중심에서 화면 사각형까지의 최단 거리로 가장자리와 모서리도 판정한다.
    isVisible(view) {
        const { x, y } = this.points[0];
        const dx = Math.max(view.x - x, 0, x - (view.x + view.width));
        const dy = Math.max(view.y - y, 0, y - (view.y + view.height));
        return dx * dx + dy * dy <= TARGET_RADIUS ** 2;
    }

    advance(delta, onFall, onImpact) {
        const point = this.points[this.index];
        if (!point) return;
        this.remaining -= delta;
        if (!this.falling && this.remaining <= FALL_MS) {
            this.falling = true;
            onFall(point);
        }
        if (this.remaining > 0) return;
        onImpact(point);
        this.falling = false;
        this.index++;
        this.remaining = this.points[this.index]?.delay ?? 0;
    }
}
