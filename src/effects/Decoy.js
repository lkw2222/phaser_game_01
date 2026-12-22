import { DECOY_MS } from "../items/Decoy.js";

export default class Decoy {
    constructor(scene) {
        this.scene = scene;
        this.active = null;
        this.signal = scene.add.graphics().setDepth(28);
    }

    deploy({ x, y }) {
        // 유인기를 다시 놓으면 추적 목표도 새 장치 한 곳으로 바뀐다.
        this.active = { x, y, type: "decoy", remaining: DECOY_MS };
        this.signal.setPosition(x, y);
        this.update(0);
    }

    targetFor(enemy) {
        return this.scene.bosses.has(enemy) ? null : this.active;
    }

    update(delta) {
        const point = this.active;
        if (!point) return;
        const g = this.signal.clear();
        point.remaining -= delta;
        if (point.remaining <= 0) {
            this.active = null;
            return;
        }

        const age = DECOY_MS - point.remaining;
        const pulse = (age % 1100) / 1100;
        for (const offset of [0, 0.5]) {
            const t = (pulse + offset) % 1;
            const radius = 16 + t * 122;
            g.lineStyle(2, 0xff4960, 0.72 * (1 - t)).strokeEllipse(0, 0, radius * 2, radius * 1.45);
        }
        g.lineStyle(2, 0xff8696, 0.92).beginPath()
            .arc(0, -12, 24, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * point.remaining / DECOY_MS).strokePath();
        g.fillStyle(0x110f1c, 0.8).fillEllipse(0, 0, 34, 12);
        g.fillStyle(0x141c2b).fillRect(-11, -16, 22, 18).fillRect(-2, -30, 4, 18);
        g.fillStyle(0x89958e).fillRect(-9, -14, 18, 4).fillRect(-1, -28, 2, 13);
        g.fillStyle(0x485560).fillRect(-9, -10, 18, 10);
        g.fillStyle(0x151725).fillRect(-7, -8, 14, 6);
        g.fillStyle(0xff5467).fillRect(-6, -7, 4, 4);
        g.fillStyle(0xff3352, 0.28 * (1 - pulse)).fillCircle(0, -29, 10 + 14 * pulse);
        g.fillStyle(0xff3654).fillCircle(0, -29, 5);
        g.fillStyle(0xfff9eb, 1 - pulse).fillCircle(0, -29, 3);
    }
}
