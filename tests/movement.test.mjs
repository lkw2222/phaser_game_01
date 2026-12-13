import test from "node:test";
import assert from "node:assert/strict";
import { shouldStopOnContact } from "../src/units/Movement.js";
import { UPGRADE_DATA, cumulativePercent } from "../src/upgrades/UpgradeData.js";

const free = { up: false, down: false, left: false, right: false };

test("벽을 따라 스치는 움직임은 유지하고 정면 충돌은 멈춘다", () => {
    for (const sign of [-1, 1]) {
        const wallX = { ...free, [sign < 0 ? "left" : "right"]: true };
        const wallY = { ...free, [sign < 0 ? "up" : "down"]: true };
        assert.equal(shouldStopOnContact(wallX, { x: sign * 20, y: 90 }), false);
        assert.equal(shouldStopOnContact(wallY, { x: 90, y: sign * 20 }), false);
        assert.equal(shouldStopOnContact(wallX, { x: sign * 90, y: 20 }), true);
        assert.equal(shouldStopOnContact(wallY, { x: 20, y: sign * 90 }), true);
    }
});

test("모서리에서 멈춘 뒤 후진으로 빠져나갈 수 있다", () => {
    const corner = { ...free, up: true, left: true };
    assert.equal(shouldStopOnContact(corner, { x: -30, y: -80 }), true);
    assert.equal(shouldStopOnContact(corner, { x: 15, y: 40 }), false);
});

test("이동과 선회 속도는 같은 카드로 강화하고 두 번 선택 시 21%로 표시한다", () => {
    const card = UPGRADE_DATA.find(up => up.key === "moveSpeed");
    assert.match(card.name, /선회/);
    const bonuses = [];
    const player = { upgradeMoveSpeed: pct => bonuses.push(pct) };
    card.apply(player);
    card.apply(player);
    assert.deepEqual(bonuses, [0.10, 0.10]);
    assert.equal(cumulativePercent(card.pct, 2), 21);
});
