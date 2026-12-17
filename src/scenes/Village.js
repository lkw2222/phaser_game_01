import VillageRoutes from "../utils/VillageRoutes";
import { createAtmosphere } from "../environment/VillageAtmosphere";
import ObstacleHighlight from "../effects/ObstacleHighlight";

export function worldDepth(footY) {
    return 10 + footY / 1024;
}

// Leave clear approaches to the houses and shops on each road.
const roadsideLamps = new Map([
    [512, [130, 554, 1100, 1782, 2310, 2672]],
    [1536, [130, 554, 1056, 1782, 2200, 2672]],
    [2560, [130, 650, 970, 1782, 2200, 2672]]
]);
const roads = Array.from(roadsideLamps.keys());
const lanes = [736, 1696, 2608];
export function onRoad(x, y) {
    return roads.some(road => Math.abs(y - road) <= 62)
        || lanes.some(lane => Math.abs(x - lane) <= 48);
}

// Each address marks the front edge of the building's footprint.
const buildings = [
    ["red-house", 324, 420], ["market", 944, 420], ["blue-house", 1392, 420],
    ["blue-house", 2144, 420], ["red-house", 2848, 420],
    ["blue-house", 500, 822], ["red-house", 1896, 824],
    ["market", 368, 1444], ["blue-house", 1230, 1444], ["market", 1912, 1444],
    ["red-house", 2376, 1444], ["red-house", 1372, 1836], ["blue-house", 2824, 1840],
    ["red-house", 496, 2468], ["blue-house", 1136, 2468], ["market", 2000, 2468],
    ["blue-house", 2380, 2468], ["red-house", 2820, 2468], ["blue-house", 1490, 2848]
];

// 도로, 자갈 갓길·마당, 논밭 순으로 미끄러짐이 커진다.
export function surfaceSlide(x, y) {
    if (onRoad(x, y)) return 0.7;
    if (roads.some(road => Math.abs(y - road) <= 76) || lanes.some(lane => Math.abs(x - lane) <= 62)) return 1;
    for (const [, bx, by] of buildings) {
        if (Math.abs(x - bx) > 122) continue;
        const road = roads.find(r => Math.abs(r - by) < 340);
        if (y >= Math.min(by - 104, road) && y <= Math.max(by + 24, road)) return 1;
    }
    return 1.3;
}

// Bake gravel, worn road markings and yards once, at two world pixels per texel.
function drawGround(scene, width, height) {
    if (!scene.textures.exists("village-ground")) {
        const texture = scene.textures.createCanvas("village-ground", width / 2, height / 2);
        const ctx = texture.getContext();
        const rng = new Phaser.Math.RandomDataGenerator(["autumn"]);
        ctx.scale(0.5, 0.5);
        const fields = scene.textures.get("paddies").getSourceImage();
        for (let x = 0; x < width; x += fields.width) {
            for (let y = 0; y < height; y += fields.height) {
                ctx.drawImage(fields, x, y);
            }
        }
        ctx.fillStyle = "rgba(39,48,34,0.23)";
        ctx.fillRect(0, 0, width, height);
        // 논밭만 살짝 톤을 낮춰 이동을 막는 구조물과 분리한다.
        ctx.fillStyle = "rgba(109,103,83,0.09)";
        ctx.fillRect(0, 0, width, height);

        function gravel(x, y, w, h, color) {
            ctx.fillStyle = color;
            ctx.fillRect(x, y, w, h);
            for (let i = 0; i < w * h / 28; i++) {
                ctx.fillStyle = rng.pick(["#34291e22", "#fff1bd20", "#21282918"]);
                ctx.fillRect(rng.between(x, x + w), rng.between(y, y + h), rng.between(2, 6), 2);
            }
        }

        for (const [, x, y] of buildings) {
            const road = roads.find(r => Math.abs(r - y) < 340);
            const top = Math.min(y - 104, road);
            const bottom = Math.max(y + 24, road);
            gravel(x - 122, top, 244, bottom - top, "#b69b6c");
            for (const side of [-1, 1]) {
                for (let v = top; v < bottom; v += 2) {
                    ctx.fillStyle = rng.pick(["#827749", "#aa9260", "#93854a"]);
                    ctx.fillRect(x + side * 122 - rng.between(0, 8), v, rng.between(6, 16), 4);
                }
            }
        }

        function roadStrip(length, halfWidth, crossings) {
            gravel(0, -halfWidth - 14, length, 2 * halfWidth + 28, "#a28b61");
            gravel(0, -halfWidth, length, 2 * halfWidth, "#666662");
            for (const side of [-1, 1]) {
                for (let x = 0; x < length; x += 4) {
                    ctx.fillStyle = rng.pick(["#797447", "#b39f6a", "#93834b"]);
                    ctx.fillRect(x, side * (halfWidth + 14) - rng.between(0, 7), 6, rng.between(4, 12));
                }
                ctx.fillStyle = "#e3d8b5";
                ctx.fillRect(0, side * (halfWidth - 6), length, 2);
            }
            for (const x of crossings) {
                gravel(x - 48, -80, 96, 160, "#666662");
                ctx.fillStyle = "#d8d4bc";
                for (let i = -48; i < 48; i += 14) {
                    ctx.fillRect(x + 64, i, 22, 7);
                }
                ctx.fillRect(x + 96, -54, 3, 50);
            }
            ctx.fillStyle = "#e8ba57";
            for (let x = 12; x < length; x += 60) {
                if (crossings.every(c => x + 30 < c - 54 || x > c + 100)) ctx.fillRect(x, -2, 30, 4);
            }
        }
        for (const x of lanes) {
            ctx.save();
            ctx.translate(x, 0);
            ctx.rotate(Math.PI / 2);
            roadStrip(height, 48, []);
            ctx.restore();
        }
        for (const y of roads) {
            ctx.save();
            ctx.translate(0, y);
            roadStrip(width, 62, lanes);
            ctx.restore();
        }
        texture.refresh();
    }
    scene.add.image(0, 0, "village-ground").setOrigin(0).setScale(2).setDepth(-2);
}

export function createVillage(scene, width, height) {
    drawGround(scene, width, height);
    const obstacles = scene.physics.add.staticGroup();
    const footprints = [];
    const scenery = [];
    const highlights = [];
    const lamps = [];
    function place(key, x, y) {
        // 기둥은 연석 중앙 10×6px만 막는다. 물리 충돌과 경로, 강조선이 같은 경계를 쓴다.
        const pole = key === "pole" || key === "streetlamp";
        const w = pole ? 10 : key === "market" ? 156 : 194;
        const h = pole ? 6 : 78;
        const image = scene.add.image(x, y, key).setOrigin(0.5, 1).setDepth(worldDepth(y));
        scenery.push(image);
        const zone = scene.add.zone(x, y - h / 2, w, h);
        zone.isPost = pole;
        obstacles.add(zone);
        const rect = new Phaser.Geom.Rectangle(x - w / 2, y - h, w, h);
        footprints.push(rect);
        if (key === "pole") image.setDisplaySize(48, 178);
        if (key === "streetlamp") {
            // The foot is nine pixels from the left edge of the sprite.
            image.setOrigin(9 / image.width, 1);
            lamps.push({ x: x + 37, y: y - 12, bulbY: y - 143 });
        }
        zone.highlight = new ObstacleHighlight(scene, image, rect, pole);
        highlights.push(zone.highlight);
        scene.add.ellipse(x, y - (pole ? 2 : 28),
            pole ? 20 : w + 28, pole ? 8 : h - 8, 0x111a32, 0.36).setDepth(1);
    }
    for (const [key, x, y] of buildings) {
        place(key, x, y);
    }
    const wires = scene.add.graphics().setDepth(15);
    wires.lineStyle(1.2, 0x29241f, 0.58);
    for (const [road, positions] of roadsideLamps) {
        for (const x of positions) {
            place("streetlamp", x, road - 70);
        }
        const y = road + 82;
        let previous = -220;
        for (let x = 108; x < width + 328; x += 328) {
            if (lanes.some(lane => Math.abs(x - lane) < 72)) continue;
            if (x < width) place("pole", x, y);
            for (const dy of [0, 20]) {
                const top = y - 162 + dy;
                const cable = new Phaser.Curves.QuadraticBezier(
                    new Phaser.Math.Vector2(previous, top),
                    new Phaser.Math.Vector2((previous + x) / 2, top + 26),
                    new Phaser.Math.Vector2(x, top)
                );
                cable.draw(wires, 28);
            }
            previous = x;
        }
    }
    for (const lane of lanes) {
        for (const y of [180, 840, 1180, 1864, 2204, 2888]) {
            place("streetlamp", lane - 64, y);
        }
    }
    createAtmosphere(scene, scenery, width, height, onRoad);
    const updateObstacles = (time, delta) => {
        if (scene.m_isPaused || scene.m_isGameOver) return;
        for (const highlight of highlights) highlight.update(scene, delta);
    };
    scene.events.on("postupdate", updateObstacles);
    scene.events.once("shutdown", () => scene.events.off("postupdate", updateObstacles));
    return { obstacles, lamps, roads, routes: new VillageRoutes(width, height, footprints) };
}
