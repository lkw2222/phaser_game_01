// 같은 건물은 하나의 투영 텍스처를 공유한다. 원본의 지붕과 전봇대 실루엣을 유지한다.
function castShadows(scene, scenery) {
    const surfaces = new Map();
    for (const image of scenery) {
        const key = image.texture.key;
        if (!surfaces.has(key)) {
            const w = image.displayWidth;
            const h = image.displayHeight;
            const texture = scene.textures.createCanvas(`shadow-${key}`, w + h, h);
            surfaces.set(key, { texture, w, h, source: image.texture.getSourceImage() });
        }
        const { texture, h } = surfaces.get(key);
        scene.add.image(image.x - image.displayOriginX * image.scaleX - h, image.y - 3, texture)
            .setOrigin(0).setDepth(0.5);
    }
    scene.events.once("shutdown", () => {
        for (const { texture } of surfaces.values()) scene.textures.remove(texture.key);
    });

    let previous = -1;
    return sun => {
        const step = Math.round(sun * 180);
        if (step === previous) return;
        previous = step;
        const length = 0.13 + sun * 0.85;
        for (const { texture, w, h, source } of surfaces.values()) {
            const ctx = texture.getContext();
            ctx.clearRect(0, 0, w + h, h);
            ctx.save();
            ctx.translate(h, 0);
            ctx.transform(1, 0, length, -length / 1.65, 0, 0);
            ctx.drawImage(source, 0, -h, w, h);
            ctx.restore();
            ctx.save();
            ctx.globalCompositeOperation = "source-in";
            ctx.fillStyle = "#171c38";
            ctx.globalAlpha = 0.32 + sun * 0.13;
            ctx.fillRect(0, 0, w + h, h);
            ctx.restore();
            texture.refresh();
        }
    };
}

// 안개 조각을 한 번만 그린 뒤 논 위에서 천천히 이동시킨다.
function fieldMist(scene, width, height, onRoad) {
    const rng = new Phaser.Math.RandomDataGenerator(["village-fog"]);
    const key = "field-mist";
    if (!scene.textures.exists(key)) {
        const texture = scene.textures.createCanvas(key, 256, 64);
        const ctx = texture.getContext();
        for (let i = 0; i < 76; i++) {
            const x = rng.between(46, 210);
            const y = 32 + Math.sin(x / 27) * 6 + rng.between(-7, 7);
            const radius = rng.between(12, 45);
            ctx.save();
            ctx.translate(x, y);
            ctx.scale(1, rng.realInRange(0.18, 0.42));
            const fog = ctx.createRadialGradient(0, 0, 0, 0, 0, radius);
            fog.addColorStop(0, "#e2f4ff42");
            fog.addColorStop(1, "#c2deff00");
            ctx.fillStyle = fog;
            ctx.fillRect(-radius, -radius, radius * 2, radius * 2);
            ctx.restore();
        }
        texture.refresh();
    }
    const wisps = [];
    rng.sow(["mist-placement"]);
    for (let y = 0; y < height; y += 100) {
        for (let x = 0; x < width; x += 255) {
            const cx = x + rng.between(0, 255);
            const cy = y + rng.between(0, 100);
            if (onRoad(cx, cy) || onRoad(cx, cy + 45) || onRoad(cx, cy - 45)) continue;
            const image = scene.add.image(cx, cy, key).setDepth(3.5)
                .setScale(rng.realInRange(0.8, 1.8), rng.realInRange(1.1, 2.25))
                .setAngle(rng.between(-9, 9)).setFlip(rng.frac() < 0.5, rng.frac() < 0.5).setVisible(false);
            wisps.push({ image, cx, cy, phase: rng.frac() * Math.PI * 2 });
        }
    }
    return ({ mist, ms }) => {
        const view = scene.cameras.main.worldView;
        for (const { image, cx, cy, phase } of wisps) {
            const visible = mist > 0 && cx > view.left - 320 && cx < view.right + 320
                && cy > view.top - 80 && cy < view.bottom + 80;
            image.setVisible(visible);
            if (!visible) continue;
            const t = ms / 9500 + phase;
            image.setPosition(cx + 44 * Math.sin(t), cy + 7 * Math.cos(t * 1.3));
            image.setAlpha(mist * (0.32 + 0.16 * Math.sin(t * 1.5)));
        }
    };
}

export function createAtmosphere(scene, scenery, width, height, onRoad) {
    const shadows = castShadows(scene, scenery);
    const fog = onRoad && fieldMist(scene, width, height, onRoad);
    const update = () => {
        shadows(scene.dayNight.sun);
        fog?.(scene.dayNight);
    };
    scene.events.on("postupdate", update);
    scene.events.once("shutdown", () => scene.events.off("postupdate", update));
}
