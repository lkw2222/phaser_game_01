export const SMOKE_RADIUS = 200;
export const SMOKE_MS = 6000;
export const SLOW_PERCENT = 60;
const TICK_MS = 500;
const FIRE_DAMAGE = 10;

export const SMOKES = {
    veil: { name: "일반 연막탄", color: "#f4fcff", description: "적이 추적을 멈추고 무작위로 이동" },
    fire: { name: "백린 연막탄", color: "#fff0ae", description: `초당 ${FIRE_DAMAGE * 1000 / TICK_MS} 피해 · 이동 속도 ${SLOW_PERCENT}% 감소` }
};

export const SMOKE_ITEMS = Object.entries(SMOKES).map(([type, data]) => ({
    ...data, key: "smoke-" + type, smoke: type, price: 200,
    apply: player => player.scene.smoke.deploy(type, player)
}));

// 같은 연막이 겹쳐도 피해와 감속은 한 번만 적용한다. 범위를 벗어나면 잔여 노출도 초기화한다.
export class SmokeStatus {
    control = null;
    slowed = false;
    fireMs = 0;
    wanderMs = 0;

    update(fields, enemy, delta, decoy = null) {
        let veil = null, fire = 0;
        for (const field of fields) {
            const dx = field.x - enemy.x, dy = field.y - enemy.y;
            if (field.remaining <= 0 || dx * dx + dy * dy > SMOKE_RADIUS ** 2) continue;
            if (field.type === "veil") veil = field;
            if (field.type === "fire") fire = Math.max(fire, Math.min(delta, field.remaining));
        }
        const control = decoy ?? veil;
        if (control !== this.control) this.wanderMs = 0;
        this.control = control;
        this.slowed = fire > 0;
        this.fireMs = fire ? this.fireMs + fire : 0;
        const ticks = Math.floor((this.fireMs + 1e-6) / TICK_MS);
        this.fireMs = Math.max(0, this.fireMs - ticks * TICK_MS);
        return ticks * FIRE_DAMAGE;
    }
}
