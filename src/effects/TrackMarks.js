import { modelHeading, PITCH } from "../units/TankArmor";
import { BASE_TURN_RATE } from "../units/Movement";

const SPACING = 5.5;
const LIFE_MS = 3800;
const HALF_GAUGE = 24;
const END = 37;

// 차체와 같은 투영을 써서 양쪽 궤도의 접지점을 지면에 고정한다.
function pose(player) {
    const angle = modelHeading(player.rotation);
    return { x: player.x, y: player.y, cos: Math.cos(angle), sin: Math.sin(angle) };
}

function contact(p, side, end) {
    return {
        x: p.x + side * HALF_GAUGE * p.cos - end * END * p.sin,
        y: p.y + (side * HALF_GAUGE * p.sin + end * END * p.cos) * PITCH
    };
}

export default class TrackMarks {
    constructor(scene, player) {
        this.wheeled = player.drive.wheeled;
        this.graphics = scene.add.graphics().setDepth(0);
        this.dust = scene.add.graphics().setDepth(3);
        this.last = pose(player);
        this.tracks = [-1, 1].map(side => ({ side, carry: 0, dustDistance: 0 }));
        this.marks = [];
        this.elapsedMs = 0;
    }

    update(player, delta) {
        this.elapsedMs += delta;
        const now = pose(player);
        const prev = this.last;
        // 두 방향 벡터의 외적으로 ±180도 경계를 넘어도 회전 방향을 유지한다.
        const turn = Math.sign(prev.cos * now.sin - prev.sin * now.cos);
        const direction = Math.sign(player.m_currentSpeed);
        const strength = turn ? Math.min(1, Math.abs(player.body.angularVelocity) / (BASE_TURN_RATE * 1.6)) : 0;
        const drift = player.drive.drifting;
        const slipSide = Math.sign(player.drive.travelAngle - player.angle);
        for (const track of this.tracks) {
            const { side } = track;
            // 제자리에서는 두 궤도가 반대로 회전한다. 후진 시에는 바깥쪽이 바뀐다.
            const end = direction || -turn * side;
            const outside = !direction || side === (drift && slipSide ? slipSide : -turn * direction);
            const skid = drift ? (outside ? 1 : 0.7) : strength * (outside ? 1 : 0.5);
            // 같은 끝점을 전후 프레임에서 비교해 기어 전환 시 차체를 가로지르는 자국을 방지한다.
            const a = contact(prev, side, end);
            const b = contact(now, side, end);
            const dx = b.x - a.x, dy = b.y - a.y;
            const distance = Math.hypot(dx, dy / PITCH);
            if (!distance) continue;
            if (distance > 64) {
                track.carry = track.dustDistance = 0;
                continue;
            }
            for (let d = SPACING - track.carry; d <= distance; d += SPACING) {
                const x = a.x + dx * d / distance, y = a.y + dy * d / distance;
                const paved = player.scene.village.isPaved(x, y);
                track.dustDistance += SPACING;
                const dust = drift || track.dustDistance >= (skid > 0.3 ? 10 : 16);
                if (dust) track.dustDistance = 0;
                this.marks.push({
                    x, y, cos: now.cos, sin: now.sin, side, end, skid, paved, dust, drift,
                    time: this.elapsedMs, seed: Math.random() * Math.PI * 2
                });
            }
            track.carry = (track.carry + distance) % SPACING;
        }
        this.last = now;
        const g = this.graphics.clear();
        this.dust.clear();
        while (this.marks.length && this.elapsedMs - this.marks[0].time >= LIFE_MS) this.marks.shift();
        for (const mark of this.marks) {
            const age = this.elapsedMs - mark.time;
            const { x, y, cos, sin, skid, paved } = mark;
            const fade = Math.min(1, (LIFE_MS - age) / 2500);
            const alpha = fade * ((paved ? 0.36 : 0.52) + 0.35 * skid);
            const width = mark.drift ? 10 : 6;
            const tx = width * cos, ty = width * sin * PITCH;
            const color = paved ? 0x171c22 : 0x332114;
            if (this.wheeled) {
                // 타이어가 굴러간 방향으로 가느다란 고무 자국 두 줄을 잇는다.
                const w = mark.drift ? 3.5 : 2;
                for (const n of [-1, 1]) {
                    const px = x + n * w * cos, py = y + n * w * sin * PITCH;
                    g.lineStyle(w + 1, color, alpha * (0.48 + 0.5 * skid))
                        .lineBetween(px - 3.5 * sin, py + 3.5 * cos * PITCH, px + 3.5 * sin, py - 3.5 * cos * PITCH);
                }
                if (mark.dust && age < 900) drawDust(this.dust, mark, age);
                continue;
            }
            // 넓은 눌림 자국 위에 궤도 마디와 흙이 밀린 가장자리를 따로 그린다.
            const thickness = PITCH / Math.hypot(cos, sin * PITCH);
            g.lineStyle((mark.drift ? 8 : 6) * thickness, color, alpha * (mark.drift ? 0.63 : 0.32))
                .lineBetween(x - tx, y - ty, x + tx, y + ty);
            g.lineStyle((2.6 + 0.6 * skid) * thickness, color, alpha).lineBetween(x - tx, y - ty, x + tx, y + ty);
            if (skid && !paved) {
                g.fillStyle(0xc59452, 0.55 * skid * fade)
                    .fillRect(x + tx * mark.side * 1.35, y + ty * mark.side * 1.35, 3, 2);
            }
            if (mark.dust && age < 900) drawDust(this.dust, mark, age);
        }
    }
}

function drawDust(g, mark, age) {
    const { x, y, cos, sin, side, end, skid, paved, seed } = mark;
    const t = age / (520 + skid * 380);
    if (t >= 1) return;
    const drift = t * (2 - t);
    const spread = side * (7 + (mark.drift ? 58 : 40) * skid);
    const vx = cos * spread - sin * end * 12;
    const vy = (sin * spread + cos * end * 12) * PITCH;
    const alpha = (1 - t) ** 1.6 * (paved ? 0.34 : 0.56) * (1 + skid * 0.75);
    const size = (5 + 13 * t) * (1 + 0.8 * skid);
    const px = x + vx * drift, py = y + vy * drift - 18 * t;
    // 작은 먼지 덩어리는 바깥쪽으로 퍼지며 위로 뜨고, 흙 알갱이는 포물선을 그리며 떨어진다.
    for (let i = 0; i < 4; i++) {
        const a = seed + i * 2.4;
        const cx = px + Math.cos(a) * size * 0.61, cy = py + Math.sin(a) * size * 0.4;
        const radius = size * (0.85 - i * 0.1);
        g.fillStyle(paved ? 0xb7b1a3 : 0xb5864e, alpha * 0.58).fillCircle(cx, cy, radius);
        g.fillStyle(paved ? 0xe3dcd0 : 0xf1c887, alpha * 0.4).fillCircle(cx, cy - radius * 0.4, radius * 0.68);
    }
    if (!skid || t >= 0.75) return;
    const u = t / 0.75;
    for (let i = 0; i < 4; i++) {
        const a = seed + i * 2.4;
        const cx = x + (vx * 1.6 + Math.cos(a) * 16) * u;
        const cy = y + (vy * 1.6 + Math.sin(a) * 11) * u - (48 + i * 12) * u * (1 - u);
        g.fillStyle(i % 2 ? 0x4b3525 : 0xe7be80, (1 - u) * skid * (paved ? 0.52 : 1))
            .fillRect(Math.round(cx), Math.round(cy), i % 2 ? 3 : 2, 2);
    }
}
