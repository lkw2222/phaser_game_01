import test from "node:test";
import assert from "node:assert/strict";
import { EventEmitter } from "node:events";
import { showSkillMenu } from "../src/upgrades/SkillMenu.js";
import { UPGRADE_DATA } from "../src/upgrades/UpgradeData.js";

// 화면 그리기만 생략하고 실제 카드, 확정 버튼, 키보드의 이벤트 연결을 검사한다.
function widget() {
    const obj = new EventEmitter();
    for (const method of ["setScrollFactor", "setDepth", "setOrigin", "setFixedSize", "setPadding",
        "setBackgroundColor", "setColor", "setInteractive", "disableInteractive", "clear", "lineStyle",
        "strokeRoundedRect", "fillStyle", "fillRoundedRect", "fillRect", "fillCircle", "lineBetween"]) {
        obj[method] = () => obj;
    }
    obj.setText = text => { obj.text = text; return obj; };
    obj.click = (button = 0) => obj.emit("pointerdown", { button }, 0, 0, { stopPropagation() {} });
    return obj;
}

test("카드 연타는 선택만 바꾸며 레벨마다 새로 확정해야 한다", () => {
    const keyboard = new EventEmitter();
    const scene = {
        input: { keyboard }, cameras: { main: { width: 1024, height: 768 } },
        m_player: { m_upgradeCounts: {} },
        add: { text: widget, rectangle: widget, graphics: widget, zone: () => Object.assign(widget(), { card: true }) }
    };
    const selected = [];
    const enter = (repeat = false) => keyboard.emit("keydown-ENTER", { repeat });
    for (const level of [2, 3]) {
        const ui = showSkillMenu(scene, level, UPGRADE_DATA.slice(0, 3), up => {
            selected.push(up.key);
            for (const obj of ui) obj.emit("destroy");
        });
        const [first, second] = ui.filter(obj => obj.card);
        enter();
        first.click();
        first.click();
        second.click();
        first.click(2);
        const confirm = ui.find(obj => obj.text?.includes("확정"));
        assert.match(confirm.text, /공격 속도 Lv.1/);
        confirm.click(2);
        enter(true);
        assert.equal(selected.length, level - 2);
        if (level === 2) confirm.click();
        else enter();
        assert.equal(keyboard.listenerCount("keydown-ENTER"), 0);
    }
    assert.deepEqual(selected, ["fireRate", "fireRate"]);
});
