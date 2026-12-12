import { modelHeading } from "../units/TankArmor";
import { onRoad } from "../scenes/Village";

export default class TrackMarks {
    constructor(scene, player) {
        this.graphics = scene.add.graphics().setDepth(0);
        this.last = new Phaser.Math.Vector2(player.x, player.y);
        this.marks = [];
        this.dustDistance = 0;
        this.elapsedMs = 0;
    }

    update(player, delta) {
        // 웨이브 테스트 중 시간을 되돌려도 자국은 실제 이동 시간에 맞춰 사라진다.
        this.elapsedMs += delta;
        const time = this.elapsedMs;
        const distance = this.last.distance(player);
        if (distance >= 6) {
            this.last.set(player.x, player.y);
            this.dustDistance += distance;
            const angle = modelHeading(player.rotation);
            const cos = Math.cos(angle);
            const sin = Math.sin(angle);
            const direction = Math.sign(player.m_currentSpeed);
            for (const side of [-1, 1]) {
                // Project both tracks onto the same ground plane as the hull.
                const x = player.x + 24 * side * cos - direction * 34 * sin;
                const y = player.y + (24 * side * sin + direction * 34 * cos) * 0.56;
                const paved = onRoad(x, y);
                this.marks.push({ x, y, cos, sin, time, paved });
                if (this.dustDistance >= 18) {
                    const dust = player.scene.add.image(x, y, "combat-fx", 1).setDepth(3)
                        .setScale(0.16).setAlpha(paved ? 0.22 : 0.47).setFlipX(side < 0);
                    player.scene.tweens.add({
                        targets: dust, x: x + 8 * side, y: y - 14, scale: 0.46,
                        alpha: 0, duration: 490, onComplete: () => dust.destroy()
                    });
                }
            }
            if (this.dustDistance >= 18) this.dustDistance = 0;
        }

        const g = this.graphics.clear();
        while (this.marks.length && time - this.marks[0].time >= 2600) this.marks.shift();
        for (const mark of this.marks) {
            const { x, y, cos, sin, paved } = mark;
            const alpha = (1 - (time - mark.time) / 2600) * (paved ? 0.32 : 0.5);
            g.lineStyle(3, paved ? 0x242225 : 0x49311c, alpha);
            g.lineBetween(x - 5 * cos, y - 3 * sin, x + 5 * cos, y + 3 * sin);
        }
    }
}
