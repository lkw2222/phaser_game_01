import { STAGES } from "../stages/StageData.js";

const TRANSITION_MS = 3000;

export function showRunResult(scene, escaped) {
    const stageIndex = STAGES.indexOf(scene.stage);
    const next = escaped ? STAGES[stageIndex + 1] : null;
    const vehicle = scene.m_player.vehicle;
    const { width, height } = scene.cameras.main;
    const accent = escaped ? 0x72efc3 : 0xff826e;
    const ink = escaped ? "#72efc3" : "#ff826e";
    const cx = width / 2, cy = height / 2 - (next ? 36 : 0);
    const panelHeight = next ? 388 : 316;
    const panel = scene.add.graphics().setScrollFactor(0).setDepth(200);
    panel.fillStyle(0x071219, 0.57).fillRect(0, 0, width, height);
    panel.fillStyle(0x0c1a23, 0.97).fillRoundedRect(cx - 232, cy - 158, 464, panelHeight, 10);
    panel.lineStyle(1, accent, 0.7).strokeRoundedRect(cx - 232, cy - 158, 464, panelHeight, 10);
    panel.fillStyle(accent).fillRect(cx - 45, cy - 159, 90, 4);
    const text = (x, y, value, size, color) => scene.add.text(cx + x, cy + y, value, {
        fontFamily: "sans-serif", fontStyle: "bold", fontSize: size + "px", color
    }).setOrigin(0.5).setScrollFactor(0).setDepth(201);

    text(0, -105, escaped ? "탈출 성공" : "GAME OVER", 40, ink);
    const outcome = !escaped ? "전차가 파괴되었습니다" : next ? "무사히 탈출했습니다" : "모든 스테이지 클리어";
    text(0, -60, `${scene.stage.name}  ·  ${outcome}`, 16, "#c5d3d6");
    panel.lineStyle(1, 0x3a4b53).lineBetween(cx - 200, cy - 32, cx + 200, cy - 32);
    const stats = [
        ["생존 시간", scene.m_timeText.text],
        ["처치 수", scene.m_killCount],
        ["최종 레벨", scene.m_player.m_level]
    ];
    stats.forEach(([label, value], index) => {
        const x = (index - 1) * 136;
        text(x, -4, label, 14, "#abc1c5");
        text(x, 29, String(value), 26, "#fff2d8");
    });

    if (next) {
        panel.lineStyle(1, 0x3a4b53).lineBetween(cx - 200, cy + 60, cx + 200, cy + 60);
        scene.add.image(cx - 101, cy + 134, next.preview).setScrollFactor(0).setDepth(201);
        text(106, 86, "STAGE  " + String(stageIndex + 2).padStart(2, "0"), 14, ink);
        text(106, 115, next.name, 23, "#fff2d8");
        text(106, 146, `${vehicle.name}  ·  Lv.1`, 15, "#c5d3d6");
        const countdown = text(106, 178, "", 16, ink);
        panel.fillStyle(0x30444f).fillRect(cx - 204, cy + 207, 408, 4);
        const bar = scene.add.rectangle(cx - 204, cy + 207, 408, 4, accent)
            .setOrigin(0).setScrollFactor(0).setDepth(201);

        // 탈출 시 전투 타이머와 트윈이 멈추므로 장면의 프레임 시간으로만 출격을 진행한다.
        let remaining = TRANSITION_MS;
        const advance = (time, delta) => {
            remaining -= delta;
            if (remaining <= 0) {
                scene.events.off("postupdate", advance);
                scene.scene.restart({ stageId: next.id, vehicle });
                return;
            }
            countdown.setText(`${Math.ceil(remaining / 1000)}초 후 자동 출격`);
            bar.scaleX = remaining / TRANSITION_MS;
        };
        scene.events.on("postupdate", advance);
        scene.events.once("shutdown", () => scene.events.off("postupdate", advance));
        return;
    }

    const button = (x, label, bg, action) => {
        const item = text(x, 99, label, 17, "#0c1a23").setAlign("center")
            .setFixedSize(132, 48).setPadding(0, 14, 0, 0)
            .setBackgroundColor(bg).setInteractive({ useHandCursor: true });
        item.on("pointerover", () => item.setBackgroundColor("#fff2d8"));
        item.on("pointerout", () => item.setBackgroundColor(bg));
        item.on("pointerdown", (pointer, x, y, event) => {
            event.stopPropagation();
            if (pointer.button === 0) action();
        });
    };
    button(-74, "전차 선택", "#abc1c5", () => scene.scene.start("VehicleSelectScene"));
    button(74, escaped ? "처음부터" : "재시작", ink, () => scene.scene.restart({
        stageId: escaped ? STAGES[0].id : scene.stage.id, vehicle
    }));
}
