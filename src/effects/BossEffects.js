import { impactFlash } from "./CombatEffects";

// 상점과 스킬 선택 중에는 씬이 계속 실행되므로 공격 예고음도 전투 시계에 맞춘다.
export function syncBossSounds(boss, ...sounds) {
    const { scene } = boss;
    const sync = () => {
        for (const sound of sounds) {
            if (scene.m_isGameOver) sound.stop();
            else if (scene.m_isPaused && sound.isPlaying) sound.pause();
            else if (!scene.m_isPaused && sound.isPaused) sound.resume();
        }
    };
    scene.events.on("postupdate", sync);
    boss.once("destroy", () => {
        scene.events.off("postupdate", sync);
        for (const sound of sounds) sound.destroy();
    });
}

// 경고와 실제 판정은 같은 고정 좌표와 폭을 쓴다.
export function drawBossAttack(g, cast, progress) {
    const { type, origin, targets, radius } = cast;
    const ready = Math.min(1, cast.elapsed / cast.warning);
    const active = ready === 1;
    const charge = type === "gaze" || type === "charge";
    const color = type === "gaze" ? 0xff294b : type === "web" ? 0xff547a : type === "burst" ? 0xff593f : 0xff932e;
    const shine = active ? 0xfff8d5 : 0xffd18c;
    g.clear().setAlpha(active ? 1 - progress : 1);
    if (type === "web") {
        // 가느다란 연결 실은 장식이고 붉은 방사선만 피해를 준다.
        g.lineStyle(1, 0xffe5d4, active ? 0.78 : 0.32);
        for (let i = 0; i < targets.length; i++) {
            const p = targets[i];
            const q = targets[(i + 1) % targets.length];
            const a = Math.hypot(p.x - origin.x, p.y - origin.y);
            const b = Math.hypot(q.x - origin.x, q.y - origin.y);
            const reach = Math.min(a, b, 285 * ready);
            for (let r = 96; r <= reach; r += 54) {
                const x1 = (p.x - origin.x) * r / a;
                const y1 = (p.y - origin.y) * r / a;
                const x2 = (q.x - origin.x) * r / b;
                const y2 = (q.y - origin.y) * r / b;
                g.beginPath().moveTo(origin.x + x1, origin.y + y1)
                    .lineTo(origin.x + 0.44 * (x1 + x2), origin.y + 0.44 * (y1 + y2))
                    .lineTo(origin.x + x2, origin.y + y2).strokePath();
            }
        }
    }
    for (const p of targets) {
        if (type === "burst") {
            g.fillStyle(color, 0.15 + 0.2 * ready).fillCircle(p.x, p.y, radius);
            g.lineStyle(2, color, 1).strokeCircle(p.x, p.y, radius);
            g.lineStyle(2, shine, 1).strokeCircle(p.x, p.y, radius * (1 - ready));
            g.fillStyle(shine, 0.9).fillCircle(p.x, p.y, 4);
            continue;
        }
        const dx = p.x - origin.x;
        const dy = p.y - origin.y;
        const length = Math.hypot(dx, dy);
        if (!length && !charge) continue;
        g.save().translateCanvas(origin.x, origin.y).rotateCanvas(Math.atan2(dy, dx));
        g.fillStyle(color, active ? 0.42 : 0.12 + 0.12 * ready);
        g.fillRect(0, -radius, length, 2 * radius);
        g.beginPath().arc(length, 0, radius, -Math.PI / 2, Math.PI / 2).fillPath();
        if (charge) {
            // 출발점 뒤로 바짝 붙어도 돌진의 첫 판정에 닿을 수 있다.
            g.beginPath().arc(0, 0, radius, Math.PI / 2, Math.PI * 1.5).fillPath();
            g.lineStyle(2, color, 0.9).beginPath().arc(0, 0, radius, Math.PI / 2, Math.PI * 1.5).strokePath();
        }
        g.lineStyle(2, color, 0.9).beginPath().moveTo(0, -radius).lineTo(length, -radius)
            .arc(length, 0, radius, -Math.PI / 2, Math.PI / 2).lineTo(0, radius).strokePath();
        if (type === "rush" || charge) {
            for (let x = 26; x < length; x += 35) {
                g.lineStyle(4, x < length * ready ? shine : color, 0.9)
                    .beginPath().moveTo(x - 10, -12).lineTo(x, 0).lineTo(x - 10, 12).strokePath();
            }
        } else {
            g.lineStyle(active ? 7 : 2, shine, 0.9).lineBetween(0, 0, length * ready, 0);
        }
        g.restore();
    }
}

export function bossImpact(scene, cast) {
    if (cast.type === "burst") {
        for (const point of cast.targets) impactFlash(scene, point, true, 0.62);
    } else {
        const dust = scene.add.image(cast.origin.x, cast.origin.y, "combat-fx", 1)
            .setDepth(5).setScale(0.45).setAlpha(0.8);
        scene.tweens.add({
            targets: dust, scale: 2.2, alpha: 0, duration: 450,
            onComplete: () => dust.destroy()
        });
    }
    scene.sound.play("rupture", { volume: 0.42, rate: cast.type === "rush" ? 1.3 : 0.85 });
}
