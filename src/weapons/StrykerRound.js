import { muzzleFlash, impactFlash } from "../effects/CombatEffects.js";
import { playObstacleImpact } from "../effects/ObstacleImpact.js";
import { entry } from "./ProjectileCollision.js";
import { pelletCount } from "./StrykerAmmo.js";

// 이미 관통한 적을 건너뛰고, 남은 관통 수를 모두 쓴 뒤 다음 적에서 멈춘다.
export function traceRound(from, to, obstacles, enemies, pierced, limit = pierced ? Infinity : 0) {
    const dx = to.x - from.x, dy = to.y - from.y;
    let stop = Infinity, target = null;
    for (const wall of obstacles) stop = Math.min(stop, entry(from, dx, dy, wall));
    const hits = [];
    for (const enemy of enemies) {
        if (!enemy.active || !enemy.m_canHit || pierced?.has(enemy)) continue;
        const t = entry(from, dx, dy, enemy.body);
        if (t >= stop) continue;
        if (pierced) hits.push({ t, enemy });
        else {
            stop = t;
            target = enemy;
        }
    }
    if (target) hits.push({ t: stop, enemy: target });
    if (hits.length > 1) hits.sort((a, b) => a.t - b.t);
    const remaining = limit - (pierced?.size ?? 0);
    const stopped = hits.length > remaining;
    if (stopped) hits.length = remaining + 1;
    const point = t => ({ x: from.x + dx * t, y: from.y + dy * t });
    const contacts = hits.map(({ t, enemy }) => ({ t, enemy, ...point(t) }));
    const wall = !stopped && stop !== Infinity ? point(stop) : null;
    return { hits: contacts, wall, contact: stopped ? contacts.at(-1) : wall };
}

export function shotDirections(angle, data, level) {
    const count = data.piercing ? 1 : pelletCount(level);
    return Array.from({ length: count }, (_, i) => {
        const a = angle + (data.piercing ? 0 : data.spread * (i / (count - 1) - 0.5));
        return { x: Math.cos(a), y: Math.sin(a) };
    });
}

// 한 번의 발사에 속한 산탄은 자취와 피해 표시를 공유한다.
export default class StrykerRound {
    constructor(scene, muzzle, pointer, data) {
        this.scene = scene;
        this.data = data;
        this.start = muzzle;
        this.distance = 0;
        const { m_player: player, m_turret: turret } = scene;
        this.speed = data.speed * player.m_stats.bulletSpeed;
        this.damage = Math.round(data.damage * player.m_stats.damage);
        // 날탄은 항상 무제한 관통한다. 캐니스터탄은 발사당 한 번만 판정한다.
        this.pierceLimit = data.piercing ? Infinity : player.skills.rollPierce();
        this.canBounce = !data.piercing && this.pierceLimit > 0 && !!player.skills.levels.bounce;
        this.rays = shotDirections(turret.bearing, data, player.m_upgradeCounts.pellets);
        this.hits = new Map();
        const wall = scene.village.routes.firstContact(player, muzzle);
        if (wall) {
            playObstacleImpact(scene, wall, false);
            return;
        }
        muzzleFlash(scene, muzzle, turret.bearing, true);
        turret.recoilTween?.stop();
        turret.recoil = data.piercing ? 4 : 3;
        turret.recoilTween = scene.tweens.add({ targets: turret, recoil: 0, duration: 190, ease: "Cubic.easeOut" });
        scene.cameras.main.shake(data.piercing ? 110 : 80, data.piercing ? 0.0026 : 0.0018);
        // 포신 안쪽까지 접근한 적도 맞는다. 산탄은 포구를 지난 뒤부터 퍼진다.
        const closeHits = this.pierceLimit ? new Set() : null;
        const close = this.trace(turret, muzzle, closeHits, this.rays.length);
        this.applyHits();
        if (close.wall) playObstacleImpact(scene, close.wall, false);
        if (close.contact) return;
        // 포구를 지난 뒤에는 산탄마다 관통한 적과 남은 횟수가 다르다.
        if (closeHits) {
            for (const ray of this.rays) ray.pierced = new Set(closeHits);
        }
        this.trail = scene.add.graphics().setDepth(50);
        scene.rounds.add(this);
    }

    trace(from, to, pierced, count = 1) {
        const { village, m_enemies } = this.scene;
        const result = traceRound(from, to, village.routes.candidates(from, to), m_enemies.getChildren(),
            pierced, this.pierceLimit);
        for (const hit of result.hits) {
            pierced?.add(hit.enemy);
            if (this.canBounce && (!this.firstHit || hit.t < this.firstHit.t)) this.firstHit = hit;
            const prior = this.hits.get(hit.enemy);
            if (prior) prior.count += count;
            else this.hits.set(hit.enemy, { ...hit, count });
        }
        return result;
    }

    applyHits() {
        for (const { enemy, x, y, count } of this.hits.values()) {
            const shot = { x, y, start: this.start, shatter: !!this.data.piercing };
            this.scene.skillEffects.hit(shot, enemy, this.damage * count, true);
            if (this.firstHit?.enemy === enemy) {
                // 산탄 수만큼 도비탄이 한꺼번에 발동하지 않도록 첫 산탄 하나만 튕긴다.
                this.scene.skillEffects.bounce({ ...shot, m_dmg: this.damage }, enemy);
                this.canBounce = false;
                this.firstHit = null;
            }
            impactFlash(this.scene, shot, false);
        }
        this.hits.clear();
    }

    update(delta) {
        const end = Math.min(this.data.range, this.distance + this.speed * delta / 1000);
        const g = this.trail.clear();
        let impact;
        for (let i = this.rays.length - 1; i >= 0; i--) {
            const dir = this.rays[i];
            const at = d => ({ x: this.start.x + dir.x * d, y: this.start.y + dir.y * d });
            const { contact, wall } = this.trace(at(this.distance), at(end), dir.pierced);
            if (contact) this.rays.splice(i, 1);
            if (wall) impact = wall;
            const head = contact || at(end);
            const tail = at(Math.max(0, this.distance - (this.data.piercing ? 92 : 15)));
            if (this.data.piercing) {
                // 탄두 뒤에서 벌어지는 두 겹의 충격파.
                for (const side of [-1, 1]) {
                    const edge = at(Math.max(0, end - 52));
                    const x = edge.x - side * dir.y * 11, y = edge.y + side * dir.x * 11;
                    g.lineStyle(3, 0x152f39, 0.34).lineBetween(head.x, head.y, x, y);
                    g.lineStyle(1, 0xc6faff, 0.65).lineBetween(head.x, head.y, x, y);
                }
                g.lineStyle(9, 0x63dfff, 0.18).lineBetween(tail.x, tail.y, head.x, head.y);
                g.lineStyle(4, 0x8cecff, 0.75).lineBetween(tail.x, tail.y, head.x, head.y);
                g.lineStyle(2, 0xffffff).lineBetween(tail.x, tail.y, head.x, head.y);
            } else {
                const core = this.pierceLimit ? 0xe0ffff : 0xfff5af;
                g.lineStyle(3, this.pierceLimit ? 0x51daff : 0xff8a24, 0.5).lineBetween(tail.x, tail.y, head.x, head.y);
                g.lineStyle(1, core).lineBetween(tail.x, tail.y, head.x, head.y);
                g.fillStyle(core).fillRect(head.x - 1, head.y - 1, 2, 2);
            }
        }
        this.applyHits();
        if (impact) playObstacleImpact(this.scene, impact, false);
        this.distance = end;
        if (end >= this.data.range || !this.rays.length) {
            this.scene.rounds.delete(this);
            this.scene.tweens.add({ targets: g, duration: 65, alpha: 0, onComplete: () => g.destroy() });
        }
    }
}
