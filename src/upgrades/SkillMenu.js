import {
    basicUpgrades, maxLevel, hasAdvanced, UNLOCK_AT, BRANCH_LIMIT, branches, cumulativePercent
} from "./UpgradeData.js";

// 9×9 픽셀 문양. 한 줄을 9비트로 읽는다.
const ICONS = {
    damage: [16, 124, 146, 130, 471, 130, 146, 124, 16],
    fireRate: [0, 136, 204, 102, 51, 102, 204, 136, 0],
    moveSpeed: [16, 56, 108, 198, 387, 56, 108, 198, 387],
    maxHp: [0, 198, 495, 511, 511, 254, 124, 56, 16],
    maxAmmo: [0, 146, 511, 511, 0, 511, 511, 511, 0],
    bulletSpeed: [0, 0, 30, 223, 511, 223, 30, 0, 0],
    splashRadius: [16, 146, 84, 56, 511, 56, 84, 146, 16],
    subPierce: [68, 68, 68, 6, 511, 6, 68, 68, 68],
    pellets: [257, 84, 0, 68, 16, 40, 16, 56, 16],
    mastery: [16, 56, 254, 124, 108, 257, 198, 108, 56],
    critical: [16, 16, 56, 124, 511, 124, 56, 16, 16],
    execute: [3, 7, 14, 156, 88, 48, 104, 196, 128],
    frenzy: [16, 24, 88, 124, 238, 254, 214, 198, 108],
    doubleShot: [0, 254, 511, 254, 0, 254, 511, 254, 0],
    ram: [0, 14, 391, 451, 511, 451, 391, 14, 0],
    evade: [7, 14, 28, 56, 126, 28, 56, 112, 224],
    repair: [56, 56, 56, 511, 511, 511, 56, 56, 56],
    armor: [16, 124, 511, 495, 455, 238, 124, 56, 16],
    saveAmmo: [0, 0, 198, 363, 273, 363, 198, 0, 0],
    supply: [16, 56, 16, 511, 273, 313, 273, 257, 511],
    range: [387, 257, 56, 68, 84, 68, 56, 257, 387],
    instant: [124, 254, 511, 313, 313, 495, 124, 84, 84],
    chain: [68, 238, 68, 40, 16, 56, 124, 56, 16],
    fire: [16, 24, 88, 124, 238, 254, 214, 198, 108],
    pierce: [68, 68, 70, 3, 511, 3, 70, 68, 68],
    bounce: [7, 14, 24, 48, 511, 48, 24, 14, 7]
};

const GOLD = "#ffda89", WHITE = "#eef7ff", SILVER = "#abbfce";

function overlay(scene) {
    const ui = [];
    const fixed = (obj, depth = 201) => {
        ui.push(obj);
        return obj.setScrollFactor(0).setDepth(depth);
    };
    const label = (x, y, value, size, color = WHITE, anchor = 0.5) =>
        fixed(scene.add.text(x, y, value, {
            fontFamily: "sans-serif", fontSize: size + "px", fontStyle: "bold",
            align: anchor ? "center" : "left", color, lineSpacing: 6
        })).setOrigin(anchor, 0.5);
    const { width, height } = scene.cameras.main;
    const cx = width / 2;
    fixed(scene.add.rectangle(cx, height / 2, width, height, 0x030a12, 0.78), 200);
    return { cx, label, fixed, ui };
}

function bind(obj, action) {
    return obj.setInteractive({ useHandCursor: true }).on("pointerdown", (pointer, x, y, event) => {
        event.stopPropagation();
        if (pointer.button === 0) action();
    });
}

function drawIcon(g, x, y, key, color) {
    g.fillStyle(color);
    ICONS[key].forEach((bits, row) => {
        for (let i = 0; i < 9; i++) {
            if (bits & (256 >> i)) g.fillRect(x - 22 + i * 5, y - 22 + row * 5, 5, 5);
        }
    });
}

export function showSkillMenu(scene, level, choices, select, reroll) {
    const { cx, label, fixed, ui } = overlay(scene);
    const loadout = scene.m_player.vehicle?.loadout;
    const basic = basicUpgrades(loadout);
    const counts = scene.m_player.m_upgradeCounts;
    const owned = branches(counts);
    const full = owned.length === BRANCH_LIMIT;
    const unlocked = choices.find(up => up.parent && up.parent === scene.m_player.unlocked);
    label(cx, 132, "LEVEL UP    /    LV. " + level, 19, GOLD);
    label(cx, 180, unlocked ? "상위 스킬 해금" : "전차 업그레이드", 36);
    label(cx, 224, unlocked ? "같은 계열의 상위 스킬은 이번 전투에서 한 가지만 선택할 수 있습니다"
        : "카드를 고른 뒤 아래 버튼이나 Enter로 확정하세요", 16, SILVER);

    // 전투 중 연속 클릭이 들어와도 카드 자체로는 스킬을 적용하지 않는다.
    let selected;
    const cards = [];
    const rerollText = reroll ? "다시 뽑기  ·  전투당 1회"
        : scene.m_player.skills?.rerollUsed ? "다시 뽑기  ·  사용 완료" : "다시 뽑을 후보 없음";
    const rerollButton = label(cx - 204, 688, rerollText, 16, reroll ? "#b9e4ff" : "#83929e")
        .setFixedSize(212, 48).setPadding(0, 14, 0, 0).setBackgroundColor(reroll ? "#254762" : "#162532");
    if (reroll) {
        bind(rerollButton, reroll)
            .on("pointerover", () => rerollButton.setBackgroundColor("#356386"))
            .on("pointerout", () => rerollButton.setBackgroundColor("#254762"));
    }
    const confirm = label(cx + 114, 688, "스킬을 먼저 선택하세요", 18, SILVER)
        .setFixedSize(392, 48).setPadding(0, 12, 0, 0).setBackgroundColor("#203342");
    const apply = () => {
        if (selected) select(selected);
    };
    const onEnter = event => {
        if (!event.repeat) apply();
    };
    scene.input.keyboard.on("keydown-ENTER", onEnter);
    confirm.once("destroy", () => scene.input.keyboard.off("keydown-ENTER", onEnter));
    bind(confirm, apply).disableInteractive();
    choices.forEach((up, i) => {
        const x = cx + (i - (choices.length - 1) / 2) * 300;
        const parent = basic.find(item => item.key === up.parent);
        const n = counts[up.key] || 0;
        const max = maxLevel(up);
        const accent = parent ? 0xffcd72 : 0x89c6ef;
        const ink = parent ? GOLD : "#a7d9ff";
        const plate = fixed(scene.add.graphics(), 200);
        const draw = hover => {
            const chosen = selected === up;
            const edge = chosen ? 0xffda89 : accent;
            plate.clear();
            if (chosen || hover || parent) {
                plate.lineStyle(8, edge, chosen ? 0.36 : hover ? 0.22 : 0.07)
                    .strokeRoundedRect(x - 139, 265, 278, 326, 10);
            }
            plate.fillStyle(parent ? 0x28231e : 0x10212f).fillRoundedRect(x - 138, 266, 276, 324, 9);
            plate.lineStyle(chosen ? 4 : hover ? 2 : 1, edge, chosen || hover || parent ? 1 : 0.62)
                .strokeRoundedRect(x - 138, 266, 276, 324, 9);
            plate.fillStyle(edge, chosen || hover ? 0.18 : 0.08).fillRect(x - 137, 310, 274, 72);
            plate.fillStyle(edge).fillRect(x - 30, 265, 60, 3);
            if (chosen) {
                plate.fillCircle(x + 114, 289, 12);
                plate.lineStyle(3, 0x10212f).lineBetween(x + 108, 289, x + 112, 293)
                    .lineBetween(x + 112, 293, x + 120, 285);
            }
            drawIcon(plate, x, 346, up.key, edge);
            for (let j = 0; j < max; j++) {
                const start = x - max * 26 / 2 + 2 + 26 * j;
                plate.fillStyle(accent, j <= n ? 1 : 0.18).fillRect(start, 460, 22, 5);
            }
        };
        draw(false);
        label(x, 289, parent ? "★ 상위  ·  " + parent.name : "기본 스킬", 15, ink);
        label(x, 409, up.name, 25);
        label(x, 440, `Lv.${n}  →  Lv.${n + 1}`, 15, ink);
        const effect = parent ? up.summary(n + 1, loadout) : up.cardText ? up.cardText(n, scene.m_player.skills.value("pierce")) :
            `+${Math.round(up.pct * 100)}%\n누적 +${cumulativePercent(up.pct, n + 1)}%`;
        label(x, 508, effect, 16);
        let hint = n + 1 === max ? "최대 레벨 도달" : parent ? (n ? "상위 스킬 강화" : "선택 시 계열 확정") : "기본 스킬 강화";
        if (!full && n < UNLOCK_AT && hasAdvanced(up.key)) {
            hint = n + 1 === UNLOCK_AT ? "★ 선택 시 상위 스킬 해금" : "Lv.3에 상위 스킬 해금";
        }
        label(x, 562, hint, 14, hint.startsWith("★") ? GOLD : ink);
        const area = fixed(scene.add.zone(x, 428, 276, 324), 202);
        cards.push(draw);
        bind(area, () => {
            selected = up;
            for (const redraw of cards) redraw(false);
            confirm.setText(`${up.name} Lv.${n + 1}   ·   확정  (Enter)`)
                .setColor("#10202b").setBackgroundColor(GOLD).setInteractive();
        }).on("pointerover", () => draw(true)).on("pointerout", () => draw(false));
    });
    label(cx, 634, `상위 스킬   ${owned.length} / ${BRANCH_LIMIT}     ·     ` +
        (owned.map(up => up.name).join("   ·   ") || "아직 선택한 상위 스킬이 없습니다"), 16, SILVER);
    return ui;
}

export function showSkillSummary(scene) {
    const { cx, label, fixed, ui } = overlay(scene);
    const counts = scene.m_player.m_upgradeCounts;
    const owned = branches(counts);
    const g = fixed(scene.add.graphics(), 200);
    g.fillStyle(0x0b1823, 0.98).fillRoundedRect(cx - 437, 92, 874, 585, 12);
    g.lineStyle(1, 0x49606d).strokeRoundedRect(cx - 437, 92, 874, 585, 12);
    label(cx, 146, "일시정지", 32);
    const left = cx - 399, right = cx + 16;
    label(left, 208, "기본 스킬", 19, "#a7d9ff", 0);
    label(right, 208, `상위 스킬    ${owned.length} / ${BRANCH_LIMIT}`, 19, GOLD, 0);
    basicUpgrades(scene.m_player.vehicle.loadout).forEach((up, i) => {
        const n = counts[up.key] || 0, y = 252 + i * 38;
        const color = n ? WHITE : "#708898";
        const effect = up.key === "subPierce" ? `${scene.m_player.skills.value("pierce") || 10}% · ${n}마리`
            : up.summary ? up.summary(n) : `+${cumulativePercent(up.pct, n)}%`;
        g.fillStyle(0x152936).fillRect(left, y - 17, 382, 34);
        label(left + 12, y, up.name, 16, color, 0);
        label(left + 160, y, `Lv.${n} / ${maxLevel(up)}`, 15, color, 0);
        label(left + 366, y, n ? effect : "—", up.key === "splashRadius" ? 13 : 15, color, 1);
    });
    for (let i = 0; i < BRANCH_LIMIT; i++) {
        const up = owned[i], y = 235 + i * 84;
        g.fillStyle(up ? 0x302a21 : 0x14232d).fillRect(right, y, 386, 80);
        if (!up) {
            label(right + 193, y + 40, "빈 슬롯", 15, "#708898");
            continue;
        }
        const n = counts[up.key];
        label(right + 14, y + 19, up.name + "   Lv." + n, 17, GOLD, 0);
        label(right + 14, y + 52, up.summary(n, scene.m_player.vehicle.loadout), 14, WHITE, 0);
    }
    const resume = label(cx, 621, "   계속하기  (ESC)   ", 18, "#10202b").setPadding(12, 10).setBackgroundColor(GOLD);
    bind(resume, () => scene.resumeGame());
    return ui;
}
