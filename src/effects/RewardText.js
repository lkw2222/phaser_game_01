export default class RewardText extends Phaser.GameObjects.Text {
    constructor(scene, x, y, amount) {
        super(scene, x, y, `+$${amount}`, {
            fontFamily: "Arial, sans-serif",
            fontSize: "19px",
            color: "#ffe372",
            fontStyle: "bold",
            stroke: "#42290e",
            strokeThickness: 4,
        });

        scene.add.existing(this);
        this.setDepth(81);
        this.setOrigin(0.5, 1).setScale(0.65);

        scene.tweens.add({
            targets: this,
            x: x + 24,
            y: y - 44,
            scale: { value: 1, duration: 200, ease: "Back.easeOut" },
            alpha: { value: 0, ease: "Quart.easeIn" },
            duration: 960,
            ease: "Quad.easeOut",
            onComplete: () => this.destroy(),
        });
    }
}
