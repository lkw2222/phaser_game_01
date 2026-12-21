import { CLEARING, TRAILS } from "../stages/ForestLayout.js";
import { forestWind } from "./ForestWind.js";

function surface(width, height) {
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    return canvas.getContext("2d");
}

// 양 끝을 잇는 난수 격자를 보간한다. 여러 크기의 굴곡을 합쳐 긴 안개 띠를 만든다.
function noise(rng, size) {
    const samples = Float32Array.from({ length: size * size }, () => rng.frac());
    const wrap = n => n & (size - 1);
    const smooth = t => t * t * (3 - 2 * t);
    return (x, y) => {
        const u = x * size, v = y * size;
        const i = Math.floor(u), j = Math.floor(v);
        const dx = smooth(u - i), dy = smooth(v - j);
        const a = wrap(j) * size, b = wrap(j + 1) * size;
        const l = wrap(i), r = wrap(i + 1);
        return (samples[a + l] * (1 - dx) + samples[a + r] * dx) * (1 - dy)
            + (samples[b + l] * (1 - dx) + samples[b + r] * dx) * dy;
    };
}

function mistTile() {
    const rng = new Phaser.Math.RandomDataGenerator(["relay-mist"]);
    const [bend, bank, curl, strand, fine] = [4, 8, 16, 32, 64].map(n => noise(rng, n));
    const w = 384, h = 192;
    const ctx = surface(w, h);
    const pixels = ctx.createImageData(w, h);
    for (let j = 0; j < h; j++) {
        for (let i = 0; i < w; i++) {
            const x = i / w, y = j / h;
            const v = y + bend(x, y) * 0.16 + curl(x, y) * 0.028;
            const density = 0.52 * bank(x, v) + 0.28 * curl(x, v) +
                0.14 * strand(x, v) + 0.06 * fine(x, v);
            pixels.data[(j * w + i) * 4 + 3] = (density - 0.34) * 560;
        }
    }
    ctx.putImageData(pixels, 0, 0);
    return ctx.canvas;
}

// 흙길과 공터는 옅게, 나무 사이에는 짙게. 수관과 철골의 실루엣은 안개 앞으로 남긴다.
function terrainMask(width, height, scenery) {
    const ctx = surface(width / 4, height / 4);
    ctx.scale(0.25, 0.25);
    ctx.fillRect(0, 0, width, height);
    ctx.globalCompositeOperation = "destination-out";
    ctx.lineCap = ctx.lineJoin = "round";
    for (const { radius, points } of TRAILS) {
        ctx.beginPath();
        for (const [x, y] of points) ctx.lineTo(x, y);
        ctx.globalAlpha = 0.13;
        for (let i = 0; i < 7; i++) {
            ctx.lineWidth = radius * (0.6 + i * 0.45);
            ctx.stroke();
        }
    }
    const { x, y, rx, ry } = CLEARING;
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(rx, ry);
    const gap = ctx.createRadialGradient(0, 0, 0.25, 0, 0, 1.15);
    gap.addColorStop(0, "#000a");
    gap.addColorStop(1, "#0000");
    ctx.globalAlpha = 1;
    ctx.fillStyle = gap;
    ctx.fillRect(-1.2, -1.2, 2.4, 2.4);
    ctx.restore();
    ctx.globalAlpha = 0.74;
    for (const image of scenery) {
        const { x, y, displayWidth: w, displayHeight: h } = image;
        ctx.drawImage(image.texture.getSourceImage(), x - w / 2, y - h, w, h);
    }
    return ctx.canvas;
}

export function createForestMist(scene, width, height, scenery) {
    const terrain = terrainMask(width, height, scenery);
    const camera = scene.cameras.main;
    const ctx = surface(camera.width / 4, camera.height / 4);
    const { width: w, height: h } = ctx.canvas;
    const pattern = ctx.createPattern(mistTile(), "repeat");

    // 화면에 보이는 부분만 저해상도로 합성한다. 이동량은 누적하지 않고 웨이브 시각에서 구한다.
    return (dest, left, top, viewWidth, viewHeight, light) => {
        const { t, drift: wind, gust } = forestWind(light.ms);
        ctx.clearRect(0, 0, w, h);
        ctx.save();
        ctx.scale(w / viewWidth, h / viewHeight);
        ctx.translate(-left, -top);
        ctx.fillStyle = pattern;
        function drift(scaleX, scaleY, dx, dy, alpha) {
            ctx.save();
            ctx.translate(dx, dy);
            ctx.scale(scaleX, scaleY);
            ctx.globalAlpha = alpha;
            ctx.fillRect((left - dx) / scaleX, (top - dy) / scaleY, viewWidth / scaleX, viewHeight / scaleY);
            ctx.restore();
        }
        drift(5, 3.4, t * 6 + wind * 12, t * 1.2, 0.84);
        drift(3.4, 1.6, t * 10 + wind * 27, 137 - t * 0.7, 0.56);
        drift(2.7, 0.69, t * 18 + wind * 46, 44 + Math.sin(t * 0.32) * 17, 0.11 + gust * 0.23);
        ctx.globalCompositeOperation = "destination-in";
        ctx.drawImage(terrain, 0, 0, width, height);
        ctx.restore();
        ctx.save();
        ctx.globalCompositeOperation = "source-in";
        ctx.fillStyle = light.fog;
        ctx.fillRect(0, 0, w, h);
        ctx.restore();

        dest.save();
        dest.globalAlpha = 0.43 * light.mist;
        dest.drawImage(ctx.canvas, 0, 0, viewWidth, viewHeight);
        dest.restore();
    };
}

// 오른쪽 위 수관 틈에서 비치는 햇살. 투영 그림자와 같은 기울기로 지면까지 이어진다.
function sunbeamTexture(scene) {
    const key = "forest-sunbeam";
    if (scene.textures.exists(key)) return key;
    const texture = scene.textures.createCanvas(key, 244, 128);
    const ctx = texture.getContext();
    ctx.save();
    ctx.transform(1, 0, -1.65, 1, 209, 0);
    for (const [offset, width, strength] of [[0, 36, 0.16], [-16, 9, 0.22],
        [-5, 3, 0.21], [7, 10, 0.26], [22, 4, 0.19]]) {
        const beam = ctx.createLinearGradient(offset - width, 0, offset + width, 0);
        beam.addColorStop(0, "#ffe59a00");
        beam.addColorStop(0.5, "#ffe8a6");
        beam.addColorStop(1, "#fff0b300");
        ctx.globalAlpha = strength;
        ctx.fillStyle = beam;
        ctx.fillRect(offset - width, 0, 2 * width, 120);
    }
    ctx.restore();
    const fade = ctx.createLinearGradient(0, 0, 0, 116);
    fade.addColorStop(0, "#0000");
    fade.addColorStop(0.42, "#000b");
    fade.addColorStop(0.72, "#000");
    fade.addColorStop(1, "#0000");
    ctx.globalCompositeOperation = "destination-in";
    ctx.fillStyle = fade;
    ctx.fillRect(0, 0, 244, 128);
    ctx.globalCompositeOperation = "source-over";
    ctx.translate(49, 98);
    ctx.scale(1, 0.38);
    const pool = ctx.createRadialGradient(0, 0, 0, 0, 0, 48);
    pool.addColorStop(0, "#ffdd7d78");
    pool.addColorStop(1, "#ffcd5a00");
    ctx.fillStyle = pool;
    ctx.fillRect(-48, -48, 96, 96);
    texture.refresh();
    return key;
}

export function createForestSunlight(scene, trees) {
    const rng = new Phaser.Math.RandomDataGenerator(["relay-sun"]);
    const key = sunbeamTexture(scene);
    const rays = [];
    function addRay(x, y, scale, high) {
        const beam = scene.add.image(x, y, key).setOrigin(0.5, 0.77).setDepth(high ? 16 : 4)
            .setScale(scale).setBlendMode(Phaser.BlendModes.ADD).setVisible(false);
        rays.push({ beam, high, phase: rng.frac() * Math.PI * 2 });
    }
    for (const tree of trees) {
        if (rng.frac() > 0.42) continue;
        const x = tree.x + tree.width * 0.35, y = tree.y + rng.between(10, 84);
        const high = rays.length % 4 === 0;
        addRay(x, y, rng.realInRange(1.2, 2.35) * (high ? 1.4 : 1), high);
    }
    // 공터에는 나무가 없어 동쪽 능선에서 넘어오는 긴 빛줄기를 따로 배치한다.
    addRay(CLEARING.x + 122, CLEARING.y + 236, 4.6, true);
    addRay(CLEARING.x + 330, CLEARING.y + 274, 3.1, true);
    return ({ sun }, { t, gust }) => {
        const view = scene.cameras.main.worldView;
        const dawn = 4 * sun * (1 - sun);
        for (const { beam, high, phase } of rays) {
            const visible = sun > 0 && beam.x > view.left - beam.displayWidth / 2 &&
                beam.x < view.right + beam.displayWidth / 2 && beam.y > view.top - beam.displayHeight * 0.25 &&
                beam.y < view.bottom + beam.displayHeight * 0.8;
            beam.setVisible(visible);
            if (!visible) continue;
            const shimmer = Math.sin(t * 0.63 + phase);
            beam.setRotation(shimmer * (0.012 + 0.02 * gust));
            const strength = high ? 0.22 + dawn * 0.66 : 0.59 + dawn * 0.41;
            beam.setAlpha(Math.sqrt(sun) * (strength + 0.1 * shimmer));
        }
    };
}
