import { TARGET_RADIUS } from "./Artillery.js";

export const SUPPORT_RADIUS = 2 * TARGET_RADIUS;
export const ORBIT_RADIUS = SUPPORT_RADIUS + 150;
export const APPROACH_MS = 950;
export const ATTACK_MS = 10000;
export const EXIT_MS = 1100;
export const END_MS = APPROACH_MS + ATTACK_MS + EXIT_MS;
export const GUNS = [
    { name: "25mm", interval: 44, delay: 0, flight: 150, damage: 24, radius: 23, color: 0xffdc78 },
    { name: "40mm", interval: 390, delay: 250, flight: 230, damage: 85, radius: 68, color: 0xff904e },
    { name: "105mm", interval: 1800, delay: 740, flight: 330, damage: 320, radius: 135, color: 0xff5e41 }
];

export const GUNSHIP_ITEM = {
    key: "gunship", name: "AC-130 지원", color: "#ffda75", price: 1500,
    targeted: true, targetRadius: SUPPORT_RADIUS,
    description: `반경 ${SUPPORT_RADIUS}px · ${ATTACK_MS / 1000}초간 집중 공격`,
    apply(player, point) {
        return !!point && player.scene.gunship.start(point);
    }
};

function inCircle(point, center, radius) {
    return (point.x - center.x) ** 2 + (point.y - center.y) ** 2 <= radius ** 2;
}

function eligible(enemy, center) {
    return enemy.active && enemy.m_canHit && inCircle(enemy, center, SUPPORT_RADIUS);
}

// 발사할 때와 착탄할 때 모두 확인한다. 지정 원 바깥에는 폭발 피해가 번지지 않는다.
export function hitArea(center, point, gun, enemies, routes) {
    const source = { m_isArtillery: true, m_isExplosive: gun !== GUNS[0] };
    for (const enemy of enemies) {
        if (eligible(enemy, center) && inCircle(enemy, point, gun.radius) && routes.clear(point, enemy)) {
            enemy.hit(source, gun.damage);
        }
    }
}

export function flightPose(center, elapsed) {
    const t = (elapsed - APPROACH_MS) / ATTACK_MS;
    const angle = -Math.PI * 0.75 - Math.max(0, Math.min(1, t)) * 2 * Math.PI;
    // 진입과 이탈은 원의 접선으로 이어져 기수가 진행 방향을 향한다.
    const outside = Math.min(0, t) + Math.max(0, t - 1);
    const along = ORBIT_RADIUS * 2 * Math.PI * outside + 62000 * outside * Math.abs(outside);
    return {
        x: center.x + ORBIT_RADIUS * Math.cos(angle) + along * Math.sin(angle),
        y: center.y + ORBIT_RADIUS * Math.sin(angle) - along * Math.cos(angle),
        angle
    };
}

export class AirSupport {
    constructor(center) {
        this.center = { x: center.x, y: center.y };
        this.elapsed = 0;
        this.next = GUNS.map(gun => gun.delay);
        this.shots = [];
    }

    advance(delta, enemies, fire, impact, random = Math.random) {
        this.elapsed += delta;
        const time = this.elapsed - APPROACH_MS;
        for (let i = this.shots.length - 1; i >= 0; i--) {
            const shot = this.shots[i];
            if (time - shot.start >= shot.gun.flight) {
                this.shots.splice(i, 1);
                impact(shot);
            }
        }
        if (time < 0 || time >= ATTACK_MS) return;
        let targets;
        for (let i = 0; i < GUNS.length; i++) {
            const gun = GUNS[i];
            if (time < this.next[i]) continue;
            // 탭 전환 등으로 프레임이 길어져도 밀린 사격을 한꺼번에 재생하지 않는다.
            this.next[i] = Math.max(this.next[i] + gun.interval, time + 1);
            if (!targets) targets = enemies.filter(e => eligible(e, this.center));
            const target = targets[Math.floor(random() * targets.length)];
            const angle = random() * Math.PI * 2;
            const radius = Math.sqrt(random()) * (target ? (i ? 8 : 5) : SUPPORT_RADIUS * 0.92);
            const anchor = target || this.center;
            let x = anchor.x + Math.cos(angle) * radius, y = anchor.y + Math.sin(angle) * radius;
            if (!inCircle({ x, y }, this.center, SUPPORT_RADIUS)) ({ x, y } = anchor);
            const shot = { gun, x, y, start: time };
            this.shots.push(shot);
            fire(shot, i);
        }
    }
}
