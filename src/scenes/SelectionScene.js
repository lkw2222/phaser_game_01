import { Scene } from "phaser";

const gold = 0xffd37c;

export default class SelectionScene extends Scene {
    prepareMenu() {
        this.leaving = false;
        const music = this.registry.get("soundtrack");
        music.setQuiet(false);
        music.play("ready");
        music.prepare("night");
        const controls = document.getElementById("controls");
        controls.hidden = true;
        this.events.once("shutdown", () => { controls.hidden = false; });
        this.input.mouse.disableContextMenu();
    }

    showTitle() {
        const cx = this.cameras.main.centerX;
        const title = this.label(cx, 85, document.title, 46, "#fff6df").setShadow(0, 3, "#06111e", 2);
        const margin = Math.ceil(title.width / 2) + 20;
        const trim = this.add.graphics();
        for (const sign of [-1, 1]) {
            const edge = cx + sign * margin;
            trim.lineStyle(2, gold, 0.5).lineBetween(edge + sign * 22, 85, edge + sign * 102, 85);
            for (let i = 0; i < 3; i++) {
                const x = edge + sign * 8 * i;
                trim.lineStyle(4, gold, 1 - i * 0.25).lineBetween(x - 3, 91, x + 3, 79);
            }
        }

        if (this.sound.locked && this.sound.context) {
            const hint = this.label(cx, 745, "배경을 클릭하면 음악이 재생됩니다", 15, "#b6ced9");
            const hide = () => hint.destroy();
            this.sound.once("unlocked", hide);
            this.events.once("shutdown", () => this.sound.off("unlocked", hide));
        }
    }

    openScene(key, data) {
        if (this.leaving) return;
        this.leaving = true;
        this.scene.start(key, data);
    }

    showChoices(items, initial, layout, confirm, preview) {
        const { top, cardWidth, cardHeight, action } = layout;
        const cx = this.cameras.main.centerX;
        let selected = -1;
        const select = index => {
            if (index === selected || this.leaving) return;
            selected = index;
            preview?.(items[index]);
            cards.forEach((draw, i) => draw(i === index));
        };
        const cards = items.map((item, i) => {
            const x = cx + (i - (items.length - 1) / 2) * (cardWidth + 24);
            const left = x - cardWidth / 2, actionY = top + cardHeight - 58;
            const g = this.add.graphics();
            this.drawContent(x, top, item, i);
            const caption = this.label(x, actionY + 29, action, 22, "#0b1a25");
            const badgeX = x + Math.round(caption.width / 2) + 8;
            const enter = this.label(badgeX, actionY + 29, "Enter", 15, "#172733");
            const area = this.add.zone(x, top + cardHeight / 2, cardWidth, cardHeight)
                .setInteractive({ useHandCursor: true });
            // 돌아왔을 때 멈춰 있는 포인터가 이전 선택을 덮어쓰지 않도록 한다.
            area.on("pointermove", () => select(i));
            area.on("pointerdown", pointer => {
                if (pointer.button === 0) confirm(item);
            });
            return active => {
                g.clear();
                g.fillStyle(active ? 0x1b3040 : 0x10202b)
                    .fillRoundedRect(left, top, cardWidth, cardHeight, 7);
                g.fillStyle(active ? gold : 0x283e4d)
                    .fillRoundedRect(left, actionY, cardWidth, 58, { tl: 0, tr: 0, bl: 7, br: 7 });
                g.lineStyle(active ? 2 : 1, active ? gold : 0x496171)
                    .strokeRoundedRect(left, top, cardWidth, cardHeight, 7);
                caption.setX(active ? x - 35 : x).setColor(active ? "#0b1a25" : "#e3edf0");
                enter.setVisible(active);
                if (active) g.lineStyle(1, 0x0b1a25, 0.65).strokeRoundedRect(badgeX - 29, actionY + 15, 58, 28, 4);
            };
        });
        select(initial);
        this.input.keyboard.on("keydown-LEFT", () => select(Math.max(0, selected - 1)));
        this.input.keyboard.on("keydown-RIGHT", () => select(Math.min(items.length - 1, selected + 1)));
        this.input.keyboard.on("keydown-ENTER", event => {
            if (!event.repeat) confirm(items[selected]);
        });
    }

    label(x, y, text, size, color) {
        return this.add.text(x, y, text, {
            fontFamily: "sans-serif", fontStyle: "bold", fontSize: size + "px", color
        }).setOrigin(0.5);
    }
}
