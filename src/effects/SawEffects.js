import { drawBossAttack, syncBossSounds } from "./BossEffects.js";
import { bladeAngle } from "../enemies/SawAttack.js";

function drawSweep(g, cast) {
    const { origin: { x, y }, radius, angle, arc, progress } = cast;
    const left = angle - arc / 2, right = angle + arc / 2;
    const ready = Math.min(1, cast.elapsed / cast.warning);
    const color = ready > 0.75 ? 0xff392b : 0xff872f;
    const from = cast.direction > 0 ? bladeAngle(cast, progress) : left;
    const to = cast.direction > 0 ? right : bladeAngle(cast, progress);
    g.clear().setAlpha(1);
    if (progress >= 1) return;
    g.fillStyle(0xb01322, 0.18 + ready * 0.17)
        .beginPath().moveTo(x, y).arc(x, y, radius, from, to).closePath().fillPath();
    g.lineStyle(2, color, 1).beginPath().moveTo(x, y)
        .arc(x, y, radius, from, to).closePath().strokePath();
    if (progress === 0) {
        // 한쪽 끝에서 차오르는 밝은 테두리로 회전 방향과 남은 시간을 알린다.
        const start = cast.direction > 0 ? left : right - ready * arc;
        g.lineStyle(4, 0xffe593, 1).beginPath().arc(x, y, radius - 4, start, start + ready * arc).strokePath();
        for (let i = 1; i < 8; i++) {
            const a = bladeAngle(cast, i / 8);
            const u = x + (radius - 21) * Math.cos(a), v = y + (radius - 21) * Math.sin(a);
            g.save().translateCanvas(u, v).rotateCanvas(a + cast.direction * Math.PI / 2);
            g.lineStyle(3, i / 8 < ready ? 0xffe593 : color).beginPath()
                .moveTo(-5, -6).lineTo(2, 0).lineTo(-5, 6).strokePath();
            g.restore();
        }
    } else {
        const a = bladeAngle(cast, Math.max(0, progress - 0.2));
        const b = bladeAngle(cast, progress);
        for (const r of [radius, radius - 12, radius - 32]) {
            g.lineStyle(5, 0xffcf67, 0.85).beginPath().arc(x, y, r, Math.min(a, b), Math.max(a, b)).strokePath();
        }
    }
}

export default class SawEffects {
    constructor(boss) {
        this.boss = boss;
        const { scene } = boss;
        this.blade = scene.add.image(boss.x, boss.y, "corpse-saw", 0).setOrigin(24 / 184, 0.5);
        this.sparks = scene.add.graphics().setDepth(22);
        this.rev = scene.sound.add("saw-rev", { volume: 0.42 });
        this.cut = scene.sound.add("saw-cut", { volume: 0.54 });
        syncBossSounds(boss, this.rev, this.cut);
        boss.once("destroy", () => {
            this.blade.destroy();
            this.sparks.destroy();
        });
        this.sync();
    }

    begin(cast) {
        this.rev.play({ rate: 1350 / cast.warning });
        this.draw(cast);
    }

    draw(cast) {
        if (cast.type === "sweep") drawSweep(this.boss.warning, cast);
        else drawBossAttack(this.boss.warning, cast, cast.progress);
        if (!cast.released && cast.elapsed >= cast.warning) {
            cast.released = true;
            this.rev.stop();
            this.cut.play({ rate: 580 / cast.duration });
        }
    }

    sync() {
        const { boss, blade, sparks } = this;
        const { cast, x, y, flipX, visible, alpha, enraged } = boss;
        const time = boss.scene.time.now;
        const phase = cast ? cast.elapsed : time;
        const swinging = cast?.type === "sweep";
        // 돌진할 때는 톱을 뒤로 빼고 어깨로 들이받는다.
        const angle = swinging ? bladeAngle(cast, cast.progress)
            : cast ? cast.angle + Math.PI - (flipX ? -0.35 : 0.35)
            : (flipX ? Math.PI - 0.35 : 0.35) + 0.05 * Math.sin(time * 0.007);
        const handY = y + (swinging ? 0 : cast?.released ? 18 : 10);
        blade.setVisible(visible).setAlpha(alpha).setPosition(x, handY).setRotation(angle)
            .setFlipY(Math.cos(angle) < 0).setFrame(Math.floor(phase / (cast ? 35 : 95)) % 4)
            .setDepth(boss.depth + (Math.sin(angle) < -0.6 ? -0.0001 : 0.0001));
        sparks.clear().setAlpha(alpha);
        if (!visible) return;
        if (enraged) {
            const glow = 0.12 + 0.06 * Math.sin(time * 0.015);
            sparks.fillStyle(0xff231b, glow).fillEllipse(x, y - 13, 148, 180);
            for (let i = 0; i < 18; i++) {
                const t = (time / 720 + i * 0.37) % 1;
                const u = x + Math.sin(i * 45) * (53 + 30 * t);
                const v = y + 66 - t * 151;
                sparks.fillStyle(i % 2 ? 0xff432a : 0xffbe4a, 1 - t).fillRect(u, v, 3, 6);
            }
        }
        if (!cast) return;
        const dx = Math.cos(angle), dy = Math.sin(angle);
        for (let i = 0; i < (cast.released ? 18 : 6); i++) {
            const t = (phase / 230 + i * 0.31) % 1;
            const shift = (i % 2 ? 1 : -1) * (16 + 29 * t);
            const along = 148 - (i * 17 % 80) - 44 * t;
            const u = x + along * dx - shift * dy, v = handY + along * dy + shift * dx;
            sparks.lineStyle(2, i % 3 ? 0xff8822 : 0xfff3a1, 1 - t)
                .lineBetween(u, v, u - dx * 8, v - dy * 8);
        }
    }
}
