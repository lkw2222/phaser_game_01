import ItemSlots, { SLOT_KEYS, slotIndex } from "./ItemSlots.js";
import { itemIcon } from "./ItemIcon.js";

export default class ItemBar {
    constructor(scene) {
        this.scene = scene;
        this.slots = new ItemSlots();
        const { width, height } = scene.cameras.main;
        const y = height - 43;
        const bar = scene.add.container(width / 2, y).setScrollFactor(0).setDepth(100);
        this.cells = [...SLOT_KEYS].map((key, index) => {
            const x = (index - (SLOT_KEYS.length - 1) / 2) * 52;
            const frame = scene.add.rectangle(x, 0, 46, 46, 0x0b1821, 0.8)
                .setStrokeStyle(2, 0x61727a, 0.85);
            const icon = scene.add.image(x, -3, "__WHITE").setVisible(false);
            const cap = scene.add.rectangle(x, 21, 20, 18, 0x0b1821).setStrokeStyle(1, 0x61727a);
            const digit = scene.add.text(x, 21, key, {
                fontFamily: "monospace", fontSize: "14px", fontStyle: "bold", color: "#d6e0db"
            }).setOrigin(0.5);
            const flash = scene.add.rectangle(x, 0, 46, 46).setAlpha(0);
            bar.add([frame, icon, cap, digit, flash]);
            return { frame, icon, cap, digit, flash };
        });

        scene.input.keyboard.on("keydown", event => {
            if (scene.m_isPaused || scene.m_isGameOver) return;
            const index = slotIndex(event);
            if (index !== -1) this.use(index);
        });
    }

    store(item) {
        const index = this.slots.store(item);
        if (index !== -1) this.refresh(index);
        return index;
    }

    use(index, point) {
        const scene = this.scene;
        const player = scene.m_player;
        const before = player.m_hp;
        const item = this.slots.items[index];
        if (item?.targeted && !point) {
            if (item.key === "gunship" && scene.gunship.active) {
                scene.supplies.showMessage(`${item.name} 진행 중`, item.color);
                return;
            }
            scene.artillery.aim(target => this.use(index, target), item);
            return;
        }
        const used = this.slots.use(index, player, point);
        if (used) {
            this.refresh(index);
            if (item.smoke) scene.supplies.showMessage(item.name, item.color);
            else if (!item.targeted) scene.supplies.notify(item.key, player.m_hp - before);
        }
        const { flash } = this.cells[index];
        scene.tweens.killTweensOf(flash);
        flash.setFillStyle(used ? 0x78ffcb : item ? 0xff9565 : 0xc5d3d6).setAlpha(0.5);
        scene.tweens.add({ targets: flash, alpha: 0, duration: 240 });
    }

    refresh(index) {
        const { frame, icon, cap, digit } = this.cells[index];
        const item = this.slots.items[index];
        const color = item ? 0xf5c76c : 0x61727a;
        frame.setStrokeStyle(2, color, item ? 1 : 0.85);
        cap.setStrokeStyle(1, color);
        digit.setColor(item ? "#ffda85" : "#d6e0db");
        icon.setVisible(Boolean(item));
        if (item) icon.setTexture(itemIcon(this.scene, item)).setDisplaySize(56, 56);
    }
}
