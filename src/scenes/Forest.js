import { worldDepth } from "./Village";
import { createAtmosphere } from "../environment/VillageAtmosphere";
import { createObstacleLayer } from "../environment/ObstacleLayer";
import { drawForestGround } from "../environment/ForestGround";
import { createForestMist, createForestSunlight } from "../environment/ForestAtmosphere";
import { createForestWind, forestWind } from "../environment/ForestWind";
import ForestAmbience from "../audio/ForestAmbience";
import ForestAlert from "../effects/ForestAlert";
import { drawPowerLines, showRadioTower, towerLights } from "../environment/ForestTowers";
import { EXIT_ROADS, inClearing, onTrail, surfaceSlide } from "../stages/ForestLayout";
import { FOREST_OBSTACLES } from "../stages/ForestObstacles";
import VillageRoutes from "../utils/VillageRoutes";

function forestStand(width, height) {
    const rng = new Phaser.Math.RandomDataGenerator(["relay-woods"]);
    const trees = [];
    // 소나무 군락 사이에 활엽수와 수풀이 자랄 틈을 둔다.
    for (let row = 0; row < height + 100; row += 88) {
        for (let col = 0; col < width + 70; col += 96) {
            const x = col + rng.between(-32, 32), y = row + rng.between(-28, 28);
            if (inClearing(x, y, 36) || onTrail(x, y, 42)) continue;
            const cluster = Math.sin(x / 131 + y / 174) + Math.cos(y / 122 - x / 94);
            if (rng.frac() > 0.68 + 0.22 * cluster) continue;
            const name = cluster > 0.35
                ? rng.pick(["fir", "fir", "cedar", "pine"])
                : rng.pick(["pine", "fir", "elm", "elm", "oak", "maple"]);
            trees.push({ x, y, name });
        }
    }
    // 통과 가능한 나무가 장애물의 밑동이나 민가 앞마당을 가리지 않게 비운다.
    return trees.filter(tree => !FOREST_OBSTACLES.some(({ x, y, width, height }) =>
        Math.abs(tree.x - x) < width / 2 + 76 && tree.y > y - height - 22 && tree.y < y + 196
    ));
}

// 나무마다 적 전체를 훑지 않도록 보이는 지상 적만 가로 위치에 따라 분류한다.
const STRIP = 128;
function softenScenery(scene, objects, strips, delta) {
    const view = scene.cameras.main.worldView;
    const player = scene.m_player;
    for (const strip of strips) strip.length = 0;
    for (const enemy of scene.m_enemies.getChildren()) {
        if (enemy.visible && !enemy.stats.flying) strips[Math.floor(enemy.x / STRIP)]?.push(enemy);
    }
    for (const image of objects) {
        const { x, y, width, height } = image;
        if (x < view.left - width || x > view.right + width || y < view.top || y > view.bottom + height) continue;
        let opacity = 1;
        if (player.y <= y && player.y > y - height - 36 && Math.abs(player.x - x) < width * 0.5 + 30) {
            opacity = 0.2;
        } else {
            const half = width * 0.44 + 12;
            const first = Math.max(0, Math.floor((x - half) / STRIP));
            const last = Math.min(strips.length - 1, Math.floor((x + half) / STRIP));
            for (let i = first; i <= last && opacity === 1; i++) {
                for (const enemy of strips[i]) {
                    if (enemy.depth < image.depth && Math.abs(enemy.x - x) < half && enemy.y > y - height - 18) {
                        opacity = 0.35;
                        break;
                    }
                }
            }
        }
        if (image.alpha !== opacity) {
            const step = delta / 140;
            image.setAlpha(Phaser.Math.Clamp(opacity, image.alpha - step, image.alpha + step));
        }
    }
}

// 시야 마스크 위에 작은 빛점만 그려 주변의 적이나 아이템을 밝히지 않는다.
function fireflies(scene, trees) {
    const rng = new Phaser.Math.RandomDataGenerator(["relay-fireflies"]);
    const lights = [];
    for (const tree of trees) {
        if (rng.frac() > 0.19) continue;
        for (let i = 0; i < 3; i++) {
            lights.push({
                x: tree.x + rng.between(-90, 90), y: tree.y + rng.between(-100, 40),
                phase: rng.frac() * Math.PI * 2, rate: rng.realInRange(1.1, 2.5)
            });
        }
    }
    const glow = scene.add.graphics().setDepth(27);
    return () => {
        glow.clear();
        const { ms, lamp } = scene.dayNight;
        if (!lamp) return;
        const view = scene.cameras.main.worldView;
        for (const { x, y, phase, rate } of lights) {
            if (x < view.left - 50 || x > view.right + 50 || y < view.top - 40 || y > view.bottom + 40) continue;
            const t = ms * 0.001 * rate + phase;
            const alpha = lamp * Math.max(0, Math.sin(t)) ** 2;
            if (alpha < 0.04) continue;
            const px = Math.round(x + 23 * Math.sin(t * 0.55)), py = Math.round(y + 12 * Math.cos(t * 0.84));
            glow.fillStyle(0x70ff99, 0.05 * alpha).fillCircle(px, py, 13);
            glow.fillStyle(0x9dff83, 0.14 * alpha).fillCircle(px, py, 6);
            glow.fillStyle(0xe4ff9b, 0.9 * alpha).fillRect(px - 1, py - 1, 3, 3);
        }
    };
}

export function createForest(scene, width, height) {
    const stand = forestStand(width, height);
    drawForestGround(scene, width, height, stand);
    const trees = stand.map(({ x, y, name }) =>
        scene.add.image(x, y, "forest-" + name).setOrigin(0.5, 1).setDepth(worldDepth(y)));
    // 장식용 나무만 흔들어 장애물 윤곽과 충돌 위치를 고정한다.
    const updateWind = createForestWind(scene, trees);
    const layer = createObstacleLayer(scene);
    const scenery = [...trees];
    const towers = [];
    for (const { x, y, width: w, height: h, name, kind } of FOREST_OBSTACLES) {
        const image = scene.add.image(x, y, "forest-" + name).setOrigin(0.5, 1).setDepth(worldDepth(y));
        const tower = kind === "radio" || kind === "pylon";
        layer.add(image, w, h, { trunk: kind === "tree", tower });
        if (tower) towers.push(image);
        if (kind === "tree") trees.push(image);
        scene.add.ellipse(x, y - h * 0.35, w + 22, h * 0.82, 0x101b2b, 0.45).setDepth(1);
        scenery.push(image);
    }
    createAtmosphere(scene, scenery);
    const drawMist = createForestMist(scene, width, height, scenery);
    const updateSunlight = createForestSunlight(scene, trees);
    const drawFireflies = fireflies(scene, trees);
    const tallScenery = [...trees, ...towers];
    const strips = Array.from({ length: Math.ceil(width / STRIP) }, () => []);
    drawPowerLines(scene, width);
    const updateLights = towerLights(scene, towers);
    const ambience = new ForestAmbience(scene, towers);
    const alert = new ForestAlert(scene, ambience.sounds.alert);
    scene.events.once("create", () => showRadioTower(scene));

    const update = (time, delta) => {
        const wind = forestWind(scene.waves.elapsedMs);
        ambience.update(delta, wind);
        alert.update(delta);
        if (scene.m_isPaused || scene.m_isGameOver) return;
        softenScenery(scene, tallScenery, strips, delta);
        updateWind(wind, scene.dayNight);
        updateSunlight(scene.dayNight, wind);
        updateLights();
        drawFireflies();
    };
    scene.events.on("postupdate", update);
    scene.events.once("shutdown", () => scene.events.off("postupdate", update));

    return {
        obstacles: layer.obstacles, lamps: [], roads: EXIT_ROADS, drawMist,
        onRoad: onTrail, isPaved: () => false, surfaceSlide,
        routes: new VillageRoutes(width, height, layer.footprints)
    };
}
