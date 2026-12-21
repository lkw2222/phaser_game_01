export const BITE = { range: 118, reach: 70, radius: 58, warning: 1150 };
// 총 잠복 시간은 유지하면서 정지 상태의 기본 전차도 경고를 보고 빠져나갈 여유를 준다.
export const BURROW = { dive: 400, warning: 2150, radius: 54 };

export function bitePoint(boss, player) {
    const dx = player.x - boss.x, dy = player.y - boss.y;
    const ratio = BITE.reach / Math.max(BITE.reach, Math.hypot(dx, dy));
    return { x: boss.x + dx * ratio, y: boss.y + dy * ratio };
}

// 전차 옆의 빈 칸을 찾을 수 없으면 들어갔던 자리로 돌아온다.
export function emergencePoint(player, origin, routes) {
    const cell = routes.index(player);
    // 셀 중앙으로 반올림하면 이동할 쪽으로 최대 11px 치우쳐 회피 시간이 달라진다.
    if (!routes.blocked[cell] && routes.clear(player, player, routes.padded)) {
        return { x: player.x, y: player.y };
    }
    const open = routes.blocked[cell] ? routes.nearbyCell(player, cell, false) : cell;
    return open < 0 ? origin : routes.center(open);
}

// 장갑, 회피, 남은 체력을 모두 반영한 실제 손실만 흡혈에 사용한다.
export function drainHit(boss, player, cast, damage) {
    const { target, radius } = cast;
    if (Math.hypot(player.x - target.x, player.y - target.y) > radius ||
        !boss.routes.clear(target, player) || !boss.routes.clear(boss, player)) return 0;
    const before = player.m_hp;
    player.hit(damage);
    const lost = Math.max(0, before - player.m_hp);
    const healed = Math.min(boss.stats.hp - boss.m_hp, lost * boss.stats.drainMultiplier);
    boss.m_hp += healed;
    return healed;
}
