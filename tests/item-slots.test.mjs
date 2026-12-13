import test from "node:test";
import assert from "node:assert/strict";
import ItemSlots, { slotIndex } from "../src/items/ItemSlots.js";
import { SHOP_DATA } from "../src/shop/ShopData.js";

const hp = SHOP_DATA.find(item => item.key === "hp");
const ammo = SHOP_DATA.find(item => item.key === "ammo");

test("상단 숫자키 1~9, 0을 순서대로 연결하고 숫자 패드와 반복 입력은 무시한다", () => {
    for (let i = 0; i < 10; i++) {
        const digit = (i + 1) % 10;
        assert.equal(slotIndex({ code: "Digit" + digit }), i);
        assert.equal(slotIndex({ code: "Numpad" + digit }), -1);
        assert.equal(slotIndex({ code: "Digit" + digit, repeat: true }), -1);
    }
    assert.equal(slotIndex({ code: "KeyB" }), -1);
    assert.equal(slotIndex({ code: "Digit1", ctrlKey: true }), -1);
});

test("10칸을 채우면 보관이 거절되고 사용한 자리만 다시 채운다", () => {
    const slots = new ItemSlots();
    for (let i = 0; i < 10; i++) assert.equal(slots.store(hp), i);
    assert.equal(slots.store(ammo), -1);
    const player = { m_hp: 90, m_maxHp: 150 };
    assert.equal(slots.use(4, player), true);
    assert.equal(player.m_hp, 135);
    assert.equal(slots.use(4, player), false);
    assert.equal(slots.store(ammo), 4);
    assert.equal(slots.items[4], ammo);
    assert.equal(slots.items[9], hp);
    assert.equal(new ItemSlots().firstEmpty, 0);
});

test("회복이나 충전 효과가 없으면 보관한 아이템을 소모하지 않는다", () => {
    const slots = new ItemSlots();
    slots.store(hp);
    slots.store(ammo);
    const player = {
        m_hp: 150, m_maxHp: 150,
        refillMainAmmo: () => false,
        refillSubAmmo: () => false
    };
    assert.equal(slots.use(0, player), false);
    assert.equal(slots.use(1, player), false);
    assert.deepEqual(slots.items.slice(0, 2), [hp, ammo]);
    player.refillSubAmmo = () => true;
    assert.equal(slots.use(1, player), true);
    assert.equal(slots.items[1], null);
    player.m_isDead = true;
    player.m_hp = 0;
    assert.equal(slots.use(0, player), false);
    assert.equal(slots.items[0], hp);
});
