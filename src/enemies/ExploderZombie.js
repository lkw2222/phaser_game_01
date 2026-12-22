import Zombie from "./Zombie";
import { ENEMY_DATA } from "./EnemyData";
import { impactFlash } from "../effects/CombatEffects";

export default class ExploderZombie extends Zombie {
    constructor(scene, spawn) {
        super(scene, spawn, ENEMY_DATA.exploder);
        this.fuse = null;
        this.warning = scene.add.graphics().setDepth(4);
        this.once("destroy", () => this.warning.destroy());
    }

    attack() {
        this.body.stop();
        this.fuse = this.stats.fuseMs;
        this.showAction(this.fuse);
    }

    updateBehavior(player, delta) {
        if (this.smoke.control) this.fuse = null;
        if (this.fuse === null) super.updateBehavior(player, delta);
        else {
            this.fuse -= delta;
            if (this.fuse <= 0) {
                this.queueDeath(true);
                return;
            }
        }

        const armed = this.fuse !== null;
        const pulse = (1 + Math.sin(this.scene.time.now / (armed ? 38 : 170))) / 2;
        const g = this.warning.clear();
        if (!this.visible) return;
        g.fillStyle(0xff3311, 0.14 + pulse * 0.22).fillCircle(this.x, this.y, 24);
        if (!armed) return;
        const radius = this.stats.blastRadius;
        g.fillStyle(0xee3420, 0.1 + pulse * 0.12).fillCircle(this.x, this.y, radius);
        g.lineStyle(2, 0xff6244, 0.85).strokeCircle(this.x, this.y, radius);
        g.lineStyle(2, 0xffce79, 0.9).strokeCircle(this.x, this.y, radius * this.fuse / this.stats.fuseMs);
    }

    onDeath() {
        this.killedByExplosion = true;
        super.onDeath();
        const { scene, stats } = this;
        if (!scene.sound.isPlaying("rupture")) scene.sound.play("rupture", { volume: 0.48 });
        impactFlash(scene, this, true, stats.blastRadius / 80);
        const reaches = target => Phaser.Math.Distance.BetweenPoints(this, target) <= stats.blastRadius
            && this.routes.clear(this, target);
        const damage = Phaser.Math.Between(...stats.damage);
        if (reaches(scene.m_player)) scene.m_player.hit(damage);
        // 폭발에 휘말린 적도 자기 update에서 사망을 확정해 연쇄 폭발의 재귀를 막는다.
        for (const enemy of scene.m_enemies.getChildren()) {
            if (enemy.m_canHit && reaches(enemy)) enemy.hit({ m_isExplosive: true }, damage);
        }
    }
}
