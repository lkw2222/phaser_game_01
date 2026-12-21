export const GAZE = {
    name: "응시", range: 255, warning: 1500, duration: 280, radius: 40,
    crouchMs: 280, overshoot: 64
};

// 전차가 피하더라도 돌진 방향은 유지한다. 여유 공간을 포함한 장애물과 맵 경계 앞에서 끊는다.
export function gazeTarget(origin, player, routes, bounds) {
    return rushTarget(origin, player, routes, bounds, GAZE);
}

export function rushTarget(origin, player, routes, bounds, attack) {
    const dx = player.x - origin.x, dy = player.y - origin.y;
    const distance = Math.hypot(dx, dy);
    if (distance > attack.range || !routes.clear(origin, player) ||
        !routes.clear(origin, origin, routes.padded)) return null;
    const ux = distance ? dx / distance : 1, uy = distance ? dy / distance : 0;
    const margin = routes.clearance;
    const limitX = ux > 0 ? bounds.right - margin : bounds.left + margin;
    const limitY = uy > 0 ? bounds.bottom - margin : bounds.top + margin;
    let length = Math.min(distance + attack.overshoot,
        ux ? (limitX - origin.x) / ux : Infinity, uy ? (limitY - origin.y) / uy : Infinity);
    const end = () => ({ x: origin.x + ux * length, y: origin.y + uy * length });
    const wall = routes.firstContact(origin, end(), routes.padded);
    if (wall) length = Math.hypot(wall.x - origin.x, wall.y - origin.y) - 1;
    // 모서리에 몸이 걸려 적중할 수 없는 경로라면 계속 우회한다.
    if (length + attack.radius < distance) return null;
    length = Math.max(0, length);
    return end();
}

// 프레임 사이에 전차를 지나쳐도 이동한 선분 전체를 검사한다.
export function touchesLine(a, b, point, radius) {
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const lengthSq = dx * dx + dy * dy;
    const t = lengthSq ? Math.max(0, Math.min(1, ((point.x - a.x) * dx + (point.y - a.y) * dy) / lengthSq)) : 0;
    return Math.hypot(point.x - a.x - t * dx, point.y - a.y - t * dy) <= radius;
}
