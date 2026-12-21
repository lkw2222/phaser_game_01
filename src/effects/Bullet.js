import { impactFlash } from "./CombatEffects";
import { nearTargets } from "../upgrades/SkillState";

export default class Bullet extends Phaser.Physics.Arcade.Sprite {
    constructor(scene, sprite, bearing) {
        super(scene, sprite.x, sprite.y, "bullet");
        this.start = sprite;

        scene.add.existing(this);
        scene.physics.world.enableBody(this);
        scene.m_bullets.add(this);

        this.play("bullet_anim");
        this.setDepth(30);
        this.scale = 0.5;
        this.rotation = bearing + Math.PI / 2;

        const stats = scene.m_player.m_stats;
        this.m_dmg = Math.round(35 * stats.damage);
        this.m_isExplosive = true;
        this.m_blastScale = stats.splashRadius;
        this.m_splashRadius = 80 * this.m_blastScale;
        this.m_splashDmg = scene.m_player.skills.splashDamage(15);
        this.m_speed = 300 * stats.bulletSpeed;
        this.m_type = "bullet";

        scene.physics.velocityFromRotation(bearing, 2 * this.m_speed, this.body.velocity);

        this.body.collideWorldBounds=true;
        this.body.onWorldBounds=true;
    }

    hit(hitTarget) {
        const { skillEffects, m_enemies, village } = this.scene;
        skillEffects.hit(this, hitTarget, this.m_dmg, true);
        for (const enemy of nearTargets(this, m_enemies.getChildren(), village.routes, this.m_splashRadius)) {
            if (enemy !== hitTarget) skillEffects.hit(this, enemy, this.m_splashDmg, false);
        }
        skillEffects.ignite(this, this.m_blastScale);
        impactFlash(this.scene, hitTarget, true, this.m_blastScale);
        this.destroy();
    }
}
