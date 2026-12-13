const FIRE = 0;
const SMOKE = 1;
const MUZZLE = 2;
const SPARK = 3;

function fade(image, duration, motion = {}) {
    image.scene.tweens.add({
        targets: image,
        duration,
        ...motion,
        alpha: { value: 0, ease: "Quad.easeIn" },
        onComplete: () => image.destroy()
    });
}

function glow(scene, x, y, size, duration) {
    if (!scene.textures.exists("flash-light")) {
        const texture = scene.textures.createCanvas("flash-light", 64, 64);
        const ctx = texture.getContext();
        const light = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
        light.addColorStop(0, "#fff8ac");
        light.addColorStop(0.35, "rgba(255,155,41,0.58)");
        light.addColorStop(1, "rgba(255,101,18,0)");
        ctx.fillStyle = light;
        ctx.fillRect(0, 0, 64, 64);
        texture.refresh();
    }
    const light = scene.add.image(x, y, "flash-light").setDepth(47)
        .setDisplaySize(size, size).setBlendMode(Phaser.BlendModes.ADD);
    fade(light, duration);
}

function puff(scene, x, y, scale, duration, drift, rise) {
    const smoke = scene.add.image(x, y, "combat-fx", SMOKE)
        .setDepth(48).setFlipX(drift < 0).setAlpha(0.7).setScale(scale * 0.35);
    fade(smoke, duration, { x: x + drift, y: y - rise, scale, ease: "Cubic.easeOut" });
}

export function muzzleFlash(scene, point, angle, heavy) {
    const { x, y } = point;
    const size = heavy ? 1.1 : 0.47;
    const flame = scene.add.image(x, y, "combat-fx", MUZZLE)
        .setDepth(50).setOrigin(0.23, 0.55).setScale(size).setRotation(angle);
    fade(flame, heavy ? 115 : 68, { scaleX: size * 0.4 });
    glow(scene, x, y, heavy ? 106 : 42, heavy ? 145 : 70);
    if (heavy) {
        puff(scene, x, y, 0.68, 440, 22 * Math.cos(angle), 15 - 16 * Math.sin(angle));
    }
}

export function impactFlash(scene, point, heavy, scale = 1) {
    const { x, y } = point;
    glow(scene, x, y, heavy ? 164 * scale : 55, heavy ? 250 : 100);
    const spark = scene.add.image(x, y, "combat-fx", SPARK)
        .setDepth(53).setRotation(Math.random() * Math.PI).setScale(heavy ? 1.6 * scale : 0.65);
    fade(spark, heavy ? 120 : 145, { scale: heavy ? 2 * scale : 0.36 });
    if (!heavy) return;

    scene.nightLighting.illuminateBlast(x, y, scale);
    puff(scene, x - 5 * scale, y, 1.17 * scale, 760, -20 * scale, 38 * scale);
    puff(scene, x + 6 * scale, y, 0.95 * scale, 640, 25 * scale, 24 * scale);
    const fire = scene.add.image(x, y, "combat-fx", FIRE)
        .setDepth(52).setScale(0.42 * scale).setFlipX(Math.random() < 0.5);
    fade(fire, 330, { scale: 1.45 * scale, y: y - 13 * scale, ease: "Cubic.easeOut" });
}

function scorch(scene, x, y) {
    const mark = scene.add.graphics({ x, y }).setDepth(1);
    mark.fillStyle(0x392419, 0.52).fillEllipse(0, 0, 86, 44);
    for (let i = 0; i < 60; i++) {
        const angle = i * 2.4;
        const radius = 22 + Math.random() * 42;
        const dx = Math.cos(angle), dy = Math.sin(angle) * 0.57;
        const px = Math.round(radius * dx), py = Math.round(radius * dy);
        mark.lineStyle(2 + i % 5, 0x20191c, 0.38);
        mark.lineBetween(px * 0.45, py * 0.45, px, py);
        mark.fillStyle(0x231e1a, 0.68).fillRect(px, py, 2 + i % 4, 3);
        if (i % 5 === 0) mark.fillStyle(0xff8636, 0.78).fillRect(px, py, 3, 2);
    }
    mark.fillStyle(0x140f18, 0.8).fillEllipse(0, 0, 47, 20);
    fade(mark, 5500);
}

export function artilleryImpact(scene, point) {
    const { x, y } = point;
    // 기존 주포 섬광과 야간 시야 마스크를 함께 확대한다.
    impactFlash(scene, point, true, Math.max(1.8, scene.m_player.m_stats.splashRadius * 1.2));
    scorch(scene, x, y);
    for (let i = -1; i <= 1; i++) {
        const flame = scene.add.image(x, y, "combat-fx", FIRE)
            .setDepth(51).setScale(0.35).setFlipX(i < 0);
        fade(flame, 420, {
            x: x + i * 46, y: y - (i ? 35 : 76), scale: i ? 1.5 : 1.9, ease: "Cubic.easeOut"
        });
    }
    puff(scene, x, y - 12, 2.38, 1500, 18, 108);
    const g = scene.add.graphics({ x, y }).setDepth(54);
    const embers = Array.from({ length: 28 }, (_, i) => {
        const angle = i * 2.4 + Math.random() * 0.4;
        const distance = Phaser.Math.Between(48, 150);
        return { dx: Math.cos(angle) * distance, dy: Math.sin(angle) * distance * 0.65,
            height: Phaser.Math.Between(18, 95) };
    });
    scene.tweens.addCounter({
        from: 0, to: 1, duration: 760,
        onUpdate: tween => {
            const t = tween.getValue();
            const travel = 1 - (1 - t) ** 3;
            g.clear();
            if (t < 0.5) {
                const diameter = 35 + 240 * (1 - (1 - 2 * t) ** 3);
                g.lineStyle(5, 0xffac45, 0.75 * (1 - 2 * t)).strokeEllipse(0, 0, diameter, diameter * 0.68);
                g.lineStyle(2, 0xfff8bd, 1 - 2 * t).strokeEllipse(0, 0, diameter + 6, diameter * 0.68 + 6);
            }
            for (const { dx, dy, height } of embers) {
                const px = dx * travel, py = dy * travel - 4 * height * t * (1 - t);
                const trail = 0.16 * (1 - t);
                g.lineStyle(2, 0xff912c, 1 - t).lineBetween(px, py,
                    px - dx * trail, py - (dy - height * (1 - t * 2)) * trail);
                g.fillStyle(0xfff5ae, 1 - t).fillRect(px - 1, py - 1, 3, 3);
            }
        },
        onComplete: () => g.destroy()
    });
}

export function drawTracers(graphics, bullets) {
    graphics.clear();
    for (const bullet of bullets) {
        const { x, y } = bullet.body.center;
        const heavy = bullet.texture.key === "bullet";
        const piercing = bullet.m_pierce > 0;
        const core = piercing ? 0xe0ffff : 0xfff8bc;
        const glowColor = piercing ? 0x51daff : 0xff9b33;
        const dx = Math.sin(bullet.rotation);
        const dy = -Math.cos(bullet.rotation);
        const length = Math.min(heavy ? 36 : 48, Phaser.Math.Distance.BetweenPoints(bullet.body.center, bullet.start));
        for (let i = 3; i >= 1; i--) {
            const tail = length * i / 3;
            graphics.lineStyle(i * (heavy ? 3 : 1.5), i === 1 ? core : glowColor, 0.95 / (i * i));
            graphics.lineBetween(x, y, x - dx * tail, y - dy * tail);
        }
    }
}
