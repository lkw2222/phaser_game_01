import SmallSpark from "./SmallSpark";

export default class GunBullet extends Phaser.Physics.Arcade.Sprite {
    constructor(scene, sprite, pointer) {
        super(scene, sprite.x, sprite.y, "gun_bullet");

        scene.add.existing(this);
        scene.physics.world.enableBody(this);
        scene.m_bullets.add(this);

        this.play("gun_bullet_anim");
        this.setDepth(31);
        this.scale = 1;
        this.rotation = Phaser.Math.Angle.Between(this.x, this.y, pointer.worldX, pointer.worldY) + Math.PI / 2;

        const stats = scene.m_player.m_stats;
        this.m_dmg = Math.round(12 * stats.damage);
        this.m_speed = 400 * stats.bulletSpeed;
        this.m_type = "bullet";

        const _x = pointer.worldX - this.x;
        const _y = pointer.worldY - this.y;
        const _r = Math.sqrt(_x * _x + _y * _y) / 2;
        this.body.velocity.x = (_x / _r) * this.m_speed;
        this.body.velocity.y = (_y / _r) * this.m_speed;

        this.body.collideWorldBounds=true;
        this.body.onWorldBounds=true;
    }

    hit(hitTarget) {
        new SmallSpark(hitTarget);
        this.destroy();
    }
}