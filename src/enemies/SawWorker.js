import BossZombie from "./BossZombie";
import { touchesLine } from "./GazeRush.js";
import { planSawAttack, sweptByBlade } from "./SawAttack.js";
import SawEffects from "../effects/SawEffects.js";

export default class SawWorker extends BossZombie {
    constructor(scene, spawn, stats) {
        super(scene, spawn, stats);
        this.saw = new SawEffects(this);
    }

    get moveSpeed() {
        return super.moveSpeed * (this.enraged ? 1.35 : 1);
    }

    _syncVisuals() {
        super._syncVisuals();
        // 전차가 거인의 발밑까지 접근해도 조작 방향을 볼 수 있게 한다.
        const player = this.scene.m_player;
        const distance = Math.hypot(this.x - player.x, this.y - player.y);
        if (distance < 85 && this.depth > player.depth) {
            this.setAlpha(this.alpha * Math.max(0.5, distance / 85));
        }
        this.saw?.sync();
    }

    updateBehavior(player, delta) {
        if (this.cast) return this.updateCast(player, delta);
        if (this.smoke.control) return super.updateBehavior(player, delta);
        if (this.visible && !this.attackCooldownMs) {
            const attack = planSawAttack(this, player, this.scene.physics.world.bounds);
            if (attack) {
                this.body.stop();
                this.cast = attack;
                this.showAction(attack.warning + attack.duration);
                this.saw.begin(attack);
                return;
            }
        }
        this.moveElapsedMs += delta;
        if (this.moveElapsedMs < 100) return;
        this.moveElapsedMs %= 100;
        if (Math.hypot(player.x - this.x, player.y - this.y) < 94 && this.routes.clear(this, player)) {
            this.body.stop();
        } else this.moveTowards(player);
    }

    updateCast(player, delta) {
        const cast = this.cast;
        const previous = cast.progress;
        cast.elapsed += delta;
        cast.progress = Phaser.Math.Clamp((cast.elapsed - cast.warning) / cast.duration, 0, 1);
        this.saw.draw(cast);
        if (cast.elapsed < cast.warning) return;

        const { origin, progress, radius } = cast;
        let contact;
        if (cast.type === "charge") {
            const end = cast.targets[0];
            const last = { x: this.x, y: this.y };
            this.body.reset(Phaser.Math.Linear(origin.x, end.x, progress),
                Phaser.Math.Linear(origin.y, end.y, progress));
            if (progress < 1) this.setFrame(8 + Math.floor(progress * 8) % 4);
            contact = touchesLine(last, this, player, radius);
        } else {
            contact = sweptByBlade(cast, player, previous, progress);
        }
        if (!cast.hit && contact && this.routes.clear(this, player)) this.strike(player);
        if (progress === 1) {
            this.warning.clear();
            this.cast = null;
            this.patternIndex = cast.type === "charge" ? 0 : 1;
            this.attackCooldownMs = this.stats.attackIntervalMs * (this.enraged ? 0.6 : 1);
        }
    }
}
