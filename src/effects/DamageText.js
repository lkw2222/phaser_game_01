export default class DamageText extends Phaser.GameObjects.Text {
    constructor(scene, x, y, dmg, playerHit = false) {
        super(scene, x, y, `-${dmg}`, {
            fontFamily: "Arial, sans-serif",
            fontSize: playerHit ? "19px" : "16px",
            color: playerHit ? "#ff7865" : "#fff2c9",
            fontStyle: "bold",
            stroke: "#421e1a",
            strokeThickness: 4,
        });

        scene.add.existing(this);
        this.setDepth(80);
        this.setOrigin(0.5, 1).setScale(1.28);

        scene.tweens.add({
            targets: this,
            x: x + Phaser.Math.Between(-12, 12),
            y: y - 50,
            scale: { value: 1, duration: 130 },
            alpha: { value: 0, ease: "Cubic.easeIn" },
            duration: 710,
            ease: "Quad.easeOut",
            onComplete: () => this.destroy(),
        });
    }
}
