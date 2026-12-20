import { impactFlash, muzzleFlash } from "../effects/CombatEffects.js";
import { playObstacleImpact } from "../effects/ObstacleImpact.js";
import { nearTargets } from "../upgrades/SkillState.js";

// 한 프레임에 이동한 선분과 사각형이 처음 만나는 지점. 빠른 탄도 작은 적을 건너뛰지 않는다.
function entry(from, dx, dy, rect) {
    let start = 0, end = 1;
    if (dx === 0) {
        if (from.x < rect.left || from.x > rect.right) return Infinity;
    } else {
        const a = (rect.left - from.x) / dx, b = (rect.right - from.x) / dx;
        start = Math.max(start, Math.min(a, b));
        end = Math.min(end, Math.max(a, b));
    }
    if (dy === 0) {
        if (from.y < rect.top || from.y > rect.bottom) return Infinity;
    } else {
        const a = (rect.top - from.y) / dy, b = (rect.bottom - from.y) / dy;
        start = Math.max(start, Math.min(a, b));
        end = Math.min(end, Math.max(a, b));
    }
    return start <= end ? start : Infinity;
}

export function firstHit(from, to, obstacles, enemies) {
    const dx = to.x - from.x, dy = to.y - from.y;
    let t = Infinity, target = null;
    for (const rect of obstacles) t = Math.min(t, entry(from, dx, dy, rect));
    for (const enemy of enemies) {
        if (!enemy.active || !enemy.m_canHit) continue;
        const hit = entry(from, dx, dy, enemy.body);
        if (hit < t) {
            t = hit;
            target = enemy;
        }
    }
    return t === Infinity ? null : { x: from.x + t * dx, y: from.y + t * dy, target, wall: !target };
}

export default class BradleyRound {
    constructor(scene, muzzle, pointer, data) {
        this.scene = scene;
        this.guided = !!data.guided;
        this.destination = { x: pointer.worldX, y: pointer.worldY };
        const turret = scene.m_turret;
        const distance = point => Math.hypot(point.x - turret.x, point.y - turret.y);
        // 포신보다 가까운 곳을 찍어도 목표 너머에서 역방향으로 발사하지 않는다.
        const origin = distance(this.destination) < distance(muzzle) ? turret : muzzle;
        this.start = { x: origin.x, y: origin.y };
        this.x = origin.x;
        this.y = origin.y;
        this.angle = Math.atan2(this.destination.y - this.y, this.destination.x - this.x);
        const stats = scene.m_player.m_stats;
        this.m_isExplosive = true;
        this.m_dmg = Math.round(data.damage * stats.damage);
        this.m_splashDmg = Math.round(data.splash * stats.damage);
        this.m_splashRadius = data.radius * stats.splashRadius;
        this.m_blastScale = this.m_splashRadius / 80;
        this.speed = data.speed * stats.bulletSpeed;
        this.life = this.guided ? 6000 : Infinity;
        this.smokeMs = 0;

        const blocked = scene.village.routes.firstContact(scene.m_player, origin);
        if (blocked) {
            this.start = { x: scene.m_player.x, y: scene.m_player.y };
            this.angle = Math.atan2(blocked.y - this.start.y, blocked.x - this.start.x);
            this.explode({ x: blocked.x, y: blocked.y, wall: true });
            return;
        }
        muzzleFlash(scene, origin, this.angle, this.guided);
        const contact = this.trace(turret, origin);
        if (contact) {
            this.explode(contact);
            return;
        }
        this.image = scene.add.image(this.x, this.y, this.guided ? "tow-missile" : "m242-round")
            .setRotation(this.angle).setDepth(50);
        scene.rounds.add(this);
    }

    trace(from, to) {
        return firstHit(from, to, this.scene.village.routes.footprints, this.scene.m_enemies.getChildren());
    }

    update(delta, cursor) {
        this.life -= delta;
        const target = this.destination;
        if (this.guided) {
            target.x = cursor.worldX;
            target.y = cursor.worldY;
        }
        const dx = target.x - this.x, dy = target.y - this.y;
        const distance = Math.hypot(dx, dy), step = this.speed * delta / 1000;
        if (this.guided) {
            // 커서를 옮기면 휘어 들어가되 목표 주변에서 계속 원을 그리지 않게 한다.
            const desired = Math.atan2(dy, dx);
            const gap = Math.atan2(Math.sin(desired - this.angle), Math.cos(desired - this.angle));
            const turn = Math.max(delta * 0.008, 2 * step / Math.max(1, distance));
            this.angle += Math.max(-turn, Math.min(turn, gap));
        }
        const arrived = distance <= step;
        const next = arrived ? target : {
            x: this.x + Math.cos(this.angle) * step, y: this.y + Math.sin(this.angle) * step
        };
        const contact = this.trace(this, next);
        if (contact) return this.explode(contact);
        if (arrived || this.life <= 0) return this.explode(next);
        this.x = next.x;
        this.y = next.y;
        this.image.setPosition(this.x, this.y).setRotation(this.angle);
        this.smokeMs -= delta;
        if (this.guided && this.smokeMs <= 0) {
            this.smokeMs = 40;
            const smoke = this.scene.add.image(this.x, this.y, "combat-fx", 1)
                .setDepth(46).setScale(0.11).setAlpha(0.55);
            this.scene.tweens.add({ targets: smoke, scale: 0.32, alpha: 0, duration: 420,
                onComplete: () => smoke.destroy() });
        }
    }

    explode(point) {
        const scene = this.scene;
        const { wall, target: direct } = point;
        // 충돌면에서 조금 물러나 폭발 피해가 벽을 뚫거나 전부 차단되지 않게 한다.
        this.x = point.x - (wall ? Math.cos(this.angle) : 0);
        this.y = point.y - (wall ? Math.sin(this.angle) : 0);
        if (direct) scene.skillEffects.hit(this, direct, this.m_dmg, true);
        const targets = nearTargets(this, scene.m_enemies.getChildren(), scene.village.routes, this.m_splashRadius);
        for (const enemy of targets) {
            if (enemy !== direct) scene.skillEffects.hit(this, enemy, this.m_splashDmg, false);
        }
        if (!this.guided) scene.skillEffects.ignite(this, this.m_blastScale);
        if (wall) playObstacleImpact(scene, point, true, this.m_blastScale);
        else impactFlash(scene, point, true, this.m_blastScale);
        if (this.guided) {
            scene.sound.play("impact-2", { volume: 0.54 });
            scene.cameras.main.shake(140, 0.003);
        }
        this.image?.destroy();
        scene.rounds.delete(this);
    }
}
