import { impactFlash } from "./CombatEffects";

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
        this.rotation = bearing + Math.PI / 2;

        const stats = scene.m_player.m_stats;
        this.m_dmg = Math.round(12 * stats.damage);
        this.m_speed = 400 * stats.bulletSpeed;
        this.m_type = "bullet";

        scene.physics.velocityFromRotation(bearing, 2 * this.m_speed, this.body.velocity);

        this.body.collideWorldBounds=true;
        this.body.onWorldBounds=true;
    }

    hit(hitTarget) {
        impactFlash(this.scene, hitTarget, false);
        this.destroy();
    }
}
