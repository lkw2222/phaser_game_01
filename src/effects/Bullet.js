import BigSpark from "./BigSpark";

export default class Bullet extends Phaser.Physics.Arcade.Sprite {
    constructor(scene, sprite, pointer) {
        super(scene, sprite.x, sprite.y, "bullet");

        scene.add.existing(this);
        scene.physics.world.enableBody(this);
        scene.m_bullets.add(this);

        this.play("bullet_anim");
        this.setDepth(30);
        this.scale = 0.5;
        this.rotation = Phaser.Math.Angle.Between(this.x, this.y, pointer.worldX, pointer.worldY) + Math.PI / 2;

        const stats = scene.m_player.m_stats;
        this.m_dmg = Math.round(35 * stats.damage);
        this.m_splashRadius = 80 * stats.splashRadius;
        this.m_splashDmg = Math.round(15 * stats.damage);
        this.m_speed = 300 * stats.bulletSpeed;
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
        const enemies = this.scene.m_enemies.getChildren();
        for (const enemy of enemies) {
            if (enemy === hitTarget || !enemy.active) continue;
            const dist = Phaser.Math.Distance.Between(this.x, this.y, enemy.x, enemy.y);
            if (dist <= this.m_splashRadius) {
                enemy.hit(this, this.m_splashDmg);
            }
        }

        new BigSpark(hitTarget);
        this.destroy();
    }
}