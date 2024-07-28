
export default class SmallSpark extends Phaser.GameObjects.Sprite {
    constructor(sprite) {
        super(sprite.scene, sprite.x, sprite.y, "small_spark");

        this.scale = 1;
        this.setDepth(50);
        this.play("small_spark_anim");

        sprite.scene.add.existing(this);
    }
}