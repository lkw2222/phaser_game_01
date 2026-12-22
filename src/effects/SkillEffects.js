import { bounceTargets, nearTargets, weaponDamage } from "../upgrades/SkillState.js";
import { impactFlash } from "./CombatEffects.js";

export default class SkillEffects {
    constructor(scene) {
        this.scene = scene;
        this.player = scene.m_player;
        this.skills = this.player.skills;
        this.fires = [];
        this.status = scene.add.text(16, 42, "", {
            fontFamily: "sans-serif", fontSize: "15px", fontStyle: "bold",
            color: "#ffe096", stroke: "#101d2b", strokeThickness: 3
        }).setDepth(100).setScrollFactor(0);
        this.aura = scene.add.graphics().setDepth(49);
        this.edges = scene.add.graphics().setScrollFactor(0).setDepth(65).setVisible(false);
        const { width, height } = scene.cameras.main;
        for (let i = 0; i < 12; i++) {
            this.edges.lineStyle(6, 0xff3714, 0.34 * (1 - i / 12))
                .strokeRect(i * 5, i * 5, width - i * 10, height - i * 10);
        }
    }

    targets(origin, radius) {
        return nearTargets(origin, this.scene.m_enemies.getChildren(), this.scene.village.routes, radius);
    }

    hit(bullet, enemy, base, direct) {
        const distance = Math.hypot(bullet.x - bullet.start.x, bullet.y - bullet.start.y);
        const result = weaponDamage(this.skills, enemy, base, distance, direct, this.scene.bosses.has(enemy));
        enemy.hit({ ...result, m_isExplosive: bullet.m_isExplosive, shatter: bullet.shatter }, result.damage);
        if (!enemy.m_canHit && bullet.m_isExplosive && !bullet.guided && this.skills.levels.chain) {
            if (!bullet.chainState) bullet.chainState = {
                left: 3, damage: bullet.m_dmg, scale: bullet.m_blastScale
            };
            this.chain(enemy, bullet.chainState);
        }
    }

    // 한 발에서 여러 적을 동시에 처치해도 모든 분기가 같은 3회 한도를 사용한다.
    chain({ x, y }, chain) {
        if (!chain.left || !this.skills.roll("chain")) return;
        chain.left--;
        const scene = this.scene;
        scene.time.delayedCall(160, () => {
            const point = { x, y };
            impactFlash(scene, point, true, chain.scale);
            scene.sound.play("rupture", { volume: 0.36, rate: 1.2 });
            for (const target of this.targets(point, 80 * chain.scale)) {
                target.hit({ m_isExplosive: true }, chain.damage);
                if (!target.m_canHit) this.chain(target, chain);
            }
        });
    }

    bounce(bullet, origin) {
        const level = this.skills.levels.bounce;
        if (!level) return;
        const scene = this.scene;
        const targets = bounceTargets(origin, scene.m_enemies.getChildren(), scene.village.routes, level);
        if (!targets.length) return;
        bullet.bounced = new Set(targets);
        const g = scene.add.graphics().setDepth(51);
        scene.sound.play("hit", { rate: 1.65, volume: 0.38 });
        for (const enemy of targets) {
            for (const width of [5, 2]) {
                g.lineStyle(width, width === 5 ? 0xff8d28 : 0xfff6ac, width === 5 ? 0.4 : 1)
                    .lineBetween(origin.x, origin.y, enemy.x, enemy.y);
            }
            impactFlash(scene, enemy, false);
            this.hit(bullet, enemy, bullet.m_dmg * this.skills.value("bounce") / 100, false);
        }
        scene.tweens.add({ targets: g, alpha: 0, duration: 165, onComplete: () => g.destroy() });
    }

    ignite({ x, y }, scale) {
        const level = this.skills.levels.fire;
        if (!level) return;
        const duration = (2 + level) * 1000;
        const field = {
            x, y, radius: 80 * scale, age: 0, duration, nextTick: 1000, damage: this.skills.value("fire"),
            graphic: this.scene.add.graphics({ x, y }).setDepth(4)
        };
        this.fires.push(field);
        this.scene.nightLighting.illuminateBlast(x, y, 0.76 * scale, duration - 840);
    }

    updateFires(delta) {
        for (let i = this.fires.length - 1; i >= 0; i--) {
            const field = this.fires[i];
            field.age += delta;
            while (field.age >= field.nextTick && field.nextTick <= field.duration) {
                field.nextTick += 1000;
                for (const target of this.targets(field, field.radius)) {
                    target.hit({ fire: true }, field.damage);
                }
            }
            if (field.age >= field.duration) {
                field.graphic.destroy();
                this.fires.splice(i, 1);
            } else drawFire(field);
        }
    }

    ram(enemy) {
        const p = this.player;
        if (!p.canRam || enemy.ramCooldown > 0
            || !this.scene.village.routes.clear(p, enemy)) return;
        enemy.ramCooldown = 750;
        enemy.hit({}, this.skills.value("ram"));
        impactFlash(this.scene, enemy, false);
        if (!enemy.m_canHit || this.scene.bosses.has(enemy)) return;
        const angle = Math.atan2(enemy.y - p.y, enemy.x - p.x);
        enemy.pushMs = 150;
        enemy.body.velocity.setToPolar(angle, 310);
        enemy.body.setCollideWorldBounds(true);
    }

    update(delta) {
        this.updateFires(delta);
        const s = this.skills;
        const p = this.player;
        const lines = [];
        const seconds = ms => Math.ceil(ms / 1000) + "초";
        if (s.levels.frenzy) lines.push("광폭화  " + (s.frenzy ? seconds(s.frenzy) : s.frenzyKills + " / 20"));
        if (s.evade) lines.push("긴급 기동  " + seconds(s.evade));
        if (s.repairing) lines.push("자동 수리 중");
        if (s.supplyCooldown) lines.push("긴급 보급  " + (s.supplyCooldown > 58000 ? "충전 완료" : seconds(s.supplyCooldown)));
        this.status.setText(lines.join("\n"));
        this.edges.setVisible(!!s.frenzy);
        const g = this.aura.clear();
        if (!s.frenzy && !s.repairing && !s.evade) return;
        const time = this.scene.time.now;
        this.edges.setAlpha(0.65 + 0.3 * Math.sin(time / 120));
        for (let i = 0; i < 12; i++) {
            const t = (time / 850 + i / 12) % 1;
            const x = p.x + Math.cos(i * 2.4) * 38;
            const y = p.y + Math.sin(i * 2.4) * 28 - t * 34;
            g.fillStyle(s.repairing ? 0x7affab : s.evade ? 0x84edff : 0xff813d, 1 - t);
            g.fillRect(x, y, 3, 9);
            if (s.repairing) g.fillRect(x - 3, y + 3, 9, 3);
        }
    }
}

function drawFire({ graphic, radius, age, duration }) {
    const g = graphic.clear().setAlpha(Math.min(1, (duration - age) / 600));
    g.fillStyle(0xff6617, 0.16).fillCircle(0, 0, radius);
    g.lineStyle(2, 0xffab54, 0.42).strokeCircle(0, 0, radius);
    for (let i = 0; i < 52; i++) {
        const a = 2.4 * i + 0.15 * Math.sin(21 * i);
        const d = radius * Math.sqrt(i / 52);
        const x = Math.round(Math.cos(a) * d), y = Math.round(Math.sin(a) * d);
        const t = (age / (620 + i % 7 * 60) + i * 0.36) % 1;
        const h = Math.round(4 + (11 + i % 11) * Math.sin(t * Math.PI));
        const tip = x + 3 * Math.sin(i + age / 120);
        g.fillStyle(0x462f30, 0.22 * (1 - t)).fillCircle(x + 9 * t, y - 36 * t, 3 + 6 * t);
        g.fillStyle(0xff7a1b, 0.15).fillEllipse(x, y - 3, 24, 14);
        g.fillStyle(0xff6216, 0.84).fillTriangle(x - 7, y, x + 6, y, tip, y - h);
        g.fillStyle(0xffdb72, 0.95).fillTriangle(x - 5, y, x + 4, y, tip, y - h * 0.73);
        g.fillStyle(0xfffdeb).fillRect(x - 2, y - 4, 4, 4).fillRect(x + 6 * t, y - 33 * t, 2, 2);
    }
}
