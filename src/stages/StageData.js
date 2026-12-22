import { WAVES, FOREST_WAVES } from "../waves/WaveData.js";
import { BOSSES, FOREST_BOSSES } from "../enemies/BossData.js";

export const STAGES = [
    {
        id: "village", name: "시골 마을", preview: "stage-village",
        description: "논밭 사이로 이어진 마을 도로",
        width: 3072, height: 3072, spawn: { x: 1536, y: 1536 },
        terrain: "village", waves: WAVES, bosses: BOSSES, bossWarningMs: 5000
    },
    {
        id: "forest", name: "침묵의 송신소", preview: "stage-forest",
        description: "울창한 숲과 공터를 잇는 굽이진 흙길",
        width: 3456, height: 3456, spawn: { x: 1728, y: 2008 },
        terrain: "forest", waves: FOREST_WAVES, bosses: FOREST_BOSSES
    }
];

export function stageById(id) {
    return STAGES.find(stage => stage.id === id) ?? STAGES[0];
}
