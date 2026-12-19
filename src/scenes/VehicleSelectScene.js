import { Scene } from "phaser";
import { WEAPON_DATA } from "../weapons/Weapon";

// 출격 사양이 없는 차량은 표시만 하고 입력을 연결하지 않는다.
const vehicles = [
    { name: "M48 패튼", loadout: { hp: 150, main: "cannon", sub: "machinegun" } },
    { name: "M2 브래들리", loadout: null }
];
const gold = 0xffd37c;
const cardWidth = 394, cardHeight = 166, top = 492;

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
        this.add.image(0, 0, "patton-deploy").setOrigin(0).setScale(2);
        const cx = this.cameras.main.centerX;
        this.label(cx, 85, "전차 선택", 46, "#fff6df").setShadow(0, 3, "#06111e", 2);
        const trim = this.add.graphics();
        for (const sign of [-1, 1]) {
            trim.lineStyle(2, gold, 0.5).lineBetween(cx + sign * 138, 85, cx + sign * 218, 85);
            for (let i = 0; i < 3; i++) {
                const x = cx + sign * (116 + 8 * i);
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

        let starting = false;
        const deploy = vehicle => {
            if (starting || !vehicle.loadout) return;
            starting = true;
            this.scene.start("PlayingScene", { vehicle });
        };
        vehicles.forEach((vehicle, i) => {
            const x = cx + (i - (vehicles.length - 1) / 2) * (cardWidth + 24);
            this.drawCard(x, vehicle, () => deploy(vehicle));
        });
        this.input.keyboard.on("keydown-ENTER", event => {
            if (!event.repeat) deploy(vehicles[0]);
        });
    }

    label(x, y, text, size, color) {
        return this.add.text(x, y, text, {
            fontFamily: "sans-serif", fontStyle: "bold", fontSize: size + "px", color
        }).setOrigin(0.5);
    }

    drawCard(x, { name, loadout }, launch) {
        const left = x - cardWidth / 2, actionY = top + 108;
        const g = this.add.graphics();
        const paint = hover => {
            const accent = hover ? 0xffe8aa : gold;
            g.clear();
            g.fillStyle(loadout ? (hover ? 0x24394a : 0x182b39) : 0x10202b)
                .fillRoundedRect(left, top, cardWidth, cardHeight, 7);
            g.fillStyle(loadout ? accent : 0x20313c)
                .fillRoundedRect(left, actionY, cardWidth, 58, { tl: 0, tr: 0, bl: 7, br: 7 });
            g.lineStyle(loadout ? 2 : 1, loadout ? accent : 0x354b59)
                .strokeRoundedRect(left, top, cardWidth, cardHeight, 7);
        };
        paint(false);
        if (!loadout) {
            this.label(x, top + 54, name, 30, "#93a6b0");
            const lock = 0xa3b4bd;
            g.lineStyle(3, lock).strokeRoundedRect(x - 48, actionY + 18, 12, 15, 6);
            g.fillStyle(lock).fillRoundedRect(x - 52, actionY + 26, 20, 14, 2);
            g.fillStyle(0x20313c).fillRect(x - 43, actionY + 30, 3, 6);
            this.label(x + 13, actionY + 29, "준비중", 21, "#a3b4bd");
            return;
        }
        this.label(x, top + 36, name, 32, "#fff6df");
        const { hp, main, sub } = loadout;
        this.label(x, top + 78, `HP ${hp}    ·    주포 ${WEAPON_DATA[main].maxAmmo}발    ·    보조 ${WEAPON_DATA[sub].maxAmmo}발`, 16, "#b6ced9");
        this.label(x - 35, actionY + 29, "출격", 24, "#0b1a25");
        this.add.graphics().lineStyle(1, 0x0b1a25, 0.65).strokeRoundedRect(x + 6, actionY + 15, 58, 28, 4);
        this.label(x + 35, actionY + 29, "Enter", 15, "#172733");
        const area = this.add.zone(x, top + cardHeight / 2, cardWidth, cardHeight)
            .setInteractive({ useHandCursor: true });
        area.on("pointerover", () => paint(true));
        area.on("pointerout", () => paint(false));
        area.on("pointerdown", pointer => {
            if (pointer.button === 0) launch();
        });
    }
}
