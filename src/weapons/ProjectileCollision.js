import { playObstacleImpact } from "../effects/ObstacleImpact.js";

// 한 프레임에 이동한 선분과 사각형이 처음 만나는 지점. 빠른 탄도 작은 적을 건너뛰지 않는다.
export function entry(from, dx, dy, rect, halfWidth = 0, halfHeight = 0) {
    let start = 0, end = 1;
    const left = rect.left - halfWidth, right = rect.right + halfWidth;
    const top = rect.top - halfHeight, bottom = rect.bottom + halfHeight;
    if (dx === 0) {
        if (from.x < left || from.x > right) return Infinity;
    } else {
        const a = (left - from.x) / dx, b = (right - from.x) / dx;
        start = Math.max(start, Math.min(a, b));
        end = Math.min(end, Math.max(a, b));
    }
    if (dy === 0) {
        if (from.y < top || from.y > bottom) return Infinity;
    } else {
        const a = (top - from.y) / dy, b = (bottom - from.y) / dy;
        start = Math.max(start, Math.min(a, b));
        end = Math.min(end, Math.max(a, b));
    }
    return start <= end ? start : Infinity;
}

// Arcade의 물리 단계마다 직전 위치부터 탄두가 지나간 구간만 검사한다.
// 적이 여럿이면 관통 순서를 지키고 같은 거리에서는 엄폐물이 우선한다.
export function bulletContacts(body, candidates, obstacles) {
    const { prev, width, height } = body;
    const halfWidth = width / 2, halfHeight = height / 2;
    const from = { x: prev.x + halfWidth, y: prev.y + halfHeight };
    const dx = body.x - prev.x, dy = body.y - prev.y;
    const hits = [];
    for (const other of candidates) {
        const target = other.gameObject;
        if (other === body || !other.enable || !target?.active) continue;
        const wall = !target.m_canHit && obstacles.contains(target);
        if (!wall && !target.m_canHit) continue;
        const t = entry(from, dx, dy, other, halfWidth, halfHeight);
        if (t === Infinity) continue;
        const x = from.x + dx * t, y = from.y + dy * t;
        hits.push({ t, target, wall,
            x: wall ? Math.max(other.left, Math.min(other.right, x)) : x,
            y: wall ? Math.max(other.top, Math.min(other.bottom, y)) : y
        });
    }
    return hits.sort((a, b) => a.t - b.t || b.wall - a.wall);
}

export function resolveBullets(scene) {
    const bullets = scene.m_bullets.getChildren();
    // 명중하면 그룹에서 즉시 제거되므로 역순으로 순회한다.
    for (let i = bullets.length - 1; i >= 0; i--) {
        const bullet = bullets[i], body = bullet.body;
        const { prev, x, y } = body;
        const nearby = scene.physics.overlapRect(
            Math.min(prev.x, x), Math.min(prev.y, y),
            Math.abs(x - prev.x) + body.width, Math.abs(y - prev.y) + body.height, true, true
        );
        for (const hit of bulletContacts(body, nearby, scene.village.obstacles)) {
            if (hit.wall) {
                playObstacleImpact(scene, hit, bullet.m_isExplosive, bullet.m_blastScale, bullet.start);
                bullet.destroy();
                break;
            }
            const enemy = hit.target;
            if (!enemy.m_canHit || bullet.hitTargets?.has(enemy) || bullet.bounced?.has(enemy)) continue;
            // 스프라이트 좌표는 물리 처리 후에 갱신된다. 피해 거리와 폭발 중심에 착탄점을 사용한다.
            const oldX = bullet.x, oldY = bullet.y;
            bullet.setPosition(hit.x, hit.y);
            bullet.hit(enemy);
            if (!bullet.active) break;
            bullet.setPosition(oldX, oldY);
        }
    }
}
