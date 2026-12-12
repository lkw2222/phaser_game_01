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

export function drawTracers(graphics, bullets) {
    graphics.clear();
    for (const bullet of bullets) {
        const { x, y } = bullet.body.center;
        const heavy = bullet.texture.key === "bullet";
        const dx = Math.sin(bullet.rotation);
        const dy = -Math.cos(bullet.rotation);
        const length = Math.min(heavy ? 36 : 48, Phaser.Math.Distance.BetweenPoints(bullet.body.center, bullet.start));
        for (let i = 3; i >= 1; i--) {
            const tail = length * i / 3;
            graphics.lineStyle(i * (heavy ? 3 : 1.5), i === 1 ? 0xfff8bc : 0xff9b33, 0.95 / (i * i));
            graphics.lineBetween(x, y, x - dx * tail, y - dy * tail);
        }
    }
}
