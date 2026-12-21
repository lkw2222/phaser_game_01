import { POWER_LINES } from "../stages/ForestObstacles.js";

// 각 단의 애자 끝까지 가로 거리와 지면에서의 높이. 케이블은 공중에만 그린다.
const INSULATORS = [[82, 272], [118, 218], [96, 164]];

export function drawPowerLines(scene, width) {
    const wires = scene.add.graphics().setDepth(15);
    for (const row of POWER_LINES) {
        const spans = [[-480, row[0][1]], ...row, [width + 480, row[row.length - 1][1]]];
        for (let i = 1; i < spans.length; i++) {
            const [x0, y0] = spans[i - 1], [x1, y1] = spans[i];
            for (const [arm, height] of INSULATORS) {
                const left = x0 + arm, right = x1 - arm;
                const sag = Math.min(64, (right - left) * 0.085);
                const y = t => y0 - height + (y1 - y0) * t + 4 * sag * t * (1 - t);
                wires.lineStyle(1.6, 0x101826, 0.75).beginPath().moveTo(left, y(0));
                for (let j = 1; j <= 32; j++) {
                    const t = j / 32;
                    wires.lineTo(left + (right - left) * t, y(t));
                }
                wires.strokePath();
                if (height === INSULATORS[0][1]) {
                    const x = (left + right) / 2, cy = y(0.5);
                    wires.fillStyle(0x38282b).fillCircle(x, cy, 6);
                    wires.fillStyle(0xdf6429).fillCircle(x, cy - 1, 5);
                    wires.fillStyle(0xffce78).fillRect(x, cy - 4, 3, 2);
                }
            }
        }
    }
}

function lightTexture(scene, key, colors) {
    if (scene.textures.exists(key)) return;
    const texture = scene.textures.createCanvas(key, 128, 128);
    const ctx = texture.getContext();
    const glow = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
    for (const [stop, color] of colors) glow.addColorStop(stop, color);
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, 128, 128);
    texture.refresh();
}

// 송신탑 작업등에서 퍼져 나와 흙바닥에 맺히는 빛. 한 장을 좌우로 반전해 쓴다.
function workBeam(scene) {
    const key = "relay-floodlight";
    if (scene.textures.exists(key)) return key;
    const texture = scene.textures.createCanvas(key, 160, 160);
    const ctx = texture.getContext();
    const cone = ctx.createLinearGradient(0, 0, 0, 130);
    cone.addColorStop(0, "#fff9ca98");
    cone.addColorStop(0.4, "#ffcd6b4a");
    cone.addColorStop(1, "#eb8a1500");
    ctx.fillStyle = cone;
    for (let i = 0; i < 10; i++) {
        ctx.globalAlpha = 0.1;
        ctx.beginPath();
        ctx.moveTo(27, 0);
        ctx.lineTo(36, 0);
        ctx.lineTo(157 - i * 4, 130);
        ctx.lineTo(i * 4, 130);
        ctx.fill();
    }
    ctx.globalAlpha = 1;
    ctx.translate(72, 109);
    ctx.scale(1, 0.54);
    const pool = ctx.createRadialGradient(0, 0, 3, 0, 0, 72);
    pool.addColorStop(0, "#ffde8b68");
    pool.addColorStop(1, "#fca03600");
    ctx.fillStyle = pool;
    ctx.fillRect(-72, -72, 144, 144);
    texture.refresh();
    return key;
}

// 광원은 어둠 위에 철골과 함께 표시한다. 지상의 적을 드러내는 가로등 시야와 분리한다.
export function towerLights(scene, towers) {
    lightTexture(scene, "tower-red", [
        [0, "#fffcee"], [0.042, "#ffcead"], [0.09, "#ff3925f5"], [0.22, "#ff171491"],
        [0.55, "#ef151438"], [1, "#e1001000"]
    ]);
    lightTexture(scene, "tower-amber", [
        [0, "#fff9c9"], [0.08, "#ffe4a4ef"], [0.26, "#ffaf4d86"], [1, "#ff852000"]
    ]);
    lightTexture(scene, "pylon-blue", [
        [0, "#efffff"], [0.07, "#cbfeff"], [0.25, "#59ceff93"], [1, "#5475ff00"]
    ]);
    const beam = workBeam(scene);
    const arcs = scene.add.graphics().setDepth(27);
    const lights = towers.map(tower => {
        const radio = tower.texture.key === "forest-radio-tower";
        const top = tower.y - tower.height;
        const glow = (x, y, size, key = "tower-red") =>
            scene.add.image(tower.x + x, top + y, key).setDisplaySize(size, size).setDepth(27);
        const strobes = [glow(1, radio ? 11 : 7, radio ? 138 : 76)];
        const workLights = [], contacts = [];
        const flare = glow(1, radio ? 11 : 7, 1).setDisplaySize(radio ? 246 : 138, 11);
        if (radio) {
            for (const side of [-1, 1]) {
                strobes.push(glow(side * 38 + 1, 149, 82), glow(side * 70 + 1, 287, 88));
                workLights.push(glow(side * 86 + 1, 412, 98, "tower-amber"));
                workLights.push(scene.add.image(tower.x + side * 86 + 1, top + 412, beam)
                    .setOrigin(side === 1 ? 0.2 : 0.8, 0).setFlipX(side < 0).setDepth(26.6));
            }
        } else {
            for (const side of [-1, 1]) {
                contacts.push(glow(side * 82, tower.height - 272, 54, "pylon-blue"));
            }
        }
        // 전차가 기초에 붙어도 철골의 반사광이 차체 위로 덧그려지지 않도록 하단을 분리한다.
        const reflection = (y, height) => scene.add.image(tower.x, tower.y, tower.texture.key)
            .setOrigin(0.5, 1).setDepth(26.5).setBlendMode(Phaser.BlendModes.ADD)
            .setCrop(0, y, tower.width, height);
        const split = tower.height - (radio ? 92 : 56);
        const steel = reflection(0, split);
        const base = reflection(split, tower.height - split);
        return { tower, steel, base, strobes, workLights, radio, contacts, flare };
    });

    return () => {
        const { lamp, ms } = scene.dayNight;
        arcs.clear();
        for (const { tower, steel, base, strobes, workLights, radio, contacts, flare } of lights) {
            const strength = lamp * tower.alpha;
            const phase = ms - (radio ? 0 : tower.x * 0.63);
            steel.setAlpha(strength * (radio ? 0.34 : 0.16));
            base.setAlpha(steel.alpha * (1 - scene.nightLighting.visibilityAt(tower)));
            for (const [i, light] of strobes.entries()) {
                const beat = Math.max(0, Math.cos((phase - Math.ceil(i / 2) * 175) * Math.PI / 1050)) ** 4;
                light.setAlpha(strength * (0.16 + 0.84 * beat));
            }
            flare.setAlpha(strobes[0].alpha ** 2 * 0.83);
            for (const light of workLights) light.setAlpha(strength * 0.94);
            for (const [i, contact] of contacts.entries()) {
                const beat = Math.max(0, Math.cos((phase + i * 3100) * Math.PI / 3700)) ** 42;
                const power = strength * beat;
                contact.setAlpha(power);
                if (power < 0.08 || !scene.cameras.main.worldView.contains(contact.x, contact.y)) continue;
                const { x, y } = contact;
                const jitter = Math.sin(Math.floor(ms / 55) * 38) * 4;
                for (const width of [4, 1]) {
                    arcs.lineStyle(width, width === 1 ? 0xe5ffff : 0x5698ff, power / width)
                        .beginPath().moveTo(x, y).lineTo(x + jitter + 3, y - 9)
                        .lineTo(x + jitter - 4, y - 13).lineTo(x, y - 23).strokePath();
                }
            }
        }
    };
}

// 출발 지점에서 송신탑이 잘리지 않도록 첫 적이 등장하기 전에 전차로 시점을 당긴다.
export function showRadioTower(scene) {
    const camera = scene.cameras.main;
    const player = scene.m_player;
    const offset = 296;
    camera.centerOn(player.x, player.y - offset).setFollowOffset(0, offset).setZoom(0.67);
    const approach = () => {
        if (scene.m_isPaused || scene.m_isGameOver) return;
        const t = Phaser.Math.SmoothStep(scene.waves.elapsedMs, 520, 1720);
        if (!scene.gunship.active) camera.setFollowOffset(0, offset * (1 - t)).setZoom(0.67 + 0.33 * t);
        if (t === 1 || scene.gunship.active) scene.events.off("postupdate", approach);
    };
    scene.events.on("postupdate", approach);
    scene.events.once("shutdown", () => scene.events.off("postupdate", approach));
}
