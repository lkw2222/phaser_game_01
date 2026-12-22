import SelectionScene from "./SelectionScene";
import { WEAPON_DATA } from "../weapons/Weapon";
import { VEHICLES } from "../units/Vehicles";
import { STAGES } from "../stages/StageData";

export class VehicleSelectScene extends SelectionScene {
    constructor() {
        super("VehicleSelectScene");
    }

    create() {
        this.prepareMenu();
        const stage = STAGES[0];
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

        this.label(cx, 30, "STAGE 01   ·   " + stage.name, 18, "#ffda8c").setShadow(0, 2, "#06111e", 3);
        const hint = this.label(cx, 708, "", 17, "#b6ced9");
        this.showChoices(VEHICLES, 0, { top: 456, cardWidth: 300, cardHeight: 208, action: "출격" },
            vehicle => this.openScene("PlayingScene", { stageId: stage.id, vehicle }),
            vehicle => {
                preview.setTexture(vehicle.id + "-deploy");
                const steering = vehicle.loadout.wheeled ? "          주행 중에만 방향 전환" : "";
                hint.setText("←   →    전차 선택          Enter    출격" + steering);
            });
    }

    drawContent(x, top, { id, name, loadout }) {
        const { hp, speed, main, sub } = loadout;
        const models = { patton: "M48 패튼", bradley: "M2 브래들리", stryker: "M1128 스트라이커" };
        this.label(x, top + 25, models[id], 15, "#ffda8c");
        this.label(x, top + 58, name, 27, "#fff6df");
        this.label(x, top + 93, `HP ${hp}    ·    기동력 ${speed}%`, 16, "#b6ced9");
        const weapon = key => {
            const data = WEAPON_DATA[key];
            return `${data.menuLabel || data.label} ${data.maxAmmo}발`;
        };
        this.label(x, top + 121, `${weapon(main)}   ·   ${weapon(sub)}`, 15, "#d7e4ed");
    }
}
