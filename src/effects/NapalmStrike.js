import {
    NapalmRun, STRIP_WIDTH as W, STRIP_HEIGHT as H, COLUMN_WIDTH, STEP_MS, FIRST_HIT_MS, BURN_MS
} from "../items/Napalm.js";

const SHAKE_STRENGTH = 0.0045;

function fadeShake(camera, progress) {
    camera.shakeEffect.intensity.set(SHAKE_STRENGTH * (1 - progress));
}

export function drawStrip(g, { x, y }, preview) {
    const left = x - W / 2, top = y - H / 2;
    const ink = preview ? 0xffcb76 : 0xff7032;
    g.fillStyle(0xff5d1d, preview ? 0.17 : 0.07).fillRect(left, top, W, H);
    g.lineStyle(4, 0x2b1309, 0.65).strokeRect(left, top, W, H);
    g.lineStyle(2, ink).strokeRect(left, top, W, H);
    for (const side of [-1, 1]) {
        const edge = y + side * H / 2;
        for (let i = 0; i <= 32; i++) {
            const u = left + i * W / 32;
            g.lineStyle(i % 4 ? 1 : 3, ink, 0.9).lineBetween(u, edge, u, edge - side * (i % 4 ? 6 : 15));
        }
    }
    for (let i = -3; i <= 3; i++) {
        const u = x + i * COLUMN_WIDTH;
        g.lineStyle(3, ink, 0.9).lineBetween(u - 7, y - 10, u + 4, y).lineBetween(u + 4, y, u - 7, y + 10);
    }
}

// 날개와 꼬리날개가 구별되는 지면 투영만 그린다.
function shadowTexture(scene) {
    const key = "jet-shadow";
    if (scene.textures.exists(key)) return key;
    const texture = scene.textures.createCanvas(key, 320, 224);
    const ctx = texture.getContext();
    const half = [[148,0],[126,6],[71,11],[40,21],[24,22],[-43,98],[-67,98],[-55,33],
        [-87,23],[-119,53],[-137,52],[-125,18],[-138,16],[-138,3],[-119,0]];
    ctx.translate(160, 112);
    ctx.moveTo(...half[0]);
    for (const [x, y] of half) ctx.lineTo(x, y);
    for (const [x, y] of half.reverse()) ctx.lineTo(x, -y);
    ctx.closePath();
    ctx.filter = "blur(3px)";
    ctx.fillStyle = "#060813";
    ctx.fill();
    texture.refresh();
    return key;
}

// 여러 폭격이 겹쳐도 같은 16프레임 불꽃 텍스처를 공유한다.
function flameTexture(scene) {
    const key = "napalm-flames";
    if (scene.textures.exists(key)) return key;
    const size = 32;
    const texture = scene.textures.createCanvas(key, size * 16, size);
    const ctx = texture.getContext();
    const palette = ["#ff361248", "#ff4b0cb5", "#ff771af2", "#ffbf33", "#fff6af"];
    for (let frame = 0; frame < 16; frame++) {
        const t = frame * Math.PI / 8;
        for (let y = 0; y < 29; y++) {
            const z = y / 28;
            const wind = z * (4 + 4 * Math.sin(9 * z - t));
            for (let x = 0; x < size; x++) {
                const u = x - 15 - wind;
                const ripple = Math.sin(u * 0.78 + 8 * z - t) + Math.sin(u * 0.46 - 13 * z + 2 * t);
                const heat = 1.17 - Math.abs(u) / 13 - z * 1.33 + ripple * (0.11 + z * 0.16)
                    + 0.13 * Math.cos(20 * z - 2 * t);
                if (heat <= 0) continue;
                ctx.fillStyle = palette[Math.min(4, Math.floor(heat * 5))];
                ctx.fillRect(frame * size + x, 29 - y, 1, 1);
            }
        }
        ctx.fillStyle = "#ffe774";
        ctx.fillRect(frame * size + 17 + Math.round(Math.sin(t) * 7), 17 - frame, 1, 2);
        texture.add(frame, 0, frame * size, 0, size, size);
    }
    texture.refresh();
    return key;
}

export class NapalmStrike {
    constructor(scene, center) {
        this.scene = scene;
        this.run = new NapalmRun(center);
        this.shadow = scene.add.image(center.x, center.y, shadowTexture(scene)).setDepth(5).setAlpha(0.62);
        this.drops = scene.add.graphics().setDepth(34);
        this.zone = scene.add.graphics().setDepth(27);
        drawStrip(this.zone, center, false);
        this.flame = flameTexture(scene);
        this.shadow.setX(this.shadowX);
    }

    get shadowX() {
        // 각 지점에서 그림자가 지나가고 0.35초 뒤에 불이 붙는다.
        return this.run.columns[0].x + (this.run.elapsed - FIRST_HIT_MS + 350) * COLUMN_WIDTH / STEP_MS;
    }

    ignite(column) {
        const { scene } = this;
        const { x, y } = column;
        const camera = scene.cameras.main;
        const view = camera.worldView;
        if (x + COLUMN_WIDTH / 2 > view.left && x - COLUMN_WIDTH / 2 < view.right &&
            y + H / 2 > view.top && y - H / 2 < view.bottom) {
            camera.shake(140, SHAKE_STRENGTH, true, fadeShake);
        }
        scene.nightLighting.illuminateBlast(x, y, 0.83, BURN_MS - 750, 0.23);
        const i = this.run.columns.indexOf(column);
        if (i % 2 === 0) scene.artillery.sound("impact-2", column, 0.29, 0.84 + i * 0.04);
        const ground = scene.add.graphics();
        ground.fillStyle(0x38150e, 0.42).fillRect(-COLUMN_WIDTH / 2, -H / 2, COLUMN_WIDTH, H);
        column.base = scene.add.container(x, y, [ground]).setDepth(4);
        column.flames = [];
        for (let row = 0; row < 6; row++) {
            for (let j = 0; j < 3; j++) {
                const u = ((j + 0.5) / 3 - 0.5) * COLUMN_WIDTH + Phaser.Math.Between(-10, 10);
                const v = ((row + 0.67) / 6 - 0.5) * H + Phaser.Math.Between(-9, 9);
                ground.fillStyle(0xff540e, 0.23).fillEllipse(u, v - 5, 54, 35);
                const flame = scene.add.image(u, v, this.flame, 0).setOrigin(0.5, 0.9)
                    .setScale(Phaser.Math.FloatBetween(0.98, 1.68), Phaser.Math.FloatBetween(0.85, 2.1))
                    .setFlipX(j % 2 === 0);
                column.flames.push(flame);
                column.base.add(flame);
            }
        }
        for (const side of [-1, 1]) {
            const v = y + side * H / 4 + Phaser.Math.Between(-18, 18);
            const flash = scene.add.image(x, v, "combat-fx", 0).setDepth(22).setScale(0.65).setFlipX(side > 0);
            const smoke = scene.add.image(x, v, "combat-fx", 1).setDepth(17).setAlpha(0.68);
            scene.tweens.add({ targets: flash, scale: Phaser.Math.FloatBetween(1.7, 2.5), y: v - 32, alpha: 0, duration: 510,
                onComplete: () => flash.destroy() });
            scene.tweens.add({ targets: smoke, scale: 2.3, x: x + 60, y: v - 108, alpha: 0, duration: 1650,
                onComplete: () => smoke.destroy() });
        }
    }

    update(delta) {
        const { run } = this;
        if (run.advance(delta, this.scene.m_enemies.getChildren(), column => this.ignite(column))) return true;
        const g = this.drops.clear();
        this.shadow.setX(this.shadowX);
        this.zone.setAlpha(Math.max(0, Math.min(1, (FIRST_HIT_MS - run.elapsed) / 240)));
        for (const column of run.columns) {
            const age = run.elapsed - column.start;
            if (age < 0) {
                if (age < -350) continue;
                const t = 1 + age / 350;
                const x = column.x - 105 * (1 - t), y = column.y - 370 * (1 - t * t);
                g.lineStyle(4, 0xff7c26, 0.6).lineBetween(x, y, x - 19, y - 100 * t);
                g.lineStyle(2, 0xffeb9c).lineBetween(x, y, x - 12, y - 64 * t);
                g.fillStyle(0x27202a).fillEllipse(x, y, 9, 17);
                g.fillStyle(0xffb648).fillRect(x - 3, y + 4, 6, 4);
                continue;
            }
            column.base.setAlpha(Math.max(0, Math.min(1, (BURN_MS - age) / 480)));
            const frame = Math.floor(age / 46);
            if (frame === column.frame) continue;
            column.frame = frame;
            column.flames.forEach((flame, i) => flame.setFrame((frame + i * 7) % 16));
        }
        return false;
    }

    destroy() {
        this.shadow.destroy();
        this.drops.destroy();
        this.zone.destroy();
        for (const column of this.run.columns) column.base?.destroy();
    }
}
