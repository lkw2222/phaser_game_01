import { DROPS, pickSupply } from "./Supplies.js";
import { itemIcon } from "./ItemIcon.js";
import { SLOT_KEYS } from "./ItemSlots.js";

const PICKUP_RADIUS = 46;
const LIFETIME_MS = 30000;
const WARNING_MS = 5000;
const supplies = new Map(DROPS.map(drop => [drop.item.key, drop]));

function dropOpacity(remaining) {
    if (remaining >= WARNING_MS) return 1;
    // 마지막 5초는 초당 두 번 깜박이고, 끝 1초 동안 완전히 사라진다.
    const pulse = 0.65 + 0.35 * Math.cos((WARNING_MS - remaining) * 2 * Math.PI / 500);
    return pulse * Math.min(1, remaining / 1000);
}

export default class SupplyDrops {
    constructor(scene) {
        this.scene = scene;
        this.items = new Set();
        this.messages = new Set();
        this.elapsed = 0;
    }

    drop(x, y, roll) {
        const type = pickSupply(roll);
        if (!type) return;
        const scene = this.scene;
        // 비행 중 죽은 적의 보급품은 장애물 안에 남지 않게 가장 가까운 바깥쪽에 둔다.
        const routes = scene.village.routes;
        const point = { x, y };
        if (!routes.clear(point, point)) {
            const rect = routes.candidates(point, point)[0];
            const edges = [{ x: rect.left - 15, y }, { x: rect.right + 15, y },
                { x, y: rect.top - 15 }, { x, y: rect.bottom + 15 }];
            const distance = p => Math.abs(p.x - x) + Math.abs(p.y - y);
            const nearest = edges.sort((a, b) => distance(a) - distance(b)).find(p => routes.clear(p, p));
            if (nearest) ({ x, y } = nearest);
        }
        const icon = scene.add.image(x, y, itemIcon(scene, supplies.get(type).item)).setDepth(19);
        const shadow = scene.add.ellipse(x, y, 30, 9, 0x101923, 0.55).setDepth(3);
        this.items.add({ x, y, type, icon, shadow, expiresAt: this.elapsed + LIFETIME_MS });
    }

    update(delta) {
        const scene = this.scene;
        const player = scene.m_player;
        this.elapsed += delta;
        for (const item of this.items) {
            const { x, y, type, icon, shadow } = item;
            const remaining = item.expiresAt - this.elapsed;
            const dx = player.x - x, dy = player.y - y;
            const nearby = dx * dx + dy * dy <= PICKUP_RADIUS ** 2;
            if (remaining <= 0 || (nearby && scene.village.routes.clear(player, item) && this.collect(type))) {
                icon.destroy();
                shadow.destroy();
                this.items.delete(item);
                continue;
            }
            // 남겨 둔 상자가 전차의 진행 방향을 가리지 않게 한다.
            const light = Math.min(1, scene.nightLighting.visibilityAt(item) * 3);
            const alpha = light * dropOpacity(remaining);
            icon.setAlpha(nearby ? alpha * 0.35 : alpha);
            shadow.setAlpha(alpha * 0.55);
            if (light > 0) icon.y = y - 19 - 3 * Math.sin(this.elapsed / 260 + x);
        }
    }

    collect(type) {
        const { item, store } = supplies.get(type);
        if (store) {
            const index = this.scene.itemBar.store(item);
            if (index === -1) return false;
            this.showMessage(`[${SLOT_KEYS[index]}] ${item.name} 획득`, item.color);
            return true;
        }
        const player = this.scene.m_player;
        const before = player.m_hp;
        if (!item.apply(player)) return false;
        this.notify(type, player.m_hp - before);
        return true;
    }

    notify(type, restored) {
        const message = type === "hp" ? `HP +${restored}` : "탄약 전체 충전";
        this.showMessage(message, supplies.get(type).item.color);
    }

    showMessage(message, color) {
        const scene = this.scene;
        const player = scene.m_player;
        // 여러 상자를 동시에 주워도 먼저 뜬 안내가 새 안내와 겹치지 않게 한다.
        for (const earlier of this.messages) earlier.setOrigin(0.5, earlier.originY + 1);
        const text = scene.add.text(player.x, player.y - 58, message, {
            fontFamily: "sans-serif", fontSize: "18px", fontStyle: "bold",
            color, stroke: "#101923", strokeThickness: 4
        }).setOrigin(0.5, 1).setDepth(82);
        this.messages.add(text);
        scene.tweens.add({
            targets: text, y: text.y - 34, alpha: { value: 0, ease: "Cubic.easeIn" },
            duration: 1000, onComplete: () => {
                this.messages.delete(text);
                text.destroy();
            }
        });
    }
}
