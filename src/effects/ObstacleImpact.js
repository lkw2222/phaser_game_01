import { impactFlash } from "./CombatEffects.js";

// The physics body has already moved this frame. Pin the flash to the
// obstacle's surface, including glancing hits where only the sprite edge overlaps.
export function impactPoint(body, obstacle) {
    const { left, right, top, bottom } = obstacle;
    return {
        x: Phaser.Math.Clamp(body.prev.x + body.halfWidth, left, right),
        y: Phaser.Math.Clamp(body.prev.y + body.halfHeight, top, bottom)
    };
}

export function playObstacleImpact(scene, point, heavy, scale = 1, origin) {
    const { x, y } = point;
    impactFlash(scene, point, heavy, scale);
    if (heavy && origin && scene.m_player.skills.levels.fire) {
        // 충돌면 위에서 시야 검사를 시작하면 모든 방향이 막히므로 입사 방향으로 조금 옮긴다.
        const angle = Math.atan2(origin.y - y, origin.x - x);
        scene.skillEffects.ignite({ x: x + Math.cos(angle) * 2, y: y + Math.sin(angle) * 2 }, scale);
    }
    scene.sound.play("hit", { volume: heavy ? 0.45 : 0.17, detune: heavy ? -650 : 280 });

    const debris = scene.add.graphics({ x, y }).setDepth(51);
    if (heavy) debris.setScale(scale);
    const fragments = Array.from({ length: heavy ? 15 : 6 }, (_, i) => {
        const angle = i * 2.4 + Phaser.Math.FloatBetween(-0.2, 0.2);
        const distance = Phaser.Math.Between(30, 64) * (heavy ? 1 : 0.45);
        return { dx: Math.cos(angle) * distance, dy: Math.sin(angle) * distance * 0.72 };
    });

    // Use the scene clock so the debris freezes with the game during upgrades.
    const frames = heavy ? 18 : 8;
    let frame = 0;
    scene.time.addEvent({
        delay: 32,
        repeat: frames - 1,
        callback: () => {
            const t = ++frame / frames;
            if (frame === frames) {
                debris.destroy();
                return;
            }
            debris.clear();
            if (heavy) {
                const radius = 12 + 70 * (1 - (1 - t) ** 3);
                debris.lineStyle(3, 0xffdc89, Math.max(0, 0.9 - 2 * t));
                debris.strokeEllipse(0, 0, radius * 2, radius * 1.2);
            }
            const travel = 1 - (1 - t) ** 2;
            fragments.forEach(({ dx, dy }, i) => {
                const px = Math.round(dx * travel);
                const py = Math.round(dy * travel + (heavy ? 25 : 9) * t * t);
                if (heavy && i % 3 === 0) {
                    debris.fillStyle(0x4b3729, 1 - t).fillRect(px, py, 5, 4);
                } else {
                    debris.lineStyle(2, t < 0.3 ? 0xfff3bd : 0xffad46, 1 - t);
                    debris.lineBetween(px, py, px - dx * 0.16, py - dy * 0.16);
                }
            });
        }
    });
}
