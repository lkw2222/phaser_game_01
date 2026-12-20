import { Scene } from "phaser";
import { WEAPON_DATA } from "../weapons/Weapon";
import { VEHICLES } from "../units/Vehicles";

const gold = 0xffd37c;
const cardWidth = 394, cardHeight = 184, top = 474;

export class VehicleSelectScene extends Scene {
    constructor() {
        super("VehicleSelectScene");
    }

    create() {
        const music = this.registry.get("soundtrack");
        music.setQuiet(false);
        music.play("ready");
        music.prepare("night");
        const controls = document.getElementById("controls");
        controls.hidden = true;
        this.events.once("shutdown", () => { controls.hidden = false; });
        this.input.mouse.disableContextMenu();
        const preview = this.add.image(0, 0, "patton-deploy").setOrigin(0).setScale(2);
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
        // 전조등과 논 위의 반딧불에만 움직임을 더한다.
        const light = this.add.circle(672, 298, 5, 0xfff7d1);
        this.tweens.add({ targets: light, alpha: 0.3, duration: 1550, yoyo: true, repeat: -1 });
        for (let i = 0; i < 20; i++) {
            const x = (i * 137) % 1024, y = 350 + i * 29 % 118;
            const spark = this.add.rectangle(x, y, 3, 3, gold).setAlpha(0);
            this.tweens.add({
                targets: spark, x: x + 26, y: y - 40, alpha: { from: 0, to: 0.85 },
                delay: i * 130, duration: 1700 + i * 173 % 1400, ease: "Sine.easeInOut", yoyo: true, repeat: -1
            });
        }

        if (this.sound.locked && this.sound.context) {
            const hint = this.label(cx, 700, "배경을 클릭하면 음악이 재생됩니다", 16, "#b6ced9");
            const hide = () => hint.destroy();
            this.sound.once("unlocked", hide);
            this.events.once("shutdown", () => this.sound.off("unlocked", hide));
        }

        let starting = false, selected = 0;
        const deploy = vehicle => {
            if (starting) return;
            starting = true;
            this.scene.start("PlayingScene", { vehicle });
        };
        const select = index => {
            selected = index;
            preview.setTexture(VEHICLES[index].id + "-deploy");
            cards.forEach((draw, i) => draw(i === index));
        };
        const cards = VEHICLES.map((vehicle, i) => {
            const x = cx + (i - (VEHICLES.length - 1) / 2) * (cardWidth + 24);
            return this.drawCard(x, vehicle, () => select(i), () => deploy(vehicle));
        });
        select(0);
        this.input.keyboard.on("keydown-LEFT", () => select(0));
        this.input.keyboard.on("keydown-RIGHT", () => select(1));
        this.input.keyboard.on("keydown-ENTER", event => {
            if (!event.repeat) deploy(VEHICLES[selected]);
        });
    }

    label(x, y, text, size, color) {
        return this.add.text(x, y, text, {
            fontFamily: "sans-serif", fontStyle: "bold", fontSize: size + "px", color
        }).setOrigin(0.5);
    }

    drawCard(x, { name, loadout }, select, launch) {
        const left = x - cardWidth / 2, actionY = top + cardHeight - 58;
        const g = this.add.graphics();
        const { hp, speed, main, sub } = loadout;
        this.label(x, top + 31, name, 30, "#fff6df");
        this.label(x, top + 66, `HP ${hp}    ·    기동력 ${speed}%`, 16, "#b6ced9");
        const weapons = main === "m242" ? ["M242 부시마스터", "TOW"] : ["주포", "기관총"];
        this.label(x, top + 97, `${weapons[0]} ${WEAPON_DATA[main].maxAmmo}발    ·    ${weapons[1]} ${WEAPON_DATA[sub].maxAmmo}발`, 16, "#d7e4ed");
        const action = this.label(x, actionY + 29, "출격", 23, "#0b1a25");
        const enter = this.label(x + 35, actionY + 29, "Enter", 15, "#172733");
        const area = this.add.zone(x, top + cardHeight / 2, cardWidth, cardHeight)
            .setInteractive({ useHandCursor: true });
        area.on("pointerover", select);
        area.on("pointerdown", pointer => {
            if (pointer.button === 0) launch();
        });
        return active => {
            g.clear();
            g.fillStyle(active ? 0x1b3040 : 0x10202b)
                .fillRoundedRect(left, top, cardWidth, cardHeight, 7);
            g.fillStyle(active ? gold : 0x283e4d)
                .fillRoundedRect(left, actionY, cardWidth, 58, { tl: 0, tr: 0, bl: 7, br: 7 });
            g.lineStyle(active ? 2 : 1, active ? gold : 0x496171)
                .strokeRoundedRect(left, top, cardWidth, cardHeight, 7);
            action.setX(active ? x - 35 : x).setColor(active ? "#0b1a25" : "#e3edf0");
            enter.setVisible(active);
            if (active) g.lineStyle(1, 0x0b1a25, 0.65).strokeRoundedRect(x + 6, actionY + 15, 58, 28, 4);
        };
    }
}
