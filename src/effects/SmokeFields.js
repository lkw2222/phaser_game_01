import { SMOKE_MS, SMOKE_RADIUS as R, SMOKES } from "../items/Smoke.js";

// 덩어리마다 밝은 윗부분과 어두운 밑면을 그려 한 종류당 한 장의 픽셀 텍스처를 공유한다.
function puffTexture(scene, type) {
    const key = "cloud-" + type;
    if (scene.textures.exists(key)) return key;
    const texture = scene.textures.createCanvas(key, 64, 64);
    const ctx = texture.getContext();
    const color = SMOKES[type].color;
    const shade = type === "confuse" ? "#1b2533" : "#162438";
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
    if (type === "lure") {
        const pulse = age % 1100 / 1100;
        ground.lineStyle(3, color, pulse).strokeCircle(0, 0, 16 + (1 - pulse) * R);
        ground.fillStyle(0xffc3a7).fillCircle(0, 0, 5);
    }
    puffs.forEach((puff, i) => {
        const t = i * 2.4 + age * 0.00014;
        const phase = (i * 0.537 + age / 2600) % 1;
        const d = (30 + Math.sqrt(i / puffs.length) * 131 + phase * 14) * spread;
        const dx = Math.cos(t) * d, dy = Math.sin(t) * d;
        const opacity = (0.24 + 0.2 * Math.sin(phase * Math.PI)) * fade;
        puff.setPosition(x + dx, y + dy - phase * 24)
            .setScale((0.72 + spread) * (0.95 + phase * 0.48))
            .setAlpha(opacity * spread * Math.min(1, phase * 7, (1 - phase) * 7));
        // 냉기 입자는 가라앉고 소이 입자는 위로 튄다.
        const drift = type === "frost" ? 32 : type === "fire" ? -65 : -30;
        ground.fillStyle(color, Math.sin(phase * Math.PI)).fillRect(dx, dy + phase * drift, 3, 3);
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
        this.fields.push(field);
        drawCloud(field);
        return true;
    }

    update(delta) {
        if (!this.fields.length && !this.hasMarks) return;
        for (let i = this.fields.length - 1; i >= 0; i--) {
            const field = this.fields[i];
            field.remaining -= delta;
            if (field.remaining > 0) drawCloud(field);
            else {
                field.ground.destroy();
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
            if (smoke.slowed || smoke.burnMs) this.hasMarks = true;
            if (!enemy.visible) continue;
            // 적의 상태가 갱신된 뒤 같은 프레임에 연막이 만료될 수 있다.
            const control = smoke.control;
            if (control?.remaining > 0 && (control.type === "veil" || control.type === "confuse")) {
                this.hasMarks = true;
                const top = y - enemy.height / 2 - 6;
                g.fillStyle(0x0a1721, 0.8).fillRoundedRect(x - 10, top - 7, 20, 14, 4);
                for (let i = -1; i <= 1; i++) {
                    const wave = Math.sin(this.elapsed / 160 + i * 2);
                    const offset = control.type === "veil" ? 0 : Math.round(3 * wave);
                    g.fillStyle(0xe5efff, 0.75 + 0.25 * wave).fillRect(x - 1 + i * 5, top - 1 + offset, 3, 3);
                }
            }
            if (smoke.slowed) {
                g.lineStyle(2, 0x83eeff, 0.88).strokeEllipse(x, y + enemy.stats.footOffset, enemy.stats.bodyWidth + 8, 9);
            }
            if (smoke.burnMs) {
                for (let i = -1; i <= 1; i++) {
                    const h = 12 + 5 * Math.sin(this.elapsed / 68 + x + i * 4);
                    const u = x + i * 6;
                    g.fillStyle(0xff5a12, 0.93).fillTriangle(u - 5, y + 6, u + 5, y + 6, u + 2, y - h);
                    g.fillStyle(0xffdf65).fillTriangle(u - 3, y + 6, u + 3, y + 6, u, y - h * 0.45);
                }
            }
        }
    }
}
