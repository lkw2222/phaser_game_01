import test from "node:test";
import assert from "node:assert/strict";
import { pickSupply, restoreHealth, refillAllAmmo } from "../src/items/Supplies.js";
import { SHOP_DATA } from "../src/shop/ShopData.js";
import SupplyDrops from "../src/items/SupplyDrops.js";
import ItemSlots from "../src/items/ItemSlots.js";

test("탄약 2%, 체력 1%, 연막 각 0.2%, 포격 0.3%, AC-130 0.05% 중 하나만 드롭한다", () => {
    const counts = {};
    for (let i = 0; i < 10000; i++) {
        const key = pickSupply(i / 10000) ?? "none";
        counts[key] = (counts[key] ?? 0) + 1;
    }
    assert.deepEqual(counts, {
        ammo: 200, hp: 100, "smoke-veil": 20, "smoke-confuse": 20, "smoke-frost": 20,
        "smoke-poison": 20, "smoke-fire": 20, "smoke-lure": 20, artillery: 30, gunship: 5, none: 9545
    });
    assert.equal(pickSupply(0.02), "hp");
    assert.equal(pickSupply(0.03), "smoke-veil");
    assert.equal(pickSupply(0.042), "artillery");
    assert.equal(pickSupply(0.045), "gunship");
    assert.equal(pickSupply(0.0455), null);
});

test("연막과 포격 요청은 즉시 발동하지 않고 상점과 같은 아이템으로 빈칸에 들어간다", () => {
    const slots = new ItemSlots();
    const drops = new SupplyDrops({ itemBar: slots });
    drops.showMessage = () => {};
    const items = SHOP_DATA.filter(item => item.smoke || item.targeted);
    for (const item of items) assert.equal(drops.collect(item.key), true);
    assert.deepEqual(slots.items.slice(0, items.length), items);
});

test("빈칸이 없거나 벽에 가려진 아이템은 바닥에 남고 자리가 생기면 한 번만 획득한다", () => {
    const slots = new ItemSlots();
    slots.items.fill(SHOP_DATA[0]);
    let clear = true;
    const drops = new SupplyDrops({
        itemBar: slots, m_player: { x: 0, y: 0 },
        village: { routes: { clear: () => clear } }, nightLighting: { visibilityAt: () => 1 }
    });
    const messages = [];
    drops.showMessage = message => messages.push(message);
    const sprite = { setAlpha() {}, destroy() {} };
    drops.items.add({ type: "artillery", x: 10, y: 0, icon: sprite, shadow: sprite });
    drops.update(16);
    assert.equal(drops.items.size, 1);
    slots.items[9] = null;
    clear = false;
    drops.update(16);
    assert.equal(drops.items.size, 1);
    clear = true;
    drops.update(16);
    drops.update(16);
    assert.equal(drops.items.size, 0);
    assert.equal(slots.items[9].key, "artillery");
    assert.deepEqual(messages, ["[0] 포격 요청 획득"]);
});

test("회복 상자와 상점 모두 최대 HP의 30%를 반올림해 회복하고 최대치를 넘기지 않는다", () => {
    for (const heal of [restoreHealth, SHOP_DATA.find(item => item.key === "hp").apply]) {
        const player = { m_hp: 70, m_maxHp: 150 };
        assert.equal(heal(player), true);
        assert.equal(player.m_hp, 115);
        player.m_maxHp = 518;
        heal(player);
        assert.equal(player.m_hp, 270);
        player.m_hp = 515;
        assert.equal(heal(player), true);
        assert.equal(player.m_hp, 518);
        assert.equal(heal(player), false);
    }
});

test("상점과 드롭 상자는 두 탄약을 함께 채우고 둘 다 가득 찼을 때만 충전하지 않는다", () => {
    const ammo = SHOP_DATA.find(item => item.key === "ammo");
    assert.equal(ammo.apply, refillAllAmmo);
    for (const [main, sub] of [[0, 0], [0, 360], [36, 13], [36, 360]]) {
        const player = {
            main, sub,
            refillMainAmmo() {
                if (this.main === 36) return false;
                this.main = 36;
                return true;
            },
            refillSubAmmo() {
                if (this.sub === 360) return false;
                this.sub = 360;
                return true;
            }
        };
        assert.equal(ammo.apply(player), main < 36 || sub < 360);
        assert.equal(player.main, 36);
        assert.equal(player.sub, 360);
    }
});
