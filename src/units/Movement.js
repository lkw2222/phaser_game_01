// 벽과 이루는 각도가 30도 이하면 Arcade의 충돌 분리에 맡겨 벽을 따라 이동한다.
// 정면 충돌과 두 방향이 막힌 모서리에서는 멈춘다. 후진도 실제 진행 방향으로 판정한다.
export function shouldStopOnContact(blocked, { x, y }) {
    const intoX = (blocked.left && x < 0) || (blocked.right && x > 0);
    const intoY = (blocked.up && y < 0) || (blocked.down && y > 0);
    if (!intoX && !intoY) return false;
    const threshold = Math.hypot(x, y) * 0.5;
    return (intoX && Math.abs(x) > threshold) || (intoY && Math.abs(y) > threshold);
}
