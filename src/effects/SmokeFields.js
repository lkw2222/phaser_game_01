import { SMOKE_MS, SMOKE_RADIUS as R, SMOKES } from "../items/Smoke.js";

// 덩어리마다 밝은 윗부분과 어두운 밑면을 그려 한 종류당 한 장의 픽셀 텍스처를 공유한다.
function puffTexture(scene, type) {
    const key = "cloud-" + type;
    if (scene.textures.exists(key)) return key;
    const texture = scene.textures.createCanvas(key, 64, 64);
    const ctx = texture.getContext();
    const color = type === "fire" ? "#fffefa" : SMOKES[type].color;
    const shade = type === "fire" ? "#84818b" : "#162438";
    const mist = ctx.createRadialGradient(32, 32, 5, 32, 32, 32);
    mist.addColorStop(0, color + "c0");
    mist.addColorStop(1, color + "00");
    ctx.fillStyle = mist;
    ctx.fillRect(0, 0, 64, 64);
    for (let i = 0; i < 24; i++) {
        const t = i * 2.4, d = 20 * Math.sqrt(1 - i / 24);
        const x = Math.round(32 + Math.cos(t) * d);
        const y = Math.round(32 + Math.sin(t) * d * 0.78);
        const radius = 5 + i % 7;
        const grad = ctx.createLinearGradient(x, y - radius, x, y + radius);
        grad.addColorStop(0, color + "de");
        grad.addColorStop(0.35, color + "87");
        grad.addColorStop(1, shade + "71");
        ctx.fillStyle = grad;
        for (let h = -radius; h <= radius; h++) {
            const w = Math.round(Math.sqrt(radius ** 2 - h ** 2));
            ctx.fillRect(x - w, y + h, 2 * w, 1);
        }
    }
    texture.refresh();
    return key;
}

// 처음에는 중심에서 흩어지고, 착지한 자리에서 작은 흰 불꽃이 반복해서 튄다.
function drawSparks(g, age, fade) {
    g.clear().setAlpha(fade);
    for (let i = 0; i < 60; i++) {
        const a = i * 2.4;
        const r = 18 + 164 * Math.sqrt((i + 0.5) / 60);
        const x = Math.cos(a) * r, y = Math.sin(a) * r;
        const flight = 470 + (i * 73) % 485;
        const burst = age < flight;
        const t = burst ? age / flight : ((age - flight) / (380 + i % 8 * 78)) % 1;
        const height = burst ? 32 + i % 9 * 9 : 8 + i % 6 * 5;
        const dx = burst ? x : Math.cos(i * 7) * 17;
        const dy = burst ? y : Math.sin(i * 7) * 9;
        const px = (burst ? 0 : x) + dx * t;
        const py = (burst ? 0 : y) + dy * t - 4 * height * t * (1 - t);
        const tail = Math.min(t, burst ? 0.09 : 0.14);
        const intensity = burst ? 1 : 1 - t;
        g.fillStyle(0xffedaf, 0.16 * intensity).fillCircle(px, py, burst ? 10 : 6);
        g.lineStyle(burst ? 2 : 1, 0xfffce1, intensity)
            .lineBetween(px, py, px - dx * tail, py - tail * (dy - 4 * height * (1 - 2 * t + tail)));
        g.fillStyle(0xffffff, intensity).fillRect(px - 1, py - 1, 3, 3);
        if (i % 3 === 0) g.fillRect(px - 4, py, 9, 1).fillRect(px, py - 4, 1, 9);
    }
}

function drawCloud(field) {
    const { type, x, y, remaining, puffs, ground, color } = field;
    const age = SMOKE_MS - remaining;
    const spread = 1 - Math.pow(1 - Math.min(age / 520, 1), 3);
    const fade = Math.min(1, remaining / 950);
    ground.clear().setAlpha(fade);
    ground.fillStyle(color, 0.1).fillCircle(0, 0, R * spread);
    // 실선이 줄어들며 남은 시간을 보여준다.
    ground.lineStyle(2, color, 0.26).strokeCircle(0, 0, R);
    ground.lineStyle(2, color, 0.8).beginPath()
        .arc(0, 0, R, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * remaining / SMOKE_MS)
        .strokePath();
    if (field.sparks) drawSparks(field.sparks, age, fade);
    puffs.forEach((puff, i) => {
        const t = i * 2.4 + age * 0.00014;
        const phase = (i * 0.537 + age / 2600) % 1;
        const d = (30 + Math.sqrt(i / puffs.length) * 131 + phase * 14) * spread;
        const dx = Math.cos(t) * d, dy = Math.sin(t) * d;
        const opacity = (0.24 + 0.2 * Math.sin(phase * Math.PI)) * fade;
        puff.setPosition(x + dx, y + dy - phase * 24)
            .setScale((0.72 + spread) * (0.95 + phase * 0.48))
            .setAlpha(opacity * spread * Math.min(1, phase * 7, (1 - phase) * 7));
        if (type === "veil") ground.fillStyle(color, Math.sin(phase * Math.PI)).fillRect(dx, dy - phase * 30, 3, 3);
    });
}

export default class SmokeFields {
    constructor(scene) {
        this.scene = scene;
        this.fields = [];
        this.marks = scene.add.graphics().setDepth(18);
        this.elapsed = 0;
        this.hasMarks = false;
    }

    deploy(type, { x, y }) {
        const scene = this.scene;
        const texture = puffTexture(scene, type);
        const color = parseInt(SMOKES[type].color.slice(1), 16);
        const ground = scene.add.graphics().setPosition(x, y).setDepth(3.5);
        const puffs = Array.from({ length: 32 }, (_, i) => scene.add.image(x, y, texture)
            .setFlipX(i % 2 === 0).setDepth(i % 3 === 0 ? 4 : 16));
        const field = { type, x, y, remaining: SMOKE_MS, color, ground, puffs };
        if (type === "fire") {
            field.sparks = scene.add.graphics().setPosition(x, y).setDepth(28);
        }
        this.fields.push(field);
        drawCloud(field);
        return true;
    }

    update(delta) {
        if (!this.fields.length && !this.hasMarks) return;
        for (let i = this.fields.length - 1; i >= 0; i--) {
            const field = this.fields[i];
            if (field.sparks && field.remaining === SMOKE_MS) {
                this.scene.nightLighting.illuminateBlast(field.x, field.y, 1.1, 250, 0);
            }
            field.remaining -= delta;
            if (field.remaining > 0) drawCloud(field);
            else {
                field.ground.destroy();
                field.sparks?.destroy();
                field.puffs.forEach(puff => puff.destroy());
                this.fields.splice(i, 1);
            }
        }
        this.elapsed += delta;
        this.refreshMarks();
    }

    refreshMarks() {
        const g = this.marks.clear();
        this.hasMarks = false;
        for (const enemy of this.scene.m_enemies.getChildren()) {
            if (!enemy.active || !enemy.m_canHit) continue;
            const { smoke, x, y } = enemy;
            if (!enemy.visible) continue;
            // 적의 상태가 갱신된 뒤 같은 프레임에 연막이 만료될 수 있다.
            const control = smoke.control;
            if (control?.remaining > 0 && control.type === "veil") {
                this.hasMarks = true;
                const top = y - enemy.height / 2 - 6;
                g.fillStyle(0x0a1721, 0.8).fillRoundedRect(x - 10, top - 7, 20, 14, 4);
                for (let i = -1; i <= 1; i++) {
                    const wave = Math.sin(this.elapsed / 160 + i * 2);
                    g.fillStyle(0xe5efff, 0.75 + 0.25 * wave).fillRect(x - 1 + i * 5, top - 1, 3, 3);
                }
            }
            if (smoke.slowed) {
                this.hasMarks = true;
                g.lineStyle(2, 0xfff1b0, 0.88).strokeEllipse(x, y + enemy.stats.footOffset, enemy.stats.bodyWidth + 8, 9);
            }
        }
    }
}
