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

        this.m_dmg = 35;
        this.m_speed = 300;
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

        this.physics.add.overlap(
            this.m_bullets,
            this.m_enemies,
            (bullet, enemy) => {
                bullet.hit(enemy);
                enemy.hit(bullet);
            },
            null,
            this
        );

        new BigSpark(hitTarget);
        this.destroy();
    }
}