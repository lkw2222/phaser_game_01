const FORWARD_MS = 3000;
const REVERSE_MS = 1500;
const DECELERATE_MS = 1500;
const BRAKE_MS = 500;
const SHIFT_MS = 200;
export const BASE_TURN_RATE = 34.5 * 1.15;
const DRIFT_THRESHOLD = 0.8;
const HEAD_ON_COS = Math.cos(15 * Math.PI / 180);

// 키를 놓으면 현재 속도를 유지한다. 반대 방향 입력이 계속될 때만 정지 후 반대 기어로 전환한다.
export class Drive {
    constructor(wheeled = false) {
        this.wheeled = wheeled;
        this.speed = 0;
        this.shiftMs = 0;
        this.braking = false;
        this.turnRate = 0;
        this.travelAngle = null;
        this.recoveryMs = 0;
        this.drifting = false;
        this.driftWindow = 0;
        this.brakeHeld = false;
    }

    update(delta, { forward, reverse, brake, turn, heading, max, min, turnRate, slide }) {
        // 스페이스를 살짝 먼저 눌러도 처음 100ms 안에는 선회 입력을 받는다.
        if (!brake) {
            this.driftWindow = 0;
            this.drifting = false;
        } else if (!this.brakeHeld && this.speed >= max * DRIFT_THRESHOLD) {
            this.driftWindow = 100;
        }
        this.brakeHeld = brake;
        if (turn && this.driftWindow > 0) this.drifting = true;
        this.driftWindow = Math.max(0, this.driftWindow - delta);

        const previous = this.speed;
        const brakeMs = BRAKE_MS + (this.drifting ? 200 * slide : 0);
        this.advance(delta, forward, reverse, brake, max, min, brakeMs);
        if (!this.speed) this.drifting = false;

        // 회전 입력을 놓을 때만 짧은 여운을 주고, 반대로 꺾으면 바로 제어권을 돌려준다.
        const steering = this.wheeled ? wheelSteering(this.speed, max, min) : turnMultiplier(this.speed, max, min);
        const target = turn * turnRate * steering * (this.drifting ? (this.wheeled ? 1.85 : 1.45) : 1);
        if (turn || (this.wheeled && !this.speed)) {
            this.turnRate = target;
        } else {
            const decay = turnRate * delta / (this.drifting ? 95 : 55);
            this.turnRate = Math.sign(this.turnRate) * Math.max(0, Math.abs(this.turnRate) - decay);
        }

        // 차체 각도와 이동 방향을 분리한다. 정지·방향 전환 시에는 이전 진행 방향을 버린다.
        // 급제동을 중간에 풀면 0.15초 동안 접지력을 회복한다.
        this.recoveryMs = this.drifting ? 150 : Math.max(0, this.recoveryMs - delta);
        const speedRatio = Math.abs(this.speed) / max;
        const normalLag = 135 * Math.max(0, (speedRatio - 0.3) / 0.7);
        const lag = slide * (this.drifting ? (this.wheeled ? 1200 : 940) : Math.max(this.recoveryMs, normalLag));
        if (previous * this.speed <= 0 || this.travelAngle === null || !lag) {
            this.travelAngle = heading;
            this.recoveryMs = 0;
        } else {
            // ±180도 경계에서 긴 쪽으로 돌아가지 않게 최단 각도 차이만 감쇠한다.
            const gap = ((this.travelAngle - heading + 540) % 360) - 180;
            const slip = gap * Math.exp(-delta / lag);
            this.travelAngle = heading + Math.max(-45, Math.min(45, slip));
        }
    }

    stop(heading) {
        this.speed = 0;
        if (this.wheeled) this.turnRate = 0;
        this.recoveryMs = 0;
        this.drifting = false;
        this.driftWindow = 0;
        this.travelAngle = heading;
    }

    advance(delta, forward, reverse, brake, max, min, brakeMs = BRAKE_MS) {
        const input = Number(forward) - Number(reverse);
        const opposing = input * this.speed < 0;
        this.braking = brake || opposing;
        if (brake || !input) this.shiftMs = 0;
        if (!brake && !input) return;

        if (this.braking) {
            const rate = max / (brake ? brakeMs : DECELERATE_MS);
            const stopMs = Math.abs(this.speed) / rate;
            if (stopMs > delta + 1e-8) {
                this.speed -= Math.sign(this.speed) * rate * delta;
                return;
            }
            this.speed = 0;
            if (brake) return;
            delta = Math.max(0, delta - stopMs);
            this.shiftMs = SHIFT_MS;
        }

        const wait = Math.min(this.shiftMs, delta);
        this.shiftMs -= wait;
        delta -= wait;
        if (delta < 1e-8) return;
        this.braking = false;
        const limit = input > 0 ? max : min;
        const forwardMs = this.wheeled ? 2000 : FORWARD_MS;
        const step = delta / (input > 0 ? forwardMs : REVERSE_MS);
        const ratio = this.speed / limit + step;
        this.speed = ratio >= 1 - 1e-10 ? limit : limit * ratio;
    }
}

// 차륜은 구를 때만 조향한다. 저속에서 좁게 돌고 후진할 때는 차체 회전 방향이 뒤집힌다.
function wheelSteering(speed, max, min) {
    const ratio = Math.min(1, speed / (speed < 0 ? min : max));
    return Math.sign(speed) * Math.min(1, ratio / 0.22) * (2.25 - 1.2 * ratio);
}

export function speedPercent(speed, max, min) {
    if (!speed) return 0;
    // 80% 돌파 조건과 같은 기준을 사용하며, 실제 정지 전까지 0%로 표시하지 않는다.
    const pct = 100 * speed / (speed < 0 ? min : max);
    return Math.min(100, Math.max(1, Math.floor(pct + 1e-8)));
}

// 전진과 후진의 최고 속도를 각각 기준으로 삼는다. 정지 시 두 곡선은 160%에서 만난다.
export function turnMultiplier(speed, max, min) {
    const reverse = speed < 0;
    const ratio = Math.min(1, speed / (reverse ? min : max));
    return 1.6 - ratio * (reverse ? 0.4 : 0.8);
}

// 기둥 옆을 지날 때만 진행 방향에 수직인 축으로 3px까지 스침을 허용한다.
// 진행 축으로는 여유를 주지 않아 저속으로 정면 진입해도 즉시 멈춘다.
export function shouldCollideWithObstacle(player, obstacle) {
    if (!obstacle.isPost) return true;
    const tank = player.body, base = obstacle.body;
    const { x, y } = tank.velocity;
    const margin = 3;
    return Math.abs(x) > Math.abs(y)
        ? tank.bottom > base.top + margin && tank.top < base.bottom - margin
        : tank.right > base.left + margin && tank.left < base.right - margin;
}

// 실제 진행 방향이 충돌면의 수직 방향에서 15도 이내일 때만 구동을 멈춘다.
// 비스듬한 접촉은 Arcade가 벽 쪽 움직임만 막고, 양쪽이 막힌 모서리는 정지한다.
export function shouldStopOnContact(blocked, { x, y }) {
    const intoX = (blocked.left && x < 0) || (blocked.right && x > 0);
    const intoY = (blocked.up && y < 0) || (blocked.down && y > 0);
    if (!intoX && !intoY) return false;
    if (intoX && intoY) return true;
    const normalSpeed = Math.abs(intoX ? x : y);
    return normalSpeed >= Math.hypot(x, y) * HEAD_ON_COS;
}
