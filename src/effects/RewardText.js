export default class RewardText extends Phaser.GameObjects.Text {
    constructor(scene, x, y, amount) {
        super(scene, x, y, `+${amount}`, {
            fontSize: "20px",
            color: "#ffd11a",
            fontStyle: "bold",
            stroke: "#000000",
            strokeThickness: 3,
        });

        scene.add.existing(this);
        this.setDepth(101);
        this.setOrigin(0.5, 1);

        scene.tweens.add({
            targets: this,
            y: y - 50,
            alpha: 0,
            duration: 1000,
            ease: "Linear",
            onComplete: () => this.destroy(),
        });
    }
}
