import { damageArea, FALL_MS, planStrikes, TARGET_RADIUS, Volley } from "../items/Artillery.js";
import { artilleryImpact } from "./CombatEffects";
import { canPlaceDecoy } from "../items/Decoy.js";
import { stripCenter } from "../items/Napalm.js";
import { NapalmStrike, drawStrip } from "./NapalmStrike.js";

const GOLD = 0xffd982;
const RED = 0xff6745;
const TAU = Math.PI * 2;
const SHAKE_MS = 180;
const SHAKE_STRENGTH = 0.006;

function fadeShake(camera, progress) {
    camera.shakeEffect.intensity.set(SHAKE_STRENGTH * (1 - progress));
}

function drawTarget(g, { x, y }, preview, r = TARGET_RADIUS) {
    const color = preview ? GOLD : RED;
    g.fillStyle(color, preview ? 0.11 : 0.04).fillCircle(x, y, r);
    g.lineStyle(3, 0x280f09, 0.6).strokeCircle(x, y, r);
    g.lineStyle(1, color, 0.88).strokeCircle(x, y, r);
    for (let i = 0; i < 32; i++) {
        const a = TAU * i / 32;
        const dx = Math.cos(a), dy = Math.sin(a);
        const major = i % 8 === 0;
        const inside = r - (major ? 18 : 6);
        g.lineStyle(major ? 3 : 1, color, major ? 1 : 0.67);
        g.lineBetween(x + dx * inside, y + dy * inside, x + dx * r, y + dy * r);
        if (major && preview) g.lineBetween(x + dx * 8, y + dy * 8, x + dx * 28, y + dy * 28);
    }
    if (preview) g.lineStyle(2, GOLD).strokeCircle(x, y, 16);
}

function drawFall(g, { x, y }, remaining) {
    const t = 1 - remaining / FALL_MS;
    g.lineStyle(2, 0xff7f46, 0.95).strokeCircle(x, y, 8 + (1 - t) * 32);
    g.fillStyle(0xffad4d, 0.28).fillCircle(x, y, 12);
    if (t < 0.37) return;
    const k = (t - 0.37) / 0.63;
    const h = 560 * (1 - k * k);
    const sx = x + h * 0.18, sy = y - h;
    const tail = 40 + 130 * k;
    g.fillStyle(0xff6121, 0.42).fillTriangle(sx - 9, sy, sx + 9, sy, sx + tail * 0.18, sy - tail);
    g.lineStyle(4, 0xffd35a).lineBetween(sx, sy, sx + tail * 0.13, sy - tail * 0.72);
    g.lineStyle(2, 0xfffadd).lineBetween(sx, sy, sx + 9, sy - 50);
    g.fillStyle(0xfff6cf).fillCircle(sx, sy, 5);
}

function drawDecoyTarget(g, { x, y }, valid) {
    const color = valid ? 0xff8391 : 0xff3620;
    g.fillStyle(0x120d21, 0.55).fillCircle(x, y, 25);
    g.lineStyle(2, color).strokeCircle(x, y, 25);
    if (!valid) {
        g.lineBetween(x - 9, y - 9, x + 9, y + 9).lineBetween(x + 9, y - 9, x - 9, y + 9);
        return;
    }
    g.lineBetween(x, y - 4, x, y + 10).lineBetween(x - 6, y + 10, x + 6, y + 10);
    g.fillStyle(0xfff4e6).fillCircle(x, y - 4, 3);
    for (const angle of [0, Math.PI]) {
        for (const r of [9, 15]) g.beginPath().arc(x, y - 4, r, angle - 0.7, angle + 0.7).strokePath();
    }
}

export default class ArtillerySupport {
    constructor(scene) {
        this.scene = scene;
        this.volleys = [];
        this.strikes = [];
        this.sounds = new Set();
        this.overlay = scene.add.graphics().setDepth(32);
        const { width, height } = scene.cameras.main;
        this.hint = scene.add.text(width / 2, height - 94, "", {
            fontFamily: "sans-serif", fontSize: "16px", fontStyle: "bold",
            color: "#ffe1a2", backgroundColor: "#111e29", padding: { x: 16, y: 7 }
        }).setScrollFactor(0).setDepth(101).setOrigin(0.5).setVisible(false);
        scene.events.once("shutdown", () => this.stop());
    }

    get aiming() {
        return Boolean(this.confirm);
    }

    aim(confirm, item) {
        this.scene.m_player.releaseMouseButtons();
        this.confirm = confirm;
        this.item = item;
        this.hint.setText(`${item.name}    ·    좌클릭  확정    |    우클릭 / ESC  취소`).setVisible(true);
    }

    cancel() {
        this.confirm = null;
        this.item = null;
        this.hint.setVisible(false);
        this.overlay.clear();
    }

    select(pointer) {
        if (pointer.button === 2) return this.cancel();
        if (pointer.button !== 0) return;
        pointer.updateWorldPoint(this.scene.cameras.main);
        const point = { x: pointer.worldX, y: pointer.worldY };
        if (this.item.key === "decoy" && !canPlaceDecoy(this.scene, point)) {
            this.hint.setText("유인기    ·    장애물과 맵 경계에서 떨어진 곳을 선택하세요    |    ESC  취소");
            return;
        }
        const confirm = this.confirm;
        this.cancel();
        confirm(point);
    }

    start(point) {
        const plan = planStrikes(point, this.scene.physics.world.bounds);
        this.volleys.push(new Volley(plan));
    }

    startNapalm(point) {
        const center = stripCenter(point, this.scene.physics.world.bounds);
        this.strikes.push(new NapalmStrike(this.scene, center));
        this.sound("jet-pass", center, 0.82, 1);
    }

    sound(key, point, volume, rate) {
        const pan = Phaser.Math.Clamp((point.x - this.scene.m_player.x) / 650, -0.75, 0.75);
        const sound = this.scene.sound.add(key, { volume, rate, pan });
        const dispose = () => {
            this.sounds.delete(sound);
            sound.destroy();
        };
        this.sounds.add(sound);
        sound.once("complete", dispose);
        if (!sound.play()) dispose();
    }

    update(pointer, delta) {
        for (let i = this.strikes.length - 1; i >= 0; i--) {
            const strike = this.strikes[i];
            if (strike.update(delta)) {
                strike.destroy();
                this.strikes.splice(i, 1);
            }
        }
        if (!this.aiming && !this.volleys.length) return;
        const scene = this.scene;
        const g = this.overlay.clear();
        for (let i = this.volleys.length - 1; i >= 0; i--) {
            const volley = this.volleys[i];
            volley.advance(delta, point => {
                this.sound("incoming", point, 0.26, Phaser.Math.FloatBetween(0.96, 1.05));
            }, point => {
                this.sound("impact-" + (1 + volley.index % 3), point, 0.65, Phaser.Math.FloatBetween(0.9, 1.08));
                artilleryImpact(scene, point);
                const camera = scene.cameras.main;
                if (volley.isVisible(camera.worldView)) {
                    camera.shake(SHAKE_MS, SHAKE_STRENGTH, true, fadeShake);
                }
                damageArea(point, scene.m_enemies.getChildren(), scene.village.routes);
            });
            if (volley.index === volley.points.length) {
                this.volleys.splice(i, 1);
                continue;
            }
            drawTarget(g, volley.points[0], false);
            if (volley.falling) drawFall(g, volley.points[volley.index], volley.remaining);
        }
        if (this.aiming) {
            const point = { x: pointer.worldX, y: pointer.worldY };
            if (this.item.key === "napalm") drawStrip(g, stripCenter(point, scene.physics.world.bounds), true);
            else if (this.item.key === "decoy") drawDecoyTarget(g, point, canPlaceDecoy(scene, point));
            else drawTarget(g, point, true, this.item.targetRadius);
        } else if (this.volleys.length) {
            const current = this.volleys[0];
            this.hint.setText(`포격 진행 중   ${current.index} / ${current.points.length}`).setVisible(true);
        } else {
            this.hint.setVisible(false);
        }
    }

    pause() {
        this.cancel();
        this.scene.cameras.main.shakeEffect.reset();
        for (const sound of this.sounds) sound.pause();
    }

    resume() {
        for (const sound of this.sounds) sound.resume();
    }

    stop() {
        this.scene.cameras.main?.shakeEffect.reset();
        this.confirm = null;
        this.volleys.length = 0;
        for (const strike of this.strikes) strike.destroy();
        this.strikes.length = 0;
        for (const sound of this.sounds) sound.destroy();
        this.sounds.clear();
    }
}
