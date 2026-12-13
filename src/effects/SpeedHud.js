const FORWARD = { gear: "D", name: "전진", color: 0x7ce9ca };
const REVERSE = { gear: "R", name: "후진", color: 0xffb762 };
const STOP = { gear: "N", name: "정지", color: 0xbacbd3 };

export default class SpeedHud {
    constructor(scene) {
        const y = scene.cameras.main.height - 94;
        const panel = scene.add.container(16, y).setScrollFactor(0).setDepth(100);
        const background = scene.add.graphics();
        background.fillStyle(0x0b1821, 0.9).fillRoundedRect(0, 0, 208, 50, 5);
        background.lineStyle(1, 0x61727a, 0.85).strokeRoundedRect(0, 0, 208, 50, 5);
        this.gauge = scene.add.graphics();
        panel.add([background, this.gauge]);
        const label = (x, size, anchor, color = "#eff6f2") => {
            const text = scene.add.text(x, 17, "", {
                fontFamily: "sans-serif", fontStyle: "bold", fontSize: size + "px", color
            }).setOrigin(anchor, 0.5);
            panel.add(text);
            return text;
        };
        this.gear = label(20, 16, 0.5, "#09151f");
        this.direction = label(39, 15, 0);
        this.status = label(104, 13, 0.5, "#ffda89");
        this.reading = label(198, 20, 1);
        this.update(scene.m_player);
    }

    update(player) {
        const speed = player.m_currentSpeed;
        const mode = speed < 0 ? REVERSE : speed > 0 ? FORWARD : STOP;
        const pct = player.speedPercent;
        const ram = player.skills.levels.ram && mode === FORWARD;
        const status = player.drive.drifting ? "드리프트" : player.canRam ? "돌파" :
            player.drive.braking && speed ? "감속" : "";
        if (mode === this.mode && pct === this.pct && status === this.status.text && ram === this.ram) return;
        this.ram = ram;
        this.pct = pct;
        if (this.mode !== mode) {
            this.mode = mode;
            this.gear.setText(mode.gear);
            this.direction.setText(mode.name);
            this.reading.setColor("#" + mode.color.toString(16));
        }
        this.status.setText(status);
        this.reading.setText(pct + "%");
        const g = this.gauge.clear();
        g.fillStyle(mode.color).fillRoundedRect(9, 7, 22, 20, 3);
        for (let i = 0; i < 20; i++) {
            const x = 10 + i * 9.5;
            g.fillStyle(0x334650).fillRect(x, 34, 8, 8);
            const fill = Math.min(1, (pct - i * 5) / 5);
            if (fill > 0) g.fillStyle(mode.color).fillRect(x, 34, 8 * fill, 8);
        }
        if (ram) g.fillStyle(0xffda89).fillTriangle(158, 29, 164, 29, 161, 33);
    }
}
