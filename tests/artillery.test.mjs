import { test } from "node:test";
import assert from "node:assert/strict";
import { SHOP_DATA } from "../src/shop/ShopData.js";
import ItemSlots from "../src/items/ItemSlots.js";
import { planStrikes, Volley, damageArea, TARGET_RADIUS, IMPACT_RADIUS } from "../src/items/Artillery.js";

const center = { x: 650, y: 600 };
const bounds = { width: 3072, height: 3072 };

test("포격 요청은 범위를 확정할 때 한 번만 소모한다", () => {
    const slots = new ItemSlots();
    const calls = [];
    const player = { scene: { artillery: { start: point => calls.push(point) } } };
    const item = SHOP_DATA.find(item => item.key === "artillery");
    assert.equal(item.price, 500);
    slots.store(item);
    assert.equal(slots.use(0, player), false);
    assert.equal(slots.items[0], item);
    assert.equal(slots.use(0, player, center), true);
    assert.equal(slots.use(0, player, center), false);
    assert.deepEqual(calls, [center]);
});

test("지정한 원 안에 10발을 배치하고 지도 가장자리에서도 경계를 벗어나지 않는다", () => {
    for (const pos of [center, { x: 2, y: 8 }, { x: 3070, y: 3068 }]) {
        const points = planStrikes(pos, bounds, () => 0.5);
        assert.equal(points.length, 10);
        assert.equal(points[0].x, pos.x);
        assert.equal(points[0].y, pos.y);
        for (const { x, y } of points) {
            assert.ok(x >= 0 && y >= 0 && x <= bounds.width && y <= bounds.height);
            assert.ok(Math.hypot(x - pos.x, y - pos.y) <= TARGET_RADIUS);
        }
    }
});

test("발마다 낙하 후 폭발하고 긴 프레임에도 동시 폭발하지 않는다", () => {
    const volley = new Volley(planStrikes(center, bounds, () => 0.5));
    const events = [];
    const advance = delta => volley.advance(delta, () => events.push("fall"), () => events.push("hit"));
    advance(480);
    assert.deepEqual(events, ["fall"]);
    advance(4000);
    assert.deepEqual(events, ["fall", "hit"]);
    for (let i = 0; i < 600; i++) advance(16);
    assert.deepEqual(events, Array(10).fill(["fall", "hit"]).flat());
});

test("포격 원이 화면에 일부만 보여도 흔들고 모서리 바깥은 제외한다", () => {
    const volley = new Volley(planStrikes(center, bounds));
    const view = { x: 200, y: 200, width: 1024, height: 768 };
    assert.equal(volley.isVisible(view), true);
    view.x = center.x + TARGET_RADIUS - 1;
    assert.equal(volley.isVisible(view), true);
    view.x += 2;
    assert.equal(volley.isVisible(view), false);
    view.x = center.x + 120;
    view.y = center.y + 120;
    assert.equal(volley.isVisible(view), false);
    view.y = center.y + 100;
    assert.equal(volley.isVisible(view), true);
});

test("폭발마다 범위 안의 살아 있는 적에게만 100 피해를 주며 장애물을 통과하지 않는다", () => {
    const enemies = [0, IMPACT_RADIUS, IMPACT_RADIUS + 1, 30, 10].map(dx => ({
        x: center.x + dx, y: center.y, active: true, m_canHit: true, hp: 300,
        hit(source, damage) {
            assert.equal(source.m_isExplosive, true);
            this.hp -= damage;
        }
    }));
    enemies[3].m_canHit = false;
    const routes = { clear: (from, to) => to !== enemies[4] };
    damageArea(center, enemies, routes);
    assert.deepEqual(enemies.map(e => e.hp), [200, 200, 300, 300, 300]);
    damageArea(center, enemies, routes);
    assert.deepEqual(enemies.map(e => e.hp), [100, 100, 300, 300, 300]);
});
