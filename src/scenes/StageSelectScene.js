import SelectionScene from "./SelectionScene";
import { STAGES, stageById } from "../stages/StageData";

export class StageSelectScene extends SelectionScene {
    constructor() {
        super("StageSelectScene");
    }

    create({ stageId }) {
        this.prepareMenu();
        this.add.image(0, 0, "stage-sky").setOrigin(0).setScale(2);
        this.showTitle();
        const cx = this.cameras.main.centerX;
        this.label(cx, 146, "스테이지 선택", 22, "#ffda8c");
        this.showChoices(STAGES, STAGES.indexOf(stageById(stageId)),
            { top: 194, cardWidth: 420, cardHeight: 422, action: "전차 선택" },
            stage => this.openScene("VehicleSelectScene", { stageId: stage.id }));
        this.label(cx, 668, "←   →    스테이지 이동          Enter    선택", 17, "#c2d6df");
    }

    drawContent(x, top, stage, index) {
        this.add.image(x, top + 4, stage.preview).setOrigin(0.5, 0).setScale(2);
        this.add.rectangle(x - 148, top + 31, 96, 30, 0x071421, 0.9);
        this.label(x - 148, top + 31, "STAGE  " + String(index + 1).padStart(2, "0"), 14, "#ffda8c");
        this.label(x, top + 266, stage.name, 29, "#fff6df");
        this.label(x, top + 304, stage.description, 17, "#d7e4ed");
        this.label(x, top + 337, `${stage.width} × ${stage.height}`, 15, "#aac4d3");
    }
}
