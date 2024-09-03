
export default class BigSpark extends Phaser.GameObjects.Sprite {
    constructor(sprite) {
        super(sprite.scene, sprite.x, sprite.y, "explosions");

        this.scale = 2;
        this.setDepth(50);
        this.play("big_spark_anim");

        sprite.scene.add.existing(this);
    }
}