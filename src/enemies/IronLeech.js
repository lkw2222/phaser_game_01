import BossZombie from "./BossZombie";
import { syncBossSounds } from "../effects/BossEffects.js";
import { BITE, BURROW, bitePoint, emergencePoint, drainHit } from "./LeechAttack.js";
import { leechWarning, leechImpact, leechDrain } from "../effects/LeechEffects.js";

const RECOVERY = 450;

export default class IronLeech extends BossZombie {
    damageTaken = 0;
    surfaceRemaining = 0;

    constructor(scene, spawn, stats) {
        super(scene, spawn, stats);
        this.dig = scene.sound.add("leech-dig");
        this.bite = scene.sound.add("leech-bite");
        syncBossSounds(this, this.dig, this.bite);
    }

    hit(source, damage) {
        const before = this.m_hp;
        super.hit(source, damage);
        this.damageTaken += before - this.m_hp;
    }

    updateBehavior(player, delta) {
        this.surfaceRemaining = Math.max(0, this.surfaceRemaining - delta);
        if (this.cast) return this.updateCast(player, delta);

        // 피해 처리와 사망 판정이 모두 끝난 후에만 잠복한다. 진행 중인 물기는 끝까지 보여 준다.
        if (!this.surfaceRemaining && this.damageTaken >= this.stats.burrowDamage) {
            this.damageTaken = 0;
            this.body.stop();
            this.body.enable = false;
            this.m_canHit = false;
            this.cast = {
                name: "잠복", type: "burrow", elapsed: 0, origin: { x: this.x, y: this.y },
                radius: BURROW.radius, warning: BURROW.warning, release: BURROW.dive + BURROW.warning
            };
            this.showAction(this.cast.release + RECOVERY);
            this.setFrame(9);
            this.dig.play({ volume: 0.55, rate: 1 });
            return;
        }
        if (this.smoke.control) return super.updateBehavior(player, delta);

        const distance = Math.hypot(player.x - this.x, player.y - this.y);
        if (!this.attackCooldownMs && distance <= BITE.range && this.visible && this.routes.clear(this, player)) {
            this.body.stop();
            this.cast = {
                name: "물기", type: "bite", elapsed: 0, target: bitePoint(this, player),
                radius: BITE.radius, warning: BITE.warning, release: BITE.warning
            };
            this.showAction(BITE.warning + RECOVERY);
            this.scene.sound.play("meat_hit", { volume: 0.38, rate: 0.55 });
            return;
        }
        this.moveElapsedMs += delta;
        if (this.moveElapsedMs < 100) return;
        this.moveElapsedMs %= 100;
        if (distance < 76 && this.routes.clear(this, player)) this.body.stop();
        else this.moveTowards(player);
    }

    _syncVisuals() {
        super._syncVisuals();
        // 전차 바로 아래에서 튀어나와도 차체와 포탑을 가리지 않는다.
        const player = this.scene.m_player;
        const distance = Math.hypot(this.x - player.x, this.y - player.y);
        if (distance < 80 && this.depth > player.depth) {
            this.setAlpha(this.alpha * Math.max(0.44, distance / 80));
        }
        if (this.cast?.type !== "burrow" || this.cast.released) return;
        this.m_shadow.setVisible(false);
        if (this.cast.elapsed >= 300) this.setVisible(false);
    }

    updateCast(player, delta) {
        const cast = this.cast;
        cast.elapsed += delta;
        const burrow = cast.type === "burrow";
        if (burrow && !cast.target) {
            if (cast.elapsed < BURROW.dive) {
                if (cast.elapsed >= 140) this.setFrame(10);
                return;
            }
            cast.name = "출현 예고";
            cast.target = emergencePoint(player, cast.origin, this.routes);
            // 잠복 중에도 방향 표시가 출현 지점을 가리키게 한다.
            this.body.reset(cast.target.x, cast.target.y);
            this.dig.play({ volume: 0.42, rate: 0.52 });
        }
        if (cast.elapsed < cast.release) {
            leechWarning(this.warning, cast);
            return;
        }
        if (!cast.released) {
            cast.released = true;
            this.warning.clear();
            if (burrow) {
                this.body.enable = true;
                this.m_canHit = true;
                this.surfaceRemaining = this.stats.surfaceMs;
                this.setFlipX(player.x < this.x);
                cast.name = "출현";
            }
            this.setFrame(burrow ? 11 : 8);
            this.bite.play({ volume: 0.6, rate: burrow ? 0.85 : 1.1 });
            leechImpact(this.scene, cast);
            const healed = drainHit(this, player, cast, Phaser.Math.Between(...this.stats.damage));
            if (healed) {
                cast.name = "흡혈";
                leechDrain(this, player, healed);
            }
        }
        if (cast.elapsed >= cast.release + RECOVERY) {
            this.attackCooldownMs = this.stats.attackIntervalMs;
            this.cast = null;
        }
    }
}
