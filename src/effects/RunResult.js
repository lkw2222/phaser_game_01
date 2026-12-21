export function showRunResult(scene, escaped) {
    const { width, height } = scene.cameras.main;
    const accent = escaped ? 0x72efc3 : 0xff826e;
    const ink = escaped ? "#72efc3" : "#ff826e";
    const cx = width / 2, cy = height / 2;
    const panel = scene.add.graphics().setScrollFactor(0).setDepth(200);
    panel.fillStyle(0x071219, 0.57).fillRect(0, 0, width, height);
    panel.fillStyle(0x0c1a23, 0.97).fillRoundedRect(cx - 232, cy - 158, 464, 316, 10);
    panel.lineStyle(1, accent, 0.7).strokeRoundedRect(cx - 232, cy - 158, 464, 316, 10);
    panel.fillStyle(accent).fillRect(cx - 45, cy - 159, 90, 4);
    const text = (x, y, value, size, color) => scene.add.text(cx + x, cy + y, value, {
        fontFamily: "sans-serif", fontStyle: "bold", fontSize: size + "px", color
    }).setOrigin(0.5).setScrollFactor(0).setDepth(201);

    text(0, -105, escaped ? "탈출 성공" : "GAME OVER", 40, ink);
    text(0, -60, `${scene.stage.name}  ·  ${escaped ? "무사히 탈출했습니다" : "전차가 파괴되었습니다"}`, 16, "#c5d3d6");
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
    const stageId = scene.stage.id;
    button(-144, "스테이지 선택", "#abc1c5", () => scene.scene.start("StageSelectScene", { stageId }));
    button(0, "전차 선택", "#abc1c5", () => scene.scene.start("VehicleSelectScene", { stageId }));
    button(144, "재시작", ink, () => scene.scene.restart({ stageId, vehicle: scene.m_player.vehicle }));
}
