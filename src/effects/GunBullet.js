import { impactFlash } from "./CombatEffects";
import { rollSubPierce } from "../upgrades/UpgradeData";

export default class GunBullet extends Phaser.Physics.Arcade.Sprite {
    constructor(scene, sprite, bearing) {
        super(scene, sprite.x, sprite.y, "gun_bullet");
        this.start = sprite;

        scene.add.existing(this);
        scene.physics.world.enableBody(this);
        scene.m_bullets.add(this);

        this.play("gun_bullet_anim");
        this.setDepth(31);
        this.scale = 1;
        // 40px 길이의 예광 궤적은 빼고 탄두만 충돌시킨다.
        this.body.setSize(2, 2);
        this.rotation = bearing + Math.PI / 2;

        const stats = scene.m_player.m_stats;
        this.m_dmg = Math.round(12 * stats.damage);
        this.m_speed = 400 * stats.bulletSpeed;
        const chance = scene.m_player.skills.value("pierce");
        this.m_pierce = rollSubPierce(stats.subPierce, Math.random(), chance ? chance / 100 : undefined);
        if (this.m_pierce > 0) this.hitTargets = new Set();
        this.m_type = "bullet";

        scene.physics.velocityFromRotation(bearing, 2 * this.m_speed, this.body.velocity);

        this.body.collideWorldBounds=true;
        this.body.onWorldBounds=true;
    }

    hit(hitTarget) {
        this.scene.skillEffects.hit(this, hitTarget, this.m_dmg, true);
        if (this.hitTargets?.size === 0) this.scene.skillEffects.bounce(this, hitTarget);
        impactFlash(this.scene, hitTarget, false);
        if (this.hitTargets && this.hitTargets.size < this.m_pierce) {
            this.hitTargets.add(hitTarget);
        } else {
            this.destroy();
        }
    }
}
