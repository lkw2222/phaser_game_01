export const SMOKE_RADIUS = 200;
export const SMOKE_MS = 6000;
const BURN_MS = 3000;
const TICK_MS = 500;
const POISON_DAMAGE = 10;
const FIRE_DAMAGE = 6;
// 프레임 간격을 누적할 때 500ms가 499.999999999ms로 끝나는 경우를 보정한다.
const ticks = ms => Math.floor((ms + 1e-6) / TICK_MS);

export const SMOKES = {
    veil:    { name: "일반 연막", color: "#f4fcff", description: "전차 인식 및 추적 해제" },
    confuse: { name: "교란 연막", color: "#a1aab5", description: "무작위 방향으로 이동" },
    frost:   { name: "냉기 연막", color: "#71ddff", description: "이동 속도 60% 감소" },
    poison:  { name: "독성 연막", color: "#b0f950", description: `범위 안에서 초당 ${POISON_DAMAGE * 1000 / TICK_MS} 피해` },
    fire:    { name: "소이 연막", color: "#ff9438", description: `초당 ${FIRE_DAMAGE * 1000 / TICK_MS} 피해 · 이탈 후 ${BURN_MS / 1000}초 지속` },
    lure:    { name: "유인 연막", color: "#ff535d", description: "연막 중심으로 유인" }
};

export const SMOKE_ITEMS = Object.entries(SMOKES).map(([type, data]) => ({
    ...data, key: "smoke-" + type, smoke: type, price: 200,
    apply: player => player.scene.smoke.deploy(type, player)
}));

// 적마다 노출 시간을 따로 기록한다. 같은 종류가 겹쳐도 피해와 감속은 한 번만 적용한다.
export class SmokeStatus {
    control = null;
    slowed = false;
    poisonMs = 0;
    burnMs = 0;
    fireMs = 0;
    wanderMs = 0;

    update(fields, enemy, delta) {
        let control = null, poison = 0, fire = 0;
        this.slowed = false;
        for (const field of fields) {
            const dx = field.x - enemy.x, dy = field.y - enemy.y;
            if (dx * dx + dy * dy > SMOKE_RADIUS ** 2) continue;
            const exposure = Math.min(delta, field.remaining);
            switch (field.type) {
                case "frost": this.slowed = true; break;
                case "poison": poison = Math.max(poison, exposure); break;
                case "fire": fire = Math.max(fire, exposure); break;
                // 이동 방향을 바꾸는 효과끼리 겹치면 마지막에 사용한 연막을 따른다.
                default: control = field;
            }
        }
        if (control !== this.control) this.wanderMs = 0;
        this.control = control;

        this.poisonMs = poison ? this.poisonMs + poison : 0;
        if (fire) this.burnMs = fire + BURN_MS;
        this.fireMs += Math.min(this.burnMs, delta);
        this.burnMs = Math.max(0, this.burnMs - delta);
        const poisonTicks = ticks(this.poisonMs), fireTicks = ticks(this.fireMs);
        this.poisonMs = Math.max(0, this.poisonMs - poisonTicks * TICK_MS);
        this.fireMs = this.burnMs ? Math.max(0, this.fireMs - fireTicks * TICK_MS) : 0;
        return poisonTicks * POISON_DAMAGE + fireTicks * FIRE_DAMAGE;
    }
}
