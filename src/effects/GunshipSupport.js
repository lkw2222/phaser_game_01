import { AirSupport, APPROACH_MS, ATTACK_MS, END_MS, EXIT_MS, GUNS, GUNSHIP_ITEM, SUPPORT_RADIUS,
    flightPose, hitArea } from "../items/Gunship.js";
import { GunshipArt } from "./GunshipArt.js";
import { artilleryImpact, impactFlash } from "./CombatEffects";

const clamp = (v, min, max) => Math.max(min, Math.min(max, v));
const smooth = t => t * t * (3 - 2 * t);

function drawZone(g, { x, y }) {
    const r = SUPPORT_RADIUS;
    g.fillStyle(0xffb94e, 0.035).fillCircle(x, y, r);
    g.lineStyle(4, 0x241807, 0.55).strokeCircle(x, y, r);
    g.lineStyle(2, 0xffc665, 0.8).strokeCircle(x, y, r);
    for (let i = 0; i < 48; i++) {
        const a = i * Math.PI / 24, dx = Math.cos(a), dy = Math.sin(a);
        const inner = r - (i % 6 === 0 ? 20 : 7);
        g.lineStyle(i % 6 === 0 ? 4 : 2, 0xffda83, 0.9)
            .lineBetween(x + inner * dx, y + inner * dy, x + r * dx, y + r * dy);
    }
}

function drawTracer(g, shot, time) {
    const { x, y, from, gun, start } = shot;
    const t = (time - start) / gun.flight;
    const dx = x - from.x, dy = y - from.y;
    const px = from.x + dx * t, py = from.y + dy * t;
    const length = Math.min(t, 0.28);
    const size = gun === GUNS[0] ? 2 : gun === GUNS[1] ? 4 : 7;
    g.lineStyle(size * 3, gun.color, 0.22).lineBetween(px, py, px - length * dx, py - length * dy);
    g.lineStyle(size, gun.color).lineBetween(px, py, px - length * dx, py - length * dy);
    g.lineStyle(size, 0xfffee9).lineBetween(px, py, px - length * dx * 0.35, py - length * dy * 0.35);
    if (t < 0.35) {
        g.fillStyle(gun.color, 0.48).fillCircle(from.x, from.y, 8 + size * 2);
        g.fillStyle(0xfffede).fillCircle(from.x, from.y, 3 + size);
    }
    if (size > 2) g.lineStyle(2, gun.color, 0.76).strokeCircle(x, y, (1 - t) * size * 6 + 7);
}

function createHud(scene) {
    const panel = scene.add.container(16, scene.cameras.main.height - 164).setDepth(103).setScrollFactor(0);
    const frame = scene.add.graphics();
    frame.fillStyle(0x091722, 0.94).fillRoundedRect(0, 0, 208, 62, 5);
    frame.lineStyle(1, 0xc29e60).strokeRoundedRect(0, 0, 208, 62, 5);
    const label = (x, y, value, color, size = 16) => scene.add.text(x, y, value, {
        fontFamily: "sans-serif", fontStyle: "bold", fontSize: size + "px", color
    }).setOrigin(0, 0.5);
    const time = label(198, 16, "", "#fff6d9").setOrigin(1, 0.5);
    const bar = scene.add.rectangle(10, 54, 188, 3, 0xffca68).setOrigin(0, 0.5);
    panel.add([frame, bar, label(10, 16, GUNSHIP_ITEM.name, "#ffda83"), time]);
    const lamps = GUNS.map((gun, i) => {
        const x = 14 + i * 62;
        const lamp = scene.add.circle(x, 38, 4, gun.color);
        panel.add([lamp, label(x + 8, 38, gun.name, "#e0e8ea", 13)]);
        return lamp;
    });
    return { panel, time, bar, lamps };
}

export default class GunshipSupport {
    constructor(scene) {
        this.scene = scene;
        scene.events.once("shutdown", () => this.stop());
    }

    get active() { return !!this.run; }

    start(point) {
        if (this.active) return false;
        const scene = this.scene;
        this.run = new AirSupport(point);
        this.nextSpark = 0;
        this.plane = new GunshipArt(scene);
        this.zone = scene.add.graphics().setDepth(31);
        drawZone(this.zone, point);
        this.traces = scene.add.graphics().setDepth(74);
        this.hud = createHud(scene);
        this.engine = scene.sound.add("gunship-engine", { loop: true, volume: 0 });
        this.gatling = scene.sound.add("gunship-gau", { loop: true, volume: 0.22 });
        this.engine.play();
        this.plane.draw(flightPose(point, 0), 0, 0);
        return true;
    }

    update(delta) {
        const run = this.run;
        if (!run) return;
        const { cameras, m_player: player, m_enemies, artillery } = this.scene;
        const camera = cameras.main;
        const elapsed = run.elapsed + delta;
        if (elapsed >= END_MS) return this.stop();
        const t = elapsed - APPROACH_MS;
        const progress = smooth(Math.min(1, elapsed / APPROACH_MS, (END_MS - elapsed) / EXIT_MS));
        // 지정 지점으로 시선을 옮기되, 전차가 멀어지면 전차를 화면 안에 우선 유지한다.
        camera.setZoom(1 - 0.5 * progress);
        const offset = (distance, size) => {
            const limit = size * 0.34 / camera.zoom;
            return progress * clamp(distance, -limit, limit);
        };
        camera.setFollowOffset(offset(player.x - run.center.x, camera.width),
            offset(player.y - run.center.y, camera.height));

        const pose = flightPose(run.center, elapsed);
        this.plane.draw(pose, elapsed, progress);
        this.engine.setVolume(progress * 0.46);
        this.engine.setPan(clamp((pose.x - camera.midPoint.x) / 900, -0.8, 0.8));
        this.zone.setAlpha(progress);
        const g = this.traces.clear();
        run.advance(delta, m_enemies.getChildren(), (shot, i) => {
            shot.from = this.plane.muzzle(pose, i);
            if (i === 0 && !this.gatling.isPlaying) this.gatling.play();
            if (i === 1) artillery.sound("gunship-40", shot, 0.32, Phaser.Math.FloatBetween(0.94, 1.08));
        }, shot => this.impact(shot));
        for (const shot of run.shots) drawTracer(g, shot, t);
        if (t >= ATTACK_MS && this.gatling.isPlaying) this.gatling.stop();
        const hud = this.hud;
        hud.lamps.forEach((lamp, i) => lamp.setAlpha(t >= GUNS[i].delay && t < ATTACK_MS &&
            run.next[i] - t > GUNS[i].interval - 120 ? 1 : 0.25));
        hud.bar.scaleX = clamp(1 - t / ATTACK_MS, 0, 1);
        hud.time.setText(t < 0 ? "접근" : t >= ATTACK_MS ? "이탈" : ((ATTACK_MS - t) / 1000).toFixed(1) + "초");
    }

    impact(shot) {
        const scene = this.scene;
        const { gun } = shot;
        hitArea(this.run.center, shot, gun, scene.m_enemies.getChildren(), scene.village.routes);
        if (gun === GUNS[0]) {
            impactFlash(scene, shot, false);
            if (shot.start >= this.nextSpark) {
                scene.nightLighting.illuminateBlast(shot.x, shot.y, 0.35, 40);
                this.nextSpark = shot.start + 130;
            }
        } else if (gun === GUNS[1]) {
            impactFlash(scene, shot, true, 0.83);
        } else {
            artilleryImpact(scene, shot);
            scene.artillery.sound("impact-3", shot, 0.83, 0.86);
            const camera = scene.cameras.main;
            if (camera.worldView.contains(shot.x, shot.y)) {
                camera.shake(240, 0.009, true, (cam, t) => cam.shakeEffect.intensity.set(0.009 * (1 - t)));
            }
        }
    }

    pause() {
        if (!this.active) return;
        this.engine.pause();
        this.gatling.pause();
    }

    resume() {
        if (!this.active) return;
        if (this.engine.isPaused) this.engine.resume();
        if (this.gatling.isPaused) this.gatling.resume();
    }

    stop() {
        if (!this.active) return;
        this.run = null;
        this.scene.cameras.main?.setZoom(1).setFollowOffset(0, 0);
        this.engine.destroy();
        this.gatling.destroy();
        this.hud.panel.destroy();
        this.plane.destroy();
        this.zone.destroy();
        this.traces.destroy();
    }
}
