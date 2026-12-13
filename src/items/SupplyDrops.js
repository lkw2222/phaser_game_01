import { DROPS, pickSupply } from "./Supplies.js";
import { itemIcon } from "./ItemIcon.js";
import { SLOT_KEYS } from "./ItemSlots.js";

const PICKUP_RADIUS = 46;
const supplies = new Map(DROPS.map(drop => [drop.item.key, drop]));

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
        const icon = scene.add.image(x, y, itemIcon(scene, supplies.get(type).item)).setDepth(19);
        const shadow = scene.add.ellipse(x, y, 30, 9, 0x101923, 0.55).setDepth(3);
        this.items.add({ x, y, type, icon, shadow });
    }

    update(delta) {
        const scene = this.scene;
        const player = scene.m_player;
        this.elapsed += delta;
        for (const item of this.items) {
            const { x, y, type, icon, shadow } = item;
            const dx = player.x - x, dy = player.y - y;
            const nearby = dx * dx + dy * dy <= PICKUP_RADIUS ** 2;
            if (nearby && scene.village.routes.clear(player, item) && this.collect(type)) {
                icon.destroy();
                shadow.destroy();
                this.items.delete(item);
                continue;
            }
            // 남겨 둔 상자가 전차의 진행 방향을 가리지 않게 한다.
            const light = Math.min(1, scene.nightLighting.visibilityAt(item) * 3);
            icon.setAlpha(nearby ? light * 0.35 : light);
            shadow.setAlpha(light * 0.55);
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
