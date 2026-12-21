import SelectionScene from "./SelectionScene";
import { WEAPON_DATA } from "../weapons/Weapon";
import { VEHICLES } from "../units/Vehicles";
import { stageById } from "../stages/StageData";

export class VehicleSelectScene extends SelectionScene {
    constructor() {
        super("VehicleSelectScene");
    }

    create({ stageId }) {
        this.prepareMenu();
        const stage = stageById(stageId);
        const preview = this.add.image(0, 0, "patton-deploy").setOrigin(0).setScale(2);
        const cx = this.cameras.main.centerX;
        this.showTitle();
        // 전조등과 논 위의 반딧불에만 움직임을 더한다.
        const light = this.add.circle(672, 298, 5, 0xfff7d1);
        this.tweens.add({ targets: light, alpha: 0.3, duration: 1550, yoyo: true, repeat: -1 });
        for (let i = 0; i < 20; i++) {
            const x = (i * 137) % 1024, y = 350 + i * 29 % 118;
            const spark = this.add.rectangle(x, y, 3, 3, 0xffd37c).setAlpha(0);
            this.tweens.add({
                targets: spark, x: x + 26, y: y - 40, alpha: { from: 0, to: 0.85 },
                delay: i * 130, duration: 1700 + i * 173 % 1400, ease: "Sine.easeInOut", yoyo: true, repeat: -1
            });
        }

        this.label(cx, 143, stage.name, 21, "#ffda8c").setShadow(0, 2, "#06111e", 3);
        const back = () => this.openScene("StageSelectScene", { stageId: stage.id });
        const link = this.label(cx, 708, "‹  스테이지 선택으로 돌아가기   [Esc]", 17, "#b6ced9")
            .setPadding(14, 10).setInteractive({ useHandCursor: true });
        link.on("pointerover", () => link.setColor("#ffd37c"));
        link.on("pointerout", () => link.setColor("#b6ced9"));
        link.on("pointerdown", pointer => { if (pointer.button === 0) back(); });
        this.input.keyboard.on("keydown-ESC", back);
        this.showChoices(VEHICLES, 0, { top: 474, cardWidth: 394, cardHeight: 184, action: "출격" },
            vehicle => this.openScene("PlayingScene", { stageId: stage.id, vehicle }),
            vehicle => preview.setTexture(vehicle.id + "-deploy"));
    }

    drawContent(x, top, { name, loadout }) {
        const { hp, speed, main, sub } = loadout;
        this.label(x, top + 31, name, 30, "#fff6df");
        this.label(x, top + 66, `HP ${hp}    ·    기동력 ${speed}%`, 16, "#b6ced9");
        const weapons = main === "m242" ? ["M242 부시마스터", "TOW"] : ["주포", "기관총"];
        this.label(x, top + 97, `${weapons[0]} ${WEAPON_DATA[main].maxAmmo}발    ·    ${weapons[1]} ${WEAPON_DATA[sub].maxAmmo}발`, 16, "#d7e4ed");
    }
}
