const style = { fontFamily: "sans-serif", fontSize: "15px", fontStyle: "bold", color: "#fff3db" };
export const BOSS_HUD_WIDTH = 392;

// 생존 시간 아래에 살아 있는 보스 수만큼 쌓는다. 화살표는 전차 기준 방향이다.
export default class BossHud {
    constructor(scene, boss) {
        this.boss = boss;
        const { color, name } = boss.stats;
        const title = scene.add.text(33, 4, name, style);
        // 긴 이름을 표시할 때도 광폭화 상태와 체력을 위한 공간을 유지한다.
        const extra = Math.max(0, title.width - 93);
        const width = this.width = BOSS_HUD_WIDTH + extra;
        const backdrop = scene.add.graphics();
        backdrop.fillStyle(0x0b101c, 0.91).fillRoundedRect(0, 0, width, 42, 6);
        backdrop.lineStyle(1, color, 0.65).strokeRoundedRect(0, 0, width, 42, 6);
        backdrop.fillStyle(0x442737).fillRect(10, 28, width - 20, 7);
        this.arrow = scene.add.triangle(18, 14, 0, 0, 13, 6, 0, 12, color);
        this.action = scene.add.text(188 + extra, 5, "", {
            ...style, fontSize: "13px", color: "#" + color.toString(16).padStart(6, "0")
        }).setOrigin(0.5, 0);
        this.health = scene.add.text(width - 10, 5, "", {
            ...style, fontFamily: "monospace", fontSize: "14px"
        }).setOrigin(1, 0);
        this.fill = scene.add.graphics();
        this.row = scene.add.container((scene.cameras.main.width - width) / 2, 64,
            [backdrop, this.fill, this.arrow, title, this.action, this.health])
            .setScrollFactor(0).setDepth(101);
        boss.once("destroy", () => this.row.destroy());
    }

    update(index, player) {
        const b = this.boss;
        this.row.y = 64 + index * 46;
        this.arrow.rotation = Math.atan2(b.y - player.y, b.x - player.x);
        const action = b.cast ? b.cast.name : "추적 중";
        this.action.setText(b.enraged ? `광폭화 · ${action}` : action);
        if (this.lastHp === b.m_hp) return;
        this.lastHp = b.m_hp;
        this.health.setText(`${b.m_hp.toLocaleString("ko-KR")} / ${b.stats.hp.toLocaleString("ko-KR")}`);
        const width = this.width - 20;
        const filled = width * b.m_hp / b.stats.hp;
        this.fill.clear().fillStyle(b.stats.color).fillRect(10, 28, filled, 7);
        this.fill.fillStyle(0xffffff, 0.43).fillRect(10, 28, filled, 2);
        this.fill.fillStyle(0x080e18, 0.65);
        for (let i = 1; i < 10; i++) this.fill.fillRect(10 + Math.round(width * i / 10), 28, 1, 7);
    }
}
