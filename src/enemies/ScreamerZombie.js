import Zombie from "./Zombie";
import { ENEMY_DATA } from "./EnemyData";

export default class ScreamerZombie extends Zombie {
    constructor(scene, spawn) {
        super(scene, spawn, ENEMY_DATA.screamer);
        this.screamCooldown = 0;
        this.screamRemaining = 0;
        this.rings = scene.add.graphics().setDepth(21);
        this.once("destroy", () => this.rings.destroy());
    }

    canSummon() {
        const wave = this.scene.waves.current;
        return wave && this.scene.regularEnemyCount < wave.limit;
    }

    updateBehavior(player, delta) {
        const { stats } = this;
        this.screamCooldown = Math.max(0, this.screamCooldown - delta);
        if (this.screamRemaining && this.smoke.control) {
            this.screamRemaining = 0;
            this.rings.clear();
            this.screamCooldown = stats.screamIntervalMs;
        }
        if (!this.screamRemaining) {
            if (this.smoke.control || this.screamCooldown || this.stunRemainingMs || !this.canSummon()
                || Phaser.Math.Distance.BetweenPoints(this, player) > stats.screamRange) {
                super.updateBehavior(player, delta);
                return;
            }
            this.body.stop();
            if (!this.scene.sound.isPlaying("banshee")) this.scene.sound.play("banshee", { volume: 0.25 });
            this.screamRemaining = stats.screamMs;
            this.showAction(stats.screamMs);
        }

        this.screamRemaining = Math.max(0, this.screamRemaining - delta);
        const g = this.rings.clear();
        if (this.screamRemaining) {
            if (!this.visible) return;
            const progress = 1 - this.screamRemaining / stats.screamMs;
            for (let i = 0; i < 3; i++) {
                const t = progress * 1.6 - i * 0.3;
                if (t < 0 || t >= 1) continue;
                g.lineStyle(2, 0x70faff, 1 - t).strokeCircle(this.x, this.y - 14, 7 + t * 88);
            }
            return;
        }

        this.screamCooldown = stats.screamIntervalMs;
        for (let i = 0; i < stats.summonCount && this.canSummon(); i++) {
            if (!this.scene.spawnEnemy("zombie")) break;
        }
    }
}
