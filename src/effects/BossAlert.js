import { BOSS_HUD_WIDTH } from "./BossHud.js";

const messages = {
    weaver: { portrait: [4, 73, 30], tip: "주황색 화살표를 보고 옆으로 피하세요" },
    brood: { portrait: [4, 82, 5], tip: "붉은 원이 터지기 전에 벗어나세요" },
    hive: { portrait: [4, 71, 14], tip: "거미줄의 붉은 선 사이로 피하세요" },
    "hill-daughter": { portrait: [4, 80, 22], tip: "눈이 빛나면 돌진 경로를 벗어나세요" },
    "iron-leech": { portrait: [4, 113, 32], tip: "땅이 갈라지면 원 밖으로 이동하세요" },
    "saw-worker": { portrait: [4, 71, 20], tip: "전기톱이 닿지 않게 거리를 벌리세요" }
};

export default class BossAlert {
    constructor(scene) {
        this.scene = scene;
        this.sound = scene.sound.add("forest-alert");
        scene.events.on("boss-spawned", this.onSpawn, this);
        scene.events.on("postupdate", this.update, this);
        scene.events.once("shutdown", () => {
            scene.events.off("boss-spawned", this.onSpawn, this);
            scene.events.off("postupdate", this.update, this);
            this.sound.destroy();
        });
    }

    onSpawn(boss) {
        // 사전 경고를 본 경우에는 바로 체력바로 전환한다. 시간 이동으로 건너뛰면 등장 때 알린다.
        if (this.stats === boss.stats) return this.hide();
        this.show(boss.stats, boss);
    }

    show(stats, boss = null) {
        this.hide();
        const { scene } = this;
        const { texture, color, isFinal } = stats;
        const message = messages[texture];
        if (!message) return;
        const { width, height } = scene.cameras.main;
        const w = boss ? scene.bosses.get(boss).width : BOSS_HUD_WIDTH;
        const ink = "#" + color.toString(16).padStart(6, "0");
        const plate = scene.add.graphics();
        plate.fillStyle(0x071019, 0.93).fillRoundedRect(0, 0, w, 64, 6);
        plate.lineStyle(1, color, 0.7).strokeRoundedRect(0, 0, w, 64, 6);
        plate.fillStyle(color, 0.21).fillRect(7, 6, 64, 52);
        const [frame, sx, sy] = message.portrait;
        const face = scene.add.image(7 - sx, 6 - sy, texture, frame)
            .setOrigin(0).setCrop(sx, sy, 64, 52);
        const signal = scene.add.graphics();
        const style = { fontFamily: "sans-serif", fontStyle: "bold" };
        const title = scene.stage.id === "village"
            ? (isFinal ? "최종 보스" : "보스 접근") + "   /   " + stats.name
            : (isFinal ? "송신소 경보   /   최종 위협" : "송신소 경보   /   보스 접근");
        const heading = scene.add.text(86, 8, title,
            { ...style, color: ink, fontSize: "13px" });
        const tip = scene.add.text(86, 31, message.tip, { ...style, color: "#fff7df", fontSize: "16px" });
        this.panel = scene.add.container((width - w) / 2, 0, [plate, face, heading, tip, signal])
            .setDepth(102).setScrollFactor(0).setAlpha(0);
        this.edges = scene.add.graphics().setScrollFactor(0).setDepth(96);
        for (let i = 0; i < 15; i++) {
            const pad = i * 5;
            this.edges.lineStyle(5, color, 0.35 * (1 - i / 15) ** 3)
                .strokeRect(pad, pad, width - pad * 2, height - pad * 2);
        }
        this.signal = signal;
        this.stats = stats;
        this.boss = boss;
        if (!boss) {
            this.countdown = scene.add.text(w - 15, 6, "", { ...style, color: ink, fontSize: "17px" })
                .setOrigin(1, 0);
            this.panel.add(this.countdown);
        }
        this.elapsed = 0;
        this.sound.play({ volume: 0.55, rate: isFinal ? 0.84 : 1 });
    }

    update(time, delta) {
        const { scene, sound } = this;
        if (scene.m_isGameOver || (this.boss && !this.boss.active)) return this.hide();
        if (scene.m_isPaused) {
            if (sound.isPlaying) sound.pause();
            return;
        }
        if (sound.isPaused) sound.resume();
        const { upcomingBoss, elapsedMs } = scene.waves;
        if (upcomingBoss && upcomingBoss !== this.stats) this.show(upcomingBoss);
        if (!this.panel) return;
        if (this.countdown && !upcomingBoss) return this.hide();
        this.elapsed += delta;
        const ms = this.elapsed;
        const remaining = this.countdown ? this.stats.atMs - elapsedMs : 3500 - ms;
        if (remaining <= 0) return this.hide();
        if (this.countdown) this.countdown.setText(Math.ceil(remaining / 1000) + "초");
        const fade = Math.min(1, ms / 180, remaining / (this.countdown ? 150 : 500));
        this.panel.setAlpha(fade).setY(68 + this.scene.bosses.size * 46 - (1 - fade) * 8);
        this.edges.setAlpha(Math.exp(-ms / 650) * (0.7 + 0.3 * Math.cos(ms / 65)));
        const { color } = this.stats;
        const g = this.signal.clear();
        const right = this.countdown ? BOSS_HUD_WIDTH - 63 : scene.bosses.get(this.boss).width - 15;
        g.fillStyle(color, 0.65).fillRect(7, 6 + (ms / 17) % 51, 64, 1);
        for (let i = 0; i < 18; i++) {
            const h = 2 + Math.abs(Math.sin(ms / 135 + i * 0.68) * Math.cos(ms / 182 - i * 0.26)) * 14;
            g.fillStyle(color, 0.9).fillRect(right - i * 4, 17 - h / 2, 2, h);
        }
    }

    hide() {
        if (!this.panel) return;
        this.panel.destroy();
        this.edges.destroy();
        this.sound.stop();
        this.panel = this.boss = this.signal = this.edges = this.stats = this.countdown = null;
    }
}
