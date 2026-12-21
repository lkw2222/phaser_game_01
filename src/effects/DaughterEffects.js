import { syncBossSounds } from "./BossEffects";

// 4번은 정면 응시, 8번은 고개를 숙인 준비 동작, 9~12번은 돌진이다.
export default class DaughterEffects {
    constructor(boss) {
        const { scene, stats } = boss;
        this.boss = boss;
        this.eyes = scene.add.graphics().setDepth(27);
        this.face = scene.add.image(0, 0, stats.texture, 4).setDepth(26.5)
            .setBlendMode(Phaser.BlendModes.ADD).setVisible(false);
        this.gaze = scene.sound.add("daughter-gaze", { volume: 0.53 });
        this.rush = scene.sound.add("daughter-rush", { volume: 0.57 });
        syncBossSounds(boss, this.gaze, this.rush);
        boss.once("destroy", () => {
            this.eyes.destroy();
            this.face.destroy();
        });
    }

    begin() {
        this.boss.setFlipX(false).setFrame(8);
        this.gaze.play();
        this.lastTrail = 0;
    }

    update(cast, progress) {
        const { boss, eyes, face } = this;
        const { origin, targets, elapsed, crouchMs, warning } = cast;
        if (elapsed < crouchMs) return;
        if (elapsed < warning) {
            const t = (elapsed - crouchMs) / (warning - crouchMs);
            const glow = 0.6 + 0.4 * Math.cos(t * 2 * Math.PI);
            boss.setFrame(4);
            face.setPosition(origin.x, origin.y).setVisible(boss.visible)
                .setAlpha((0.18 + 0.25 * glow) * boss.alpha);
            eyes.clear().setAlpha(boss.visible ? boss.alpha : 0);
            for (const offset of [-8, 8]) {
                const x = origin.x + offset, y = origin.y - 31;
                for (let i = 6; i > 0; i--) {
                    eyes.fillStyle(0xff0019, glow * (7 - i) * 0.038).fillCircle(x, y, i * 2.6);
                }
                eyes.fillStyle(0xff2838, glow).fillRect(x - 6 - 12 * t, y, 12 + 24 * t, 1);
                eyes.fillStyle(0xfff4d2, 1).fillRect(x - 1, y - 1, 2, 2);
            }
            return;
        }

        const target = targets[0];
        if (!cast.released) {
            cast.name = "돌진";
            face.setVisible(false);
            eyes.clear();
            this.gaze.stop();
            this.rush.play();
            boss.setFlipX(target.x < origin.x);
        }
        if (progress === 1) return;
        boss.setFrame(9 + Math.floor(progress * 8) % 4);
        if (elapsed - this.lastTrail < 44 || !boss.visible) return;
        this.lastTrail = elapsed;
        const ghost = boss.scene.add.image(boss.x, boss.y, boss.stats.texture, boss.frame.name)
            .setFlipX(boss.flipX).setTintFill(0xdc183b).setDepth(boss.depth - 0.01)
            .setAlpha(0.36 * boss.alpha);
        boss.scene.tweens.add({ targets: ghost, alpha: 0, duration: 155, onComplete: () => ghost.destroy() });
    }
}
