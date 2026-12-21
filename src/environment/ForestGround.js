import { CLEARING, TRAILS, inClearing, onTrail } from "../stages/ForestLayout.js";
import { FOREST_OBSTACLES } from "../stages/ForestObstacles.js";

// 중심선의 법선 방향으로 갓길과 두 줄의 바퀴 자국을 낸다.
function parallel(points, offset) {
    return points.map(([x, y], i) => {
        const a = points[i - 1] ?? points[i], b = points[i + 1] ?? points[i];
        const dx = b[0] - a[0], dy = b[1] - a[1];
        const scale = offset / Math.hypot(dx, dy);
        return [x - dy * scale, y + dx * scale];
    });
}

function stroke(ctx, points, width, paint, alpha) {
    ctx.beginPath();
    for (const [x, y] of points) ctx.lineTo(x, y);
    ctx.lineWidth = width;
    ctx.strokeStyle = paint;
    ctx.globalAlpha = alpha;
    ctx.stroke();
    ctx.globalAlpha = 1;
}

function paintTrails(ctx, pattern, rng) {
    const dirt = pattern("dirt"), gravel = pattern("clearing");
    const { x, y, rx, ry } = CLEARING;
    const edge = [];
    for (let i = 0; i < 256; i++) {
        const t = i * Math.PI / 128;
        const r = Math.sin(t * 9) * 11 + Math.sin(t * 16) * 8 + rng.between(-10, 10);
        edge.push([x + (rx + r) * Math.cos(t), y + (ry + r) * Math.sin(t)]);
    }
    ctx.lineCap = ctx.lineJoin = "round";
    stroke(ctx, edge, 48, gravel, 0.42);
    ctx.closePath();
    ctx.fillStyle = gravel;
    ctx.fill();

    // 교차로에 갓길이 남지 않게 길을 한 겹씩 합성한다.
    for (const { radius, points } of TRAILS) {
        stroke(ctx, points, radius * 2 + 40, gravel, 0.5);
        stroke(ctx, points, radius * 2 + 14, gravel, 0.86);
    }
    for (const { radius, points } of TRAILS) {
        stroke(ctx, points, radius * 2, dirt, 0.58);
        stroke(ctx, points, radius * 2 - 21, dirt, 0.92);
    }
    for (const { points } of TRAILS) {
        for (const sign of [-1, 1]) {
            const rut = parallel(points, sign * 25);
            stroke(ctx, rut, 23, "#e3b578", 0.14);
            stroke(ctx, rut, 13, "#513027", 0.18);
            ctx.setLineDash([36, 15, 89, 35, 26, 44, 121, 12]);
            stroke(ctx, parallel(rut, sign * 6), 3, "#f5d594", 0.22);
            stroke(ctx, parallel(rut, sign * -4), 5, "#47382c", 0.23);
            ctx.setLineDash([3, 5]);
            stroke(ctx, rut, 11, "#3b2921", 0.2);
            ctx.setLineDash([]);
            // 바퀴 자국 위로 덮인 흙. 갈림길로 들어가는 양 끝에서 더 많이 흩뿌린다.
            ctx.fillStyle = dirt;
            for (let i = 0; i < rut.length; i++) {
                const [x, y] = rut[i];
                ctx.globalAlpha = i < 6 || i >= rut.length - 6 ? 0.76 : rng.realInRange(0.18, 0.69);
                for (let k = 0; k < 8; k++) {
                    ctx.fillRect(x + rng.between(-14, 9), y + rng.between(-12, 8), rng.between(3, 12), rng.between(2, 8));
                }
            }
            ctx.globalAlpha = 1;
        }
    }
}

function paintYards(ctx, pattern, rng) {
    ctx.fillStyle = pattern("clearing");
    for (const { x, y, width, kind } of FOREST_OBSTACLES) {
        if (kind !== "house") continue;
        for (let i = 0; i < 40; i++) {
            const dx = rng.between(-width / 2, width / 2);
            const dy = rng.between(-48, 68);
            ctx.globalAlpha = rng.realInRange(0.28, 0.6);
            ctx.beginPath();
            ctx.ellipse(x + dx, y + dy, rng.between(28, 52), rng.between(20, 38), 0, 0, 2 * Math.PI);
            ctx.fill();
        }
    }
    ctx.globalAlpha = 1;
}

function plantGroundCover(ctx, atlas, rng, width, height) {
    // 시트는 한 줄에 4칸씩 풀, 관목, 양치류, 잔돌과 낙엽, 물웅덩이 순이다.
    const plant = (index, x, y, size) => {
        const w = 8 * size, h = 6 * size;
        const left = Math.round((x - w / 2) / 2) * 2, top = Math.round((y - h * 0.8) / 2) * 2;
        ctx.fillStyle = "#16242444";
        ctx.beginPath();
        ctx.ellipse(x - 4, y - 2, w * 0.33, h * 0.13, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.drawImage(atlas, index % 4 * 48, Math.floor(index / 4) * 36, 48, 36, left, top, w, h);
    };
    const verge = [0, 0, 1, 2, 2, 3, 8, 10, 12, 13, 13, 15];
    for (const { radius, points } of TRAILS) {
        for (const side of [-1, 1]) {
            for (const [x, y] of parallel(points, side * (radius - 18))) {
                if (rng.frac() < 0.016 && !inClearing(x, y)) {
                    ctx.globalAlpha = 0.76;
                    plant(rng.between(16, 19), x, y, rng.between(4, 8));
                    ctx.globalAlpha = 1;
                }
            }
            for (const [x, y] of parallel(points, side * (radius + 12))) {
                if (rng.frac() < 0.48 || onTrail(x, y, -8)) continue;
                plant(rng.pick(verge), x + rng.between(-16, 16), y + rng.between(-15, 15), rng.between(2, 5));
            }
        }
    }
    for (let i = 0; i < width * height / 3200; i++) {
        const x = rng.between(0, width), y = rng.between(0, height);
        if (onTrail(x, y, 24)) continue;
        if (inClearing(x, y, -30)) {
            if (rng.frac() < 0.36) plant(rng.pick(verge), x, y, rng.between(2, 4));
            continue;
        }
        plant(rng.between(0, 15), x, y, rng.between(4, 8));
        if (rng.frac() < 0.5) plant(rng.pick(verge), x + 24, y + 12, rng.between(3, 6));
    }
}

// 지면 전체를 2px 단위로 한 번만 그려 재시작 때 재사용한다.
export function drawForestGround(scene, width, height, trees) {
    const key = `forest-ground-${width}x${height}`;
    if (!scene.textures.exists(key)) {
        const texture = scene.textures.createCanvas(key, width / 2, height / 2);
        const ctx = texture.getContext();
        const rng = new Phaser.Math.RandomDataGenerator(["forest-ground"]);
        const pattern = name => {
            const paint = ctx.createPattern(scene.textures.get("forest-" + name).getSourceImage(), "repeat");
            paint.setTransform({ a: 2, d: 2 });
            return paint;
        };
        ctx.imageSmoothingEnabled = false;
        ctx.scale(0.5, 0.5);
        ctx.fillStyle = pattern("floor");
        ctx.fillRect(0, 0, width, height);
        paintTrails(ctx, pattern, rng);
        plantGroundCover(ctx, scene.textures.get("forest-undergrowth").getSourceImage(), rng, width, height);
        paintYards(ctx, pattern, rng);
        // 잎이 무성한 곳은 지면의 채도를 낮추고 나무 밑동을 지면에 붙인다.
        for (const { x, y } of trees) {
            const shade = ctx.createRadialGradient(x, y, 3, x, y, 124);
            shade.addColorStop(0, "#081622ba");
            shade.addColorStop(0.26, "#0a243783");
            shade.addColorStop(1, "#08233900");
            ctx.fillStyle = shade;
            ctx.fillRect(x - 124, y - 124, 248, 248);
        }
        texture.refresh();
    }
    scene.add.image(0, 0, key).setOrigin(0).setScale(2).setDepth(-2);
}
