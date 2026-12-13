import { test } from "node:test";
import assert from "node:assert/strict";
import { SMOKE_MS, SMOKE_RADIUS, SmokeStatus } from "../src/items/Smoke.js";
import { SHOP_DATA } from "../src/shop/ShopData.js";
import ItemSlots from "../src/items/ItemSlots.js";
import SmokeFields from "../src/effects/SmokeFields.js";

const center = { x: 0, y: 0 };
const field = type => ({ ...center, type, remaining: SMOKE_MS });

function markerScene(enemies) {
    const marks = {
        dots: 0,
        setDepth() { return this; },
        clear() { this.dots = 0; return this; },
        fillStyle() { return this; },
        fillRoundedRect() {},
        fillRect() { this.dots++; }
    };
    return new SmokeFields({
        add: { graphics: () => marks },
        m_enemies: { getChildren: () => enemies }
    });
}

for (const type of ["veil", "confuse"]) {
    test(`${type} 연막이 만료된 프레임에 적 상태 갱신 전이라도 점 세 개를 지운다`, () => {
        const cloud = { ...field(type), remaining: 1, ground: { destroy() {} }, puffs: [] };
        const enemy = { ...center, active: true, visible: true, m_canHit: true, height: 40, smoke: { control: cloud } };
        const smoke = markerScene([enemy]);
        smoke.fields.push(cloud);
        smoke.refreshMarks();
        assert.equal(smoke.marks.dots, 3);
        smoke.update(16);
        assert.equal(smoke.fields.length, 0);
        assert.equal(smoke.marks.dots, 0);
        assert.equal(smoke.hasMarks, false);
    });
}

test("처치로 일시정지해도 살아 있는 적의 표시만 남는다", () => {
    const enemy = { ...center, active: true, visible: true, m_canHit: true, height: 40, smoke: { control: field("veil") } };
    const other = { ...enemy, x: 75 };
    const smoke = markerScene([enemy, other]);
    smoke.refreshMarks();
    assert.equal(smoke.marks.dots, 6);
    enemy.m_canHit = false;
    smoke.refreshMarks();
    assert.equal(smoke.marks.dots, 3);
    other.active = false;
    smoke.refreshMarks();
    assert.equal(smoke.marks.dots, 0);
});

test("여섯 가지 연막을 슬롯에 보관하고 사용 시점의 위치에 전개한다", () => {
    const slots = new ItemSlots();
    const items = SHOP_DATA.filter(i => i.smoke);
    const used = [];
    const player = { x: 0, scene: { smoke: { deploy(type, at) {
        used.push([type, at.x]);
        return true;
    } } } };
    items.forEach(i => { assert.equal(i.price, 200); slots.store(i); });
    player.x = 170;
    items.forEach((_, index) => assert.ok(slots.use(index, player)));
    assert.deepEqual(used, ["veil", "confuse", "frost", "poison", "fire", "lure"].map(t => [t, 170]));
    assert.ok(slots.items.every(i => !i));
});

test("감속은 중첩되지 않고 이동 제어는 가장 최근의 연막이 우선한다", () => {
    const status = new SmokeStatus();
    const fields = ["veil", "frost", "frost", "confuse", "lure"].map(field);
    for (const name of ["lure", "confuse", "veil"]) {
        status.update(fields, { x: SMOKE_RADIUS, y: 0 }, 16);
        assert.equal(status.slowed, true);
        assert.equal(status.control.type, name);
        fields.pop();
    }
    status.update(fields, { x: SMOKE_RADIUS + 1, y: 0 }, 16);
    assert.equal(status.slowed, false);
    assert.equal(status.control, null);
});

test("독성은 겹쳐도 초당 20 피해를 주고 범위 밖에서는 즉시 중단된다", () => {
    const status = new SmokeStatus();
    const fields = [field("poison"), field("poison")];
    assert.equal(status.update(fields, center, 1250), 20);
    assert.equal(status.update(fields, { x: 201, y: 0 }, 600), 0);
    assert.equal(status.update(fields, center, 250), 0);
    fields.forEach(f => f.remaining = 249);
    assert.equal(status.update(fields, center, 900), 0);
});

test("소이 피해는 독성과 동시에 적용되고 이탈 뒤 정확히 3초만 지속된다", () => {
    const status = new SmokeStatus();
    const fields = [field("fire"), field("poison")];
    assert.equal(status.update(fields, center, 1000), 32);
    assert.equal(status.update([], center, 2999), 30);
    assert.equal(status.update([], center, 120), 6);
    assert.equal(status.update([], center, 1000), 0);
    assert.equal(status.burnMs, 0);
});

test("프레임 속도에 관계없이 6초 노출과 남은 화상 피해를 끝까지 적용한다", () => {
    for (const fps of [30, 48, 60, 90, 120, 144, 240]) {
        const delta = 1000 / fps;
        for (const [type, expected] of [["fire", 108], ["poison", 120]]) {
            const status = new SmokeStatus();
            const cloud = field(type);
            let damage = 0;
            for (let i = 0; i < fps * 10; i++) {
                damage += status.update(cloud.remaining > 0 ? [cloud] : [], center, delta);
                cloud.remaining -= delta;
            }
            assert.equal(damage, expected, type + " " + fps + "fps");
        }
    }
});
