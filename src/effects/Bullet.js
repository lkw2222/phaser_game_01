
export default class Bullet extends Phaser.Physics.Arcade.Sprite {
    constructor(scene, player, pointer) {
        super(scene, player.x, player.y, "bullet");

        scene.add.existing(this);
        scene.physics.world.enableBody(this);
        scene.m_bullets.add(this);

        this.play("bullet_anim");
        this.setDepth(30);
        this.scale = 0.5;
        this.rotation = Phaser.Math.Angle.Between(this.x, this.y, pointer.worldX, pointer.worldY) + Math.PI / 2;

        const _x = pointer.worldX - this.x;
        const _y = pointer.worldY - this.y;
        const _r = Math.sqrt(_x * _x + _y * _y) / 2;
        this.body.velocity.x = (_x / _r) * 300;
        this.body.velocity.y = (_y / _r) * 300;

        this.body.collideWorldBounds=true;
        this.body.onWorldBounds=true;

        this.m_dmg = 35;
    }

    hit() {
        this.destroy();
    }
}