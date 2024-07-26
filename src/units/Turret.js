
export default class Turret extends Phaser.Physics.Arcade.Sprite {
    constructor(player) {
        super(player.scene, player.x, player.y, "turret");

        player.scene.add.existing(this);
        player.scene.physics.add.existing(this);

        this.setDepth(51);
        this.setOrigin(0.5, 0.6585);
        this.scale = 1.5;

        player.m_followers.add(this);
    }
}