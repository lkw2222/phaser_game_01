import { rushTarget } from "./GazeRush.js";

const CHARGE = { range: 330, overshoot: 56, radius: 44 };
const REACH = 155;

// 광폭화가 진행 중인 예고의 시간이나 범위를 바꾸지 않도록 시작 순간에 저장한다.
export function planSawAttack(boss, player, bounds) {
    const { routes, enraged } = boss;
    const origin = { x: boss.x, y: boss.y };
    const dx = player.x - boss.x, dy = player.y - boss.y;
    const distance = Math.hypot(dx, dy);
    if (distance > CHARGE.range || !routes.clear(origin, player)) return null;
    const angle = Math.atan2(dy, dx);
    const base = { origin, angle, elapsed: 0, hit: false, progress: 0 };
    if (distance > REACH || (boss.stats.patterns[boss.patternIndex] === "charge" && distance > 70)) {
        const target = rushTarget(origin, player, routes, bounds, CHARGE);
        if (target) return {
            ...base, type: "charge", name: "돌진", targets: [target], radius: CHARGE.radius,
            warning: enraged ? 1050 : 1350, duration: enraged ? 400 : 520
        };
        if (distance > REACH) return null;
    }
    return {
        ...base, type: "sweep", name: "휘두르기", radius: REACH,
        // 먼저 화면 아래쪽으로 톱을 들어 준비 동작이 거인의 몸에 가리지 않게 한다.
        arc: (enraged ? 210 : 150) * Math.PI / 180, direction: dx < 0 ? 1 : -1,
        warning: enraged ? 1000 : 1300, duration: enraged ? 460 : 580
    };
}

export function bladeAngle(cast, progress) {
    return cast.angle + cast.direction * (progress - 0.5) * cast.arc;
}

// 프레임 사이의 각도도 포함한다. ±π 경계를 넘는 왼쪽 공격도 같은 방식으로 검사한다.
export function sweptByBlade(cast, player, previous, progress) {
    const dx = player.x - cast.origin.x, dy = player.y - cast.origin.y;
    const distance = Math.hypot(dx, dy);
    if (distance > cast.radius) return false;
    if (!distance) return true;
    const delta = Math.atan2(dy, dx) - cast.angle;
    const position = 0.5 + Math.atan2(Math.sin(delta), Math.cos(delta)) * cast.direction / cast.arc;
    return position >= previous && position <= progress;
}
