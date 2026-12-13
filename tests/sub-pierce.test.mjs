import test from "node:test";
import assert from "node:assert/strict";
import { UPGRADE_DATA, rollSubPierce } from "../src/upgrades/UpgradeData.js";

test("보조무기 관통은 습득 전에는 발동하지 않고 강화해도 확률은 10%다", () => {
    assert.equal(rollSubPierce(0, 0), 0);
    for (const level of [1, 2, 3, 10]) {
        assert.equal(rollSubPierce(level, 0.09999), level);
        assert.equal(rollSubPierce(level, 0.10), 0);
        assert.equal(rollSubPierce(level, 0.99), 0);
    }
});

test("관통 카드에는 다음 강화 수치, 일시정지 화면에는 현재 관통 수가 표시된다", () => {
    const card = UPGRADE_DATA.find(up => up.key === "subPierce");
    let level = 0;
    const player = { upgradeSubPierce() { level++; } };
    assert.match(card.cardText(level), /0 → 1마리/);
    card.apply(player);
    assert.match(card.cardText(level), /1 → 2마리/);
    card.apply(player);
    assert.equal(card.summary(level), "10% 확률로 2마리 관통");
});
