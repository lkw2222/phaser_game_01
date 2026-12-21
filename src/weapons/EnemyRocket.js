import { entry } from "./ProjectileCollision.js";
import { impactFlash, muzzleFlash } from "../effects/CombatEffects.js";
import { playObstacleImpact } from "../effects/ObstacleImpact.js";

// 조준을 시작한 순간의 좌표까지만 날아간다. 이동 중 차체와 엄폐물 중 먼저 닿는 쪽에서 폭발한다.
export function rocketStep(from, target, step, playerBody, obstacles) {
    const dx = target.x - from.x, dy = target.y - from.y;
    const distance = Math.hypot(dx, dy);
    const fraction = distance <= step ? 1 : step / distance;
    const vx = dx * fraction, vy = dy * fraction;
    const hit = entry(from, vx, vy, playerBody);
    let wall = Infinity;
    for (const rect of obstacles) wall = Math.min(wall, entry(from, vx, vy, rect));
    const t = Math.min(1, hit, wall);
    return {
        x: from.x + vx * t, y: from.y + vy * t,
        wall: wall === t, direct: hit === t && hit < wall,
        arrived: distance <= step || hit <= 1 || wall <= 1
    };
}

export default class EnemyRocket {
    constructor(scene, soldier, target, stats) {
        this.scene = scene;
        this.x = soldier.x;
        this.y = soldier.y;
        this.target = target;
        this.stats = stats;
        const angle = Math.atan2(target.y - this.y, target.x - this.x);
        this.graphic = scene.add.graphics().setDepth(48).setRotation(angle).setPosition(this.x, this.y);
        this.graphic.fillStyle(0xff3217, 0.35).fillCircle(0, 0, 10)
            .fillStyle(0xff531d).fillTriangle(-23, 0, 0, -4, 0, 4)
            .fillStyle(0xffeca4).fillTriangle(-15, 0, 0, -2, 0, 2)
            .fillStyle(0x321822).fillRect(-4, -3, 11, 6)
            .fillStyle(0xffb55d).fillRect(-1, -2, 6, 2)
            .fillStyle(0xffede1).fillTriangle(5, -3, 11, 0, 5, 3);
        this.smokeMs = 0;
        muzzleFlash(scene, this, angle, false);
        scene.sound.play("tow-launch", { volume: 0.32, rate: 1.25 });
        scene.rounds.add(this);
    }

    update(delta) {
        const { scene, stats, target } = this;
        const routes = scene.village.routes;
        const player = scene.m_player;
        const point = rocketStep(this, target, stats.rocketSpeed * delta / 1000,
            player.body, routes.candidates(this, target));
        this.x = point.x;
        this.y = point.y;
        this.graphic.setPosition(this.x, this.y);
        if (!point.arrived) {
            this.smokeMs -= delta;
            if (this.smokeMs <= 0) {
                this.smokeMs = 65;
                const puff = scene.add.image(this.x, this.y, "combat-fx", 1)
                    .setScale(0.12).setDepth(45).setAlpha(0.49);
                scene.tweens.add({ targets: puff, scale: 0.32, alpha: 0, duration: 330,
                    onComplete: () => puff.destroy() });
            }
            return;
        }
        scene.rounds.delete(this);
        this.graphic.destroy();
        if (point.wall) {
            playObstacleImpact(scene, point, true, 0.58);
            return;
        }
        impactFlash(scene, point, true, 0.58);
        scene.sound.play("impact-1", { volume: 0.35, rate: 1.1 });
        if (point.direct) player.hit(Phaser.Math.Between(...stats.damage));
        else if (Math.hypot(player.x - this.x, player.y - this.y) <= stats.blastRadius &&
            routes.clear(this, player)) player.hit(Math.round(stats.damage[0] / 2));
    }
}
