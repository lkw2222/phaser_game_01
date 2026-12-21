const TAU = 2 * Math.PI;

export function leechWarning(g, cast) {
    const { x, y } = cast.target;
    const { radius, release, elapsed, warning } = cast;
    const t = 1 - (release - elapsed) / warning;
    const color = t > 0.75 ? 0xff4e31 : 0xff9a36;
    g.clear().fillStyle(0x501525, 0.32 + 0.16 * t).fillCircle(x, y, radius);
    if (cast.type === "burrow") {
        // 균열이 퍼지면서 주변 흙과 돌이 들썩인다.
        for (let i = 0; i < 13; i++) {
            const angle = i * 2.4;
            const dx = Math.cos(angle), dy = Math.sin(angle);
            const length = radius * (0.22 + 0.64 * t) * (1 - (i % 3) * 0.13);
            const offset = (i % 2 ? 1 : -1) * length * 0.18;
            const midX = x + dx * length * 0.55 + dy * offset;
            const midY = y + dy * length * 0.55 - dx * offset;
            const endX = x + dx * length, endY = y + dy * length;
            g.lineStyle(4, 0x1d0e19, 0.95).beginPath().moveTo(x, y)
                .lineTo(midX, midY).lineTo(endX, endY).strokePath();
            g.lineStyle(1, color, t).lineBetween(midX, midY, endX, endY);
            const hop = Math.abs(Math.sin(elapsed * 0.023 + i)) * (3 + 7 * t);
            g.fillStyle(0x231a1b).fillRect(endX - 4, endY - hop, 8, 6);
            g.fillStyle(0xc18a5a).fillRect(endX - 3, endY - hop, 5, 3);
        }
        g.fillStyle(0x120b16, 0.9).fillEllipse(x, y, 16 + t * 30, 10 + t * 18);
    }
    g.lineStyle(5, 0x250f1f, 0.68).strokeCircle(x, y, radius);
    g.lineStyle(2, color, 1).strokeCircle(x, y, radius);
    g.lineStyle(3, 0xffedaa, 1).beginPath().arc(x, y, radius, -TAU / 4, TAU * (t - 0.25)).strokePath();
    for (let i = 0; i < 8; i++) {
        const a = TAU * i / 8;
        const dx = Math.cos(a), dy = Math.sin(a);
        const u = x + dx * (radius - 6), v = y + dy * (radius - 6);
        g.fillStyle(color, 1).fillTriangle(u + dy * 5, v - dx * 5, u - dy * 5, v + dx * 5,
            u - dx * (7 + t * 8), v - dy * (7 + t * 8));
    }
}

export function leechImpact(scene, cast) {
    const { x, y } = cast.target;
    const burrow = cast.type === "burrow";
    const g = scene.add.graphics().setDepth(21);
    scene.tweens.addCounter({
        from: 0, to: 1, duration: burrow ? 490 : 290,
        onUpdate: tween => {
            const t = tween.getValue(), r = cast.radius * (0.35 + t * 0.8);
            g.clear().setAlpha(1 - t);
            g.lineStyle(5, 0xffc76f, 0.82).strokeCircle(x, y, r);
            if (!burrow) return;
            for (let i = 0; i < 22; i++) {
                const a = i * 2.4, distance = r * (0.8 + 0.17 * (i % 4));
                const u = x + distance * Math.cos(a);
                const v = y + distance * Math.sin(a) - t * (1 - t) * (130 + i * 7);
                g.fillStyle(0x321c20).fillRect(u, v, 9, 8);
                g.fillStyle(0xad704c).fillRect(u, v, 7, 4);
            }
        },
        onComplete: () => g.destroy()
    });
}

export function leechDrain(boss, player, amount) {
    const { scene, x, y, flipX } = boss;
    const startX = player.x, startY = player.y;
    const g = scene.add.graphics().setDepth(30);
    const textX = x + (x >= player.x ? 58 : -58);
    const text = scene.add.text(textX, y - 76, `+${amount} HP`, {
        fontSize: "18px", fontFamily: "monospace", fontStyle: "bold",
        color: "#89ffc3", stroke: "#132129", strokeThickness: 4
    }).setOrigin(0.5).setDepth(80);
    scene.tweens.addCounter({
        from: 0, to: 1, duration: 850,
        onUpdate: tween => {
            const t = tween.getValue();
            text.setY(y - 76 - t * 45).setAlpha(Math.min(1, (1 - t) * 3));
            g.clear();
            for (let i = 0; i < 8; i++) {
                const p = t * 2 - i * 0.08;
                if (p < 0 || p > 1) continue;
                const arc = Math.sin(p * Math.PI);
                const u = startX + (x + (flipX ? -40 : 40) - startX) * p + arc * (i % 2 ? 22 : -22);
                const v = startY + (y - 20 - startY) * p - arc * (30 + i * 7);
                g.fillStyle(0xbd1238).fillCircle(u, v, 5);
                g.fillStyle(0xffbc86).fillCircle(u + 1, v - 2, 2);
            }
        },
        onComplete: () => { text.destroy(); g.destroy(); }
    });
}
