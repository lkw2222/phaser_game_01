import { createBeamStamp, headlightVisibility } from "./DriveLights";

const LAMP_RADIUS = 176;
const LAMP_ASPECT = 0.79;
const BLAST_RADIUS = 200;

// Hide distant health labels before they can give away an unlit zombie.
function falloff(distance) {
    return Phaser.Math.Clamp((0.93 - distance) / 0.32, 0, 1);
}

function enemyVisibility(enemy, player, lamps, blasts, light) {
    if (light.fullView === 1) return 1;
    const distance = Math.hypot(enemy.x - player.x, enemy.y - player.y) / light.radius;
    let visibility = falloff(distance);
    if (visibility === 1) return 1;
    if (light.lamp) {
        const beam = headlightVisibility(enemy.x - player.x, enemy.y - player.y, player.driveLights);
        visibility = Math.max(visibility, light.lamp * beam);
    }
    for (const lamp of lamps) {
        const dx = enemy.x - lamp.x;
        const dy = (enemy.y - lamp.y) / LAMP_ASPECT;
        if (Math.abs(dx) < LAMP_RADIUS && Math.abs(dy) < LAMP_RADIUS) {
            visibility = Math.max(visibility, light.lamp * falloff(Math.hypot(dx, dy) / LAMP_RADIUS));
        }
    }
    for (const blast of blasts) {
        const range = Math.hypot(enemy.x - blast.x, enemy.y - blast.y) / blast.radius;
        visibility = Math.max(visibility, light.blast * blast.intensity * falloff(range));
    }
    return visibility + (1 - visibility) * light.fullView;
}

function radial(ctx, x, y, radius, aspect, stops) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(1, aspect);
    const gradient = ctx.createRadialGradient(0, 0, 0, 0, 0, radius);
    for (const [offset, color] of stops) gradient.addColorStop(offset, color);
    ctx.fillStyle = gradient;
    ctx.fillRect(-radius, -radius, radius * 2, radius * 2);
    ctx.restore();
}

const sight = [[0, "#000"], [0.31, "#000e"], [0.62, "#0009"], [0.87, "#0002"], [1, "#0000"]];
const moonlight = [[0, "#80bfff15"], [0.58, "#609fed1a"], [1, "#589aec00"]];
const streetlight = [[0, "#000"], [0.26, "#000f"], [0.6, "#0009"], [1, "#0000"]];
const warmth = [[0, "#ffbc485a"], [0.48, "#ffad392d"], [1, "#ff9e2300"]];
const firelight = [[0, "#ffda7970"], [0.41, "#ff8c3240"], [1, "#ff621000"]];
const halo = [[0, "#fffde8"], [0.1, "#fff0adf5"], [0.25, "#ffbf5580"], [0.55, "#ffad3037"], [1, "#ff8a1300"]];

// 움직이는 광원은 같은 그라데이션을 크기와 위치만 바꿔 합성한다.
function gradientStamp(stops) {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 256;
    radial(canvas.getContext("2d"), 128, 128, 128, 1, stops);
    return (ctx, x, y, radius, aspect = 1) => {
        const h = radius * aspect;
        ctx.drawImage(canvas, x - radius, y - h, radius * 2, h * 2);
    };
}

function lightShaft(ctx, x, y, bulbY) {
    const beam = ctx.createLinearGradient(x, bulbY, x, y + 25);
    beam.addColorStop(0, "#fff3a959");
    beam.addColorStop(0.6, "#ffc1591b");
    beam.addColorStop(1, "#ffd57400");
    ctx.fillStyle = beam;
    ctx.beginPath();
    ctx.moveTo(x - 6, bulbY);
    ctx.lineTo(x + 6, bulbY);
    ctx.lineTo(x + 86, y + 25);
    ctx.lineTo(x - 86, y + 25);
    ctx.fill();
    radial(ctx, x, bulbY, 55, 0.88, halo);
    ctx.fillStyle = "#fffde8";
    ctx.fillRect(x - 6, bulbY - 2, 12, 4);
}

// 오른쪽 위에서 들어오는 빛. HUD 아래의 조명 레이어에만 적용한다.
function morningLight(ctx, width, height, light) {
    const { sun, sky } = light;
    const skyGlow = ctx.createLinearGradient(width, 0, width * 0.28, height);
    skyGlow.addColorStop(0, sky);
    skyGlow.addColorStop(0.55, sky + "61");
    skyGlow.addColorStop(1, sky + "00");
    ctx.globalAlpha = Math.min(0.42, (1 - light.blast) * 0.88);
    ctx.fillStyle = skyGlow;
    ctx.fillRect(0, 0, width, height);

    if (sun > 0) {
        ctx.globalAlpha = sun * sun;
        radial(ctx, width, -height * 0.16, width * 0.72, 0.85, [
            [0, "#fffac4cc"], [0.42, "#ffb95141"], [1, "#ff914500"]
        ]);
        // Soft-edged shafts follow the same diagonal as the projected shadows.
        ctx.save();
        ctx.transform(1, 0, -1.65, 1, 0, 0);
        for (const [offset, size, strength] of [[0.54, 62, 0.05], [0.72, 26, 0.09],
            [0.81, 94, 0.12], [0.99, 38, 0.07], [1.18, 140, 0.12], [1.38, 56, 0.05]]) {
            const center = width * offset;
            const ray = ctx.createLinearGradient(center - size, 0, center + size, 0);
            ray.addColorStop(0, "#fff0a800");
            ray.addColorStop(0.5, "#fff0a8");
            ray.addColorStop(1, "#fff0a800");
            ctx.globalAlpha = sun * strength;
            ctx.fillStyle = ray;
            ctx.fillRect(center - size, 0, size * 2, height);
        }
        ctx.restore();
        radial(ctx, width * 0.55, height * 0.4, width * 0.74, 0.83, [
            [0, "#23204700"], [0.38, "#23204700"], [1, "#23204783"]
        ]);
    }
    ctx.globalAlpha = 1;
}

export function createNightLighting(scene, player, lamps) {
    const camera = scene.cameras.main;
    const { width, height } = camera;
    // A half-resolution mask is enough for the soft falloff. Draw it only
    // after camera follow and world bounds have fixed the scroll position.
    const key = "village-night";
    const texture = scene.textures.createCanvas(key, width / 2, height / 2);
    const ctx = texture.getContext();
    ctx.scale(0.5, 0.5);
    const mask = scene.add.image(width / 2, height / 2, key).setScale(2).setScrollFactor(0).setDepth(26);
    const drawSight = gradientStamp(sight);
    const drawMoonlight = gradientStamp(moonlight);
    const drawLight = gradientStamp(streetlight);
    const drawWarmth = gradientStamp(warmth);
    const drawFire = gradientStamp(firelight);
    const drawBeams = createBeamStamp();
    // 하늘과 햇살은 카메라 위치와 무관하므로 조명 시각이 바뀔 때만 그린다.
    const sky = document.createElement("canvas");
    sky.width = width / 2;
    sky.height = height / 2;
    const skyCtx = sky.getContext("2d");
    skyCtx.scale(0.5, 0.5);

    const blasts = new Set();
    let dirty = true;
    function illuminateBlast(x, y, scale = 1, holdMs = 160, warmth = 1) {
        if (!scene.dayNight.blast) return;
        // Store the impact position, even when the target keeps moving or dies.
        const blast = { x, y, radius: BLAST_RADIUS * scale, intensity: 1, warmth };
        blasts.add(blast);
        dirty = true;
        scene.tweens.add({
            targets: blast,
            intensity: 0,
            delay: holdMs,
            duration: 840,
            ease: "Sine.easeInOut",
            onUpdate: () => { dirty = true; },
            onComplete: () => {
                blasts.delete(blast);
                dirty = true;
            }
        });
    }

    const { drawMist } = scene.village;
    let lastX, lastY, lastScrollX, lastScrollY, lastTick, lastMistTick, lastRotation, lastZoom;
    function render() {
        // 카메라가 축소돼도 마스크는 화면 전체를 덮고 각 광원은 월드 좌표에 고정한다.
        const zoom = camera.zoom;
        const viewWidth = width / zoom, viewHeight = height / zoom;
        const left = camera.worldView.left, top = camera.worldView.top;
        const x = Math.round(player.x) - left;
        const y = Math.round(player.y) - top;
        const light = scene.dayNight;
        const tick = Math.floor(Math.max(180000, light.ms) / 100);
        const mistTick = drawMist && Math.floor(light.ms / 50);
        if (!dirty && zoom === lastZoom && tick === lastTick && mistTick === lastMistTick && (light.fullView === 1 ||
            (left === lastScrollX && top === lastScrollY && x === lastX && y === lastY &&
                lastRotation === player.rotation))) return;
        lastRotation = player.rotation;
        if (lastZoom !== zoom) {
            mask.setScale(2 / zoom);
            ctx.setTransform(zoom / 2, 0, 0, zoom / 2, 0, 0);
            lastZoom = zoom;
        }
        if (tick !== lastTick) {
            skyCtx.clearRect(0, 0, width, height);
            morningLight(skyCtx, width, height, light);
        }
        lastTick = tick;
        lastMistTick = mistTick;
        dirty = false;
        lastScrollX = left;
        lastScrollY = top;
        lastX = x;
        lastY = y;
        ctx.clearRect(0, 0, viewWidth, viewHeight);
        if (light.fullView === 1) {
            ctx.drawImage(sky, 0, 0, viewWidth, viewHeight);
            texture.refresh();
            return;
        }
        const nearby = light.lamp ? lamps.filter(lamp =>
            lamp.x + LAMP_RADIUS > left && lamp.x - LAMP_RADIUS < left + viewWidth &&
            lamp.y + LAMP_RADIUS > top && lamp.bulbY - 55 < top + viewHeight
        ) : [];

        ctx.globalAlpha = light.dark;
        ctx.fillStyle = light.shade;
        ctx.fillRect(0, 0, viewWidth, viewHeight);
        // 안개도 어둠과 함께 걷어내 전차 주변과 전조등, 폭발의 시야를 유지한다.
        drawMist?.(ctx, left, top, viewWidth, viewHeight, light);
        ctx.globalCompositeOperation = "destination-out";
        ctx.globalAlpha = 1;
        drawSight(ctx, x, y, light.radius);
        drawBeams(ctx, x, y, player.driveLights, light.lamp * 0.87);
        ctx.globalAlpha = light.lamp;
        for (const lamp of nearby) {
            drawLight(ctx, lamp.x - left, lamp.y - top, LAMP_RADIUS, LAMP_ASPECT);
        }
        for (const blast of blasts) {
            ctx.globalAlpha = blast.intensity * light.blast;
            drawLight(ctx, blast.x - left, blast.y - top, blast.radius);
        }
        ctx.globalAlpha = light.lamp;
        ctx.globalCompositeOperation = "source-over";
        drawMoonlight(ctx, x, y, light.radius);
        drawBeams(ctx, x, y, player.driveLights, light.lamp * 0.21);
        for (const lamp of nearby) {
            drawWarmth(ctx, lamp.x - left, lamp.y - top, LAMP_RADIUS, LAMP_ASPECT);
            lightShaft(ctx, lamp.x - left, lamp.y - top, lamp.bulbY - top);
        }
        for (const blast of blasts) {
            ctx.globalAlpha = blast.intensity * light.blast * blast.warmth;
            drawFire(ctx, blast.x - left, blast.y - top, blast.radius);
        }
        ctx.globalAlpha = 1;
        ctx.drawImage(sky, 0, 0, viewWidth, viewHeight);
        texture.refresh();
    }
    camera.on(Phaser.Cameras.Scene2D.Events.PRE_RENDER, render);
    scene.events.once("shutdown", () => {
        camera.off(Phaser.Cameras.Scene2D.Events.PRE_RENDER, render);
        scene.textures.remove(key);
    });
    return {
        illuminateBlast,
        visibilityAt: enemy => enemyVisibility(enemy, player, lamps, blasts, scene.dayNight)
    };
}
