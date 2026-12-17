const MINT = 0x64ffcc;
const DARK = 0x082b2a;
const style = {
    fontFamily: "sans-serif", fontSize: "16px", fontStyle: "bold",
    color: "#e0fff2", stroke: "#082526", strokeThickness: 4
};

export default class EscapeMarker {
    constructor(scene, zone) {
        this.zone = zone;
        const { x, y, halfWidth: w, halfHeight: h, direction } = zone;
        const ground = scene.add.graphics().setPosition(x, y).setDepth(4);
        ground.fillStyle(DARK, 0.68).fillRect(-w, -h, w * 2, h * 2);
        ground.lineStyle(6, DARK, 0.9).strokeRect(-w, -h, w * 2, h * 2);
        ground.lineStyle(2, MINT).strokeRect(-w, -h, w * 2, h * 2);
        for (const side of [-1, 1]) {
            for (const end of [-1, 1]) {
                const cx = end * w, cy = side * h;
                ground.fillStyle(0xe0fff2).fillRect(cx - 2, cy - side * 9 - 2, 5, 5);
                ground.lineStyle(5, 0xe0fff2).lineBetween(cx, cy, cx, cy - side * 10)
                    .lineBetween(cx, cy, cx - end * 22, cy);
            }
            for (let i = -4; i <= 4; i++) {
                ground.lineStyle(4, MINT, 0.65).lineBetween(i * 10, side * 35, i * 10 + 5, side * 28);
            }
        }
        // 도로 바깥 방향으로 불이 차례로 들어오는 유도선.
        for (let i = 0; i < 3; i++) {
            const arrow = scene.add.graphics().setPosition(x + direction * (i - 1) * 28, y).setDepth(4);
            arrow.lineStyle(8, MINT).lineBetween(-6 * direction, -16, 8 * direction, 0)
                .lineBetween(8 * direction, 0, -6 * direction, 16);
            scene.tweens.add({
                targets: arrow, alpha: { from: 0.32, to: 1 }, duration: 340,
                delay: i * 150, yoyo: true, repeat: -1, repeatDelay: 420
            });
        }

        const sign = scene.add.graphics();
        sign.fillStyle(DARK).fillRoundedRect(-52, -16, 104, 32, 5);
        sign.lineStyle(2, MINT).strokeRoundedRect(-52, -16, 104, 32, 5);
        sign.fillStyle(MINT).fillTriangle(-8, 21, 8, 21, 0, 30);
        this.label = scene.add.container(x, y - 86, [
            sign, scene.add.text(0, 0, "탈출 지점", style).setOrigin(0.5)
        ]).setDepth(65);

        const disc = scene.add.graphics();
        disc.fillStyle(DARK, 0.96).fillCircle(0, 0, 22);
        disc.lineStyle(2, MINT).strokeCircle(0, 0, 21);
        this.arrow = scene.add.graphics();
        this.arrow.fillStyle(MINT).fillTriangle(-10, -12, 15, 0, -10, 12);
        this.arrow.fillStyle(DARK).fillTriangle(-11, -12, -4, 0, -11, 12);
        this.pointer = scene.add.container(0, 0, [
            disc, this.arrow, scene.add.text(0, 25, "탈출", style).setOrigin(0.5, 0)
        ]).setDepth(102).setScrollFactor(0);
    }

    update(camera, player, bossCount) {
        const { x, y } = this.zone;
        const sx = (x - camera.worldView.left) * camera.zoom;
        const sy = (y - camera.worldView.top) * camera.zoom;
        const top = 64 + bossCount * 46;
        const visible = sx >= 56 && sx <= camera.width - 56
            && sy >= top + 106 && sy <= camera.height - 42;
        this.label.setVisible(visible);
        this.pointer.setVisible(!visible);
        if (!visible) {
            // 카메라가 맵 경계에서 멈춰도 화살표는 전차에서 출구를 향한다.
            this.pointer.setPosition(
                Math.max(36, Math.min(camera.width - 36, sx)),
                Math.max(top + 32, Math.min(camera.height - 126, sy))
            );
            this.arrow.rotation = Math.atan2(y - player.y, x - player.x);
        }
    }
}
