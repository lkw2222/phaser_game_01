import test from "node:test";
import assert from "node:assert/strict";
import { BASE_TURN_RATE, Drive, shouldCollideWithObstacle, shouldStopOnContact, speedPercent, turnMultiplier } from "../src/units/Movement.js";
import { UPGRADE_DATA, cumulativePercent } from "../src/upgrades/UpgradeData.js";

const free = { up: false, down: false, left: false, right: false };

function steering(speed, overrides = {}) {
    const drive = new Drive();
    drive.speed = speed;
    const input = {
        forward: false, reverse: false, brake: false, turn: 1, heading: 0,
        max: 100, min: -50, turnRate: BASE_TURN_RATE, slide: 1, ...overrides
    };
    function step(ms = 10) {
        drive.update(ms, input);
        input.heading = (input.heading + drive.turnRate * ms / 1000 + 540) % 360 - 180;
    }
    return { drive, input, step };
}

test("전진 80% 이상에서 급제동과 선회가 겹칠 때만 드리프트한다", () => {
    for (const [speed, brake, turn, expected] of [
        [100, true, 1, true], [80, true, -1, true], [79, true, 1, false],
        [-50, true, -1, false], [100, false, 1, false], [100, true, 0, false]
    ]) {
        const { drive, step } = steering(speed, { brake, turn });
        step();
        assert.equal(drive.drifting, expected);
    }
    const boosted = steering(100, { brake: true, max: 133 });
    boosted.step();
    assert.equal(boosted.drive.drifting, false);
});

test("급제동 직후 100ms 안에는 선회를 늦게 눌러도 발동하고 이후에는 재발동하지 않는다", () => {
    for (const ms of [80, 120]) {
        const { drive, input, step } = steering(100, { brake: true, turn: 0 });
        step(ms);
        input.turn = 1;
        step();
        assert.equal(drive.drifting, ms < 100);
    }
});

test("저속에서는 바로 방향을 바꾸고 고속에서는 각도 경계를 지나도 약하게 밀린다", () => {
    for (const speed of [25, 100]) {
        const { drive, input, step } = steering(speed, { heading: 179 });
        for (let i = 0; i < 50; i++) {
            const heading = input.heading;
            step();
            const lag = heading - drive.travelAngle;
            if (speed === 25) assert.equal(lag, 0);
            else assert.ok(lag >= -1e-8 && lag < 5);
        }
        if (speed === 100) assert.ok(input.heading - drive.travelAngle > 3);
        input.turn = 0;
        step();
        assert.ok(drive.turnRate > 0);
        step(100);
        assert.equal(drive.turnRate, 0);
    }
});

test("드리프트는 노면에 따라 밀리며 프레임률이 달라도 정지 거리와 회전량이 비슷하다", () => {
    const skid = (fps, slide) => {
        const { drive, input, step } = steering(100, { brake: true, slide });
        let distance = 0, slip = 0;
        for (let i = 0; i < fps; i++) {
            const heading = input.heading;
            step(1000 / fps);
            distance += drive.speed / fps;
            slip = Math.max(slip, heading - drive.travelAngle);
            if (!drive.speed) break;
        }
        assert.equal(drive.speed, 0);
        assert.equal(drive.drifting, false);
        return { distance, slip, angle: input.heading };
    };
    const paved = skid(60, 0.7), dirt = skid(60, 1.3);
    assert.ok(dirt.distance > paved.distance && dirt.slip > paved.slip && paved.slip > 20);
    for (const fps of [30, 120, 144]) {
        const result = skid(fps, 1.3);
        assert.ok(Math.abs(result.angle - dirt.angle) < 2);
        assert.ok(Math.abs(result.distance - dirt.distance) < 1);
    }
});

test("브레이크 해제 후 접지력을 회복하고 벽 충돌 시 관성이 남지 않는다", () => {
    const { drive, input, step } = steering(100, { brake: true });
    for (let i = 0; i < 52; i++) step();
    input.brake = false;
    input.turn = 0;
    step();
    assert.equal(drive.drifting, false);
    assert.ok(input.heading - drive.travelAngle > 10);
    for (let i = 0; i < 20; i++) step();
    assert.equal(drive.travelAngle, input.heading);
    drive.speed = input.max;
    input.brake = true;
    input.turn = -1;
    step();
    assert.ok(drive.drifting);
    drive.stop(input.heading);
    assert.equal(drive.speed, 0);
    assert.equal(drive.drifting, false);
    assert.equal(drive.travelAngle, input.heading);
});

test("선회력은 현재 전진 최고 속도를 기준으로 160%에서 80%까지 연속 감소한다", () => {
    for (const max of [100, 133, 161]) {
        for (const [ratio, expected] of [[0, 55.2], [0.25, 48.3], [0.5, 41.4], [0.75, 34.5], [1, 27.6]]) {
            const degrees = BASE_TURN_RATE * turnMultiplier(ratio * max, max, -50);
            assert.ok(Math.abs(degrees - expected * 1.15) < 1e-8);
        }
        assert.ok(turnMultiplier(max * 0.501, max, -50) < turnMultiplier(max * 0.5, max, -50));
    }
});

test("후진 선회력은 후진 한도에서 120%이며 정지에 가까워질수록 160%에 가까워진다", () => {
    for (const max of [100, 161]) {
        assert.ok(Math.abs(turnMultiplier(-50, max, -50) - 1.2) < 1e-8);
        assert.ok(Math.abs(turnMultiplier(-25, max, -50) - 1.4) < 1e-8);
        assert.ok(Math.abs(turnMultiplier(-0.001, max, -50) - 1.6) < 0.00001);
    }
});

function run(drive, ms, keys, max = 100, fps = 60) {
    const frames = Math.round(ms * fps / 1000);
    for (let i = 0; i < frames; i++) {
        drive.advance(ms / frames, keys.includes("w"), keys.includes("s"), keys.includes(" "), max, -50);
    }
    return speedPercent(drive.speed, max, -50);
}

test("전진은 프레임률과 이동 강화에 관계없이 3초에 최고 속도가 된다", () => {
    for (const fps of [30, 60, 120, 144]) {
        for (const max of [100, 133, 161]) {
            const drive = new Drive();
            assert.equal(run(drive, 1500, "w", max, fps), 50);
            assert.equal(run(drive, 900, "w", max, fps), 80);
            assert.equal(run(drive, 600, "w", max, fps), 100);
            assert.equal(run(drive, 1000, "", max, fps), 100);
            assert.equal(drive.speed, max);
        }
    }
});

test("S를 누르면 감속 후 0.2초 정지하고 후진 한도까지 가속한다", () => {
    const d = new Drive();
    run(d, 3000, "w");
    assert.equal(run(d, 750, "s"), 50);
    assert.ok(d.braking && d.speed > 0);
    assert.equal(run(d, 750, "s"), 0);
    assert.equal(run(d, 200, "s"), 0);
    assert.equal(run(d, 750, "s"), 50);
    assert.ok(!d.braking && d.speed < 0);
    assert.equal(run(d, 750, "s"), 100);
    assert.equal(d.speed, -50);
    assert.equal(run(d, 750, "w"), 0);
    assert.equal(run(d, 1700, "w"), 50);
    assert.ok(d.speed > 0);
});

test("동시 입력과 중립은 현재 속도를 유지하고 브레이크가 우선한다", () => {
    const d = new Drive();
    assert.equal(run(d, 1500, "w"), 50);
    assert.equal(run(d, 300, "ws"), 50);
    assert.equal(run(d, 500, "w "), 0);
    run(d, 1500, "s");
    assert.equal(run(d, 500, ""), 100);
    assert.equal(run(d, 500, "s "), 0);
    assert.equal(d.speed, 0);
});

test("정지 중 방향 전환 키를 놓으면 후진하지 않고 새 입력에 바로 반응한다", () => {
    const d = new Drive();
    run(d, 3000, "w");
    run(d, 1600, "s");
    assert.equal(run(d, 300, ""), 0);
    assert.equal(run(d, 150, "w"), 5);
    assert.equal(speedPercent(79.999, 100, -50), 79);
    assert.equal(speedPercent(-0.01, 100, -50), 1);
});

test("기둥 연석은 옆면이 3px 이내로 스치면 통과하고 정면에서는 저속으로도 막힌다", () => {
    const curb = { isPost: true, body: { left: -5, right: 5, top: -6, bottom: 0 } };
    const tank = (x, y, vx, vy) => ({ body: {
        left: x - 27, right: x + 27, top: y - 24, bottom: y + 24, velocity: { x: vx, y: vy }
    } });
    for (const sign of [-1, 1]) {
        const graze = tank(0, -3 + 24 * sign, 100 * sign, 0);
        assert.equal(shouldCollideWithObstacle(graze, curb), false);
        assert.equal(shouldCollideWithObstacle(graze, { isPost: false }), true);
        assert.equal(shouldCollideWithObstacle(tank(29 * sign, -3, 0, -50 * sign), curb), false);
        assert.equal(shouldCollideWithObstacle(tank(28 * sign, -3, 0, -50 * sign), curb), true);
        assert.equal(shouldCollideWithObstacle(tank(31.99 * sign, -3, -0.1 * sign, 0), curb), true);
        assert.equal(shouldCollideWithObstacle(tank(0, -3 + 26.99 * sign, 0, -0.1 * sign), curb), true);
    }
});

test("벽을 따라 스치는 움직임은 유지하고 정면 충돌은 멈춘다", () => {
    for (const sign of [-1, 1]) {
        const wallX = { ...free, [sign < 0 ? "left" : "right"]: true };
        const wallY = { ...free, [sign < 0 ? "up" : "down"]: true };
        assert.equal(shouldStopOnContact(wallX, { x: sign * 20, y: 90 }), false);
        assert.equal(shouldStopOnContact(wallY, { x: 90, y: sign * 20 }), false);
        assert.equal(shouldStopOnContact(wallX, { x: sign * 90, y: 20 }), true);
        assert.equal(shouldStopOnContact(wallY, { x: 20, y: sign * 90 }), true);
    }
});

test("네 방향 모두 정면에서 15도 이내일 때만 멈추고 대각선으로는 벽을 따라 진행한다", () => {
    for (const [side, dx, dy] of [["right", 1, 0], ["left", -1, 0], ["down", 0, 1], ["up", 0, -1]]) {
        const wall = { ...free, [side]: true };
        for (const speed of [0.1, 50, 161]) {
            for (const degrees of [-45, -20, -14, 0, 14, 20, 45, 90, 180]) {
                const angle = degrees * Math.PI / 180;
                const normal = speed * Math.cos(angle);
                const along = speed * Math.sin(angle);
                const velocity = { x: dx * normal - dy * along, y: dy * normal + dx * along };
                assert.equal(shouldStopOnContact(wall, velocity), Math.abs(degrees) <= 15,
                    `${side} ${degrees}도 속도 ${speed}`);
            }
        }
    }
});

test("모서리에서 멈춘 뒤 후진으로 빠져나갈 수 있다", () => {
    const corner = { ...free, up: true, left: true };
    assert.equal(shouldStopOnContact(corner, { x: -30, y: -80 }), true);
    assert.equal(shouldStopOnContact(corner, { x: -50, y: -50 }), true);
    assert.equal(shouldStopOnContact(corner, { x: 50, y: -50 }), false);
    assert.equal(shouldStopOnContact(corner, { x: 15, y: 40 }), false);
});

test("이동과 선회 속도는 같은 카드로 강화하고 두 번 선택 시 21%로 표시한다", () => {
    const card = UPGRADE_DATA.find(up => up.key === "moveSpeed");
    assert.match(card.name, /선회/);
    const bonuses = [];
    const player = { upgradeMoveSpeed: pct => bonuses.push(pct) };
    card.apply(player);
    card.apply(player);
    assert.deepEqual(bonuses, [0.10, 0.10]);
    assert.equal(cumulativePercent(card.pct, 2), 21);
});
