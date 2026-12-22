import test from "node:test";
import assert from "node:assert/strict";
import { pickSupply, restoreHealth, refillAllAmmo } from "../src/items/Supplies.js";
import { SHOP_DATA } from "../src/shop/ShopData.js";
import SupplyDrops from "../src/items/SupplyDrops.js";
import ItemSlots from "../src/items/ItemSlots.js";

test("탄약 2%, 체력 1%, 연막과 유인기 각 0.2%, 네이팜 0.1%, 포격 0.3%, AC-130 0.05% 중 하나만 드롭한다", () => {
    const counts = {};
    for (let i = 0; i < 10000; i++) {
        const key = pickSupply(i / 10000) ?? "none";
        counts[key] = (counts[key] ?? 0) + 1;
    }
    assert.deepEqual(counts, {
        ammo: 200, hp: 100, "smoke-veil": 20, "smoke-fire": 20,
        decoy: 20, napalm: 10, artillery: 30, gunship: 5, none: 9595
    });
    assert.equal(pickSupply(0.02), "hp");
    assert.equal(pickSupply(0.03), "smoke-veil");
    assert.equal(pickSupply(0.034), "decoy");
    assert.equal(pickSupply(0.036), "napalm");
    assert.equal(pickSupply(0.037), "artillery");
    assert.equal(pickSupply(0.040), "gunship");
    assert.equal(pickSupply(0.0405), null);
});

test("연막탄과 전술 지원 아이템은 즉시 발동하지 않고 상점과 같은 아이템으로 빈칸에 들어간다", () => {
    const slots = new ItemSlots();
    const drops = new SupplyDrops({ itemBar: slots });
    drops.showMessage = () => {};
    const items = SHOP_DATA.filter(item => item.smoke || item.targeted);
    for (const item of items) assert.equal(drops.collect(item.key), true);
    assert.deepEqual(slots.items.slice(0, items.length), items);
});

function groundDrops() {
    const slots = new ItemSlots();
    const sprite = () => ({
        setDepth() { return this; },
        setAlpha(alpha) { this.alpha = alpha; },
        destroy() { this.destroyed = true; }
    });
    const drops = new SupplyDrops({
        textures: { exists: () => true }, add: { image: sprite, ellipse: sprite },
        itemBar: slots, m_player: { x: 0, y: 0 },
        village: { routes: { clear: () => true } }, nightLighting: { visibilityAt: () => 1 }
    });
    const messages = [];
    drops.showMessage = message => messages.push(message);
    return { drops, slots, messages };
}

test("드롭마다 25초 후 깜박이고 30초에 아이콘과 그림자가 함께 사라진다", () => {
    const { drops } = groundDrops();
    drops.drop(100, 0, 0);
    drops.update(10000);
    drops.drop(200, 0, 0.02);
    const [ammo, hp] = drops.items;
    drops.update(15000);
    assert.equal(ammo.icon.alpha, 1);
    drops.update(250);
    assert.ok(ammo.icon.alpha > 0 && ammo.icon.alpha < 0.5);
    assert.equal(ammo.shadow.alpha, ammo.icon.alpha * 0.55);
    assert.equal(hp.icon.alpha, 1);
    drops.update(250);
    assert.equal(ammo.icon.alpha, 1);
    drops.update(4499);
    assert.ok(ammo.icon.alpha < 0.01 && drops.items.has(ammo));
    drops.update(1);
    assert.ok(ammo.icon.destroyed && ammo.shadow.destroyed);
    assert.deepEqual([...drops.items], [hp]);
    drops.scene.nightLighting.visibilityAt = () => 0;
    drops.update(9999);
    assert.equal(hp.icon.alpha, 0);
    drops.update(16);
    assert.equal(drops.items.size, 0);
});

test("만료 직전까지 획득할 수 있고 만료된 드롭은 슬롯에 들어가지 않는다", () => {
    const { drops, slots, messages } = groundDrops();
    drops.drop(100, 0, 0.040);
    drops.drop(200, 0, 0.03);
    drops.update(29998);
    drops.scene.m_player.x = 100;
    drops.update(1);
    drops.scene.m_player.x = 200;
    drops.update(1);
    assert.equal(drops.items.size, 0);
    assert.equal(slots.items[0].key, "gunship");
    assert.equal(slots.items[1], null);
    assert.equal(messages.length, 1);
});

test("공중에서 떨어진 아이템은 장애물 밑동을 벗어나 전차로 회수할 수 있다", () => {
    const { drops, slots } = groundDrops();
    const rect = { left: 60, right: 140, top: 60, bottom: 100 };
    const routes = drops.scene.village.routes;
    routes.candidates = () => [rect];
    routes.clear = p => p.y < rect.top || p.y > rect.bottom || p.x < rect.left || p.x > rect.right;
    drops.drop(100, 96, 0.040);
    const [item] = drops.items;
    assert.deepEqual([item.x, item.y], [100, 115]);
    Object.assign(drops.scene.m_player, { x: 100, y: 126 });
    drops.update(16);
    assert.equal(slots.items[0].key, "gunship");
});

test("빈칸이 없거나 벽에 가려진 아이템은 바닥에 남고 자리가 생기면 한 번만 획득한다", () => {
    const { drops, slots, messages } = groundDrops();
    slots.items.fill(SHOP_DATA[0]);
    drops.drop(10, 0, 0.037);
    drops.update(16);
    assert.equal(drops.items.size, 1);
    slots.items[9] = null;
    drops.scene.village.routes.clear = () => false;
    drops.update(16);
    assert.equal(drops.items.size, 1);
    drops.scene.village.routes.clear = () => true;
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
