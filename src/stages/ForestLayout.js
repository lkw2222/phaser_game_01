// 모든 좌표는 월드 픽셀이다. 지면 그림과 주행 판정, 수풀 배치가 같은 중심선을 따른다.
export const CLEARING = { x: 1728, y: 1728, rx: 460, ry: 410 };
export const EXIT_ROADS = [784, 2672];
const [north, south] = EXIT_ROADS;

// 제어점을 통과하는 Catmull-Rom 곡선. 각 갈림길은 본선과 제어점을 공유한다.
function trail(radius, knots) {
    const points = [];
    for (let i = 0; i < knots.length - 1; i++) {
        const a = knots[i - 1] ?? knots[i], b = knots[i];
        const c = knots[i + 1], d = knots[i + 2] ?? c;
        const steps = Math.ceil(Math.hypot(c[0] - b[0], c[1] - b[1]) / 12);
        for (let j = 0; j < steps; j++) {
            const t = j / steps;
            const at = k => b[k] + 0.5 * t * ((c[k] - a[k]) +
                t * (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k] +
                t * (3 * (b[k] - c[k]) + d[k] - a[k])));
            points.push([at(0), at(1)]);
        }
    }
    points.push(knots[knots.length - 1]);
    return { radius, points };
}

const nw = [625, 920], ne = [2770, 622], sw = [740, 2510], se = [2820, 2790];
const n = [1550, 704], s = [1930, 2620], w = [515, 1660], e = [2990, 1580];

export const TRAILS = [
    // 양쪽 끝을 평탄하게 두어 탈출 지점 전체가 길 안에 들어온다.
    trail(76, [[-80, north], [310, north], nw, [1080, 570], n, [1860, 888],
        [2240, 750], [2480, 472], ne, [3146, north], [3536, north]]),
    trail(76, [[-80, south], [310, south], sw, [1130, 2810], [1480, 2900], s,
        [2330, 2470], se, [3146, south], [3536, south]]),
    trail(52, [nw, [766, 1310], w, [420, 2060], sw]),
    trail(52, [ne, [2620, 1060], e, [2660, 2020], [2720, 2380], se]),
    trail(66, [[1870, -80], [1730, 330], n, [1430, 1040], [1660, 1260], [1728, 1500]]),
    trail(66, [[1728, 1956], [1740, 2130], [1970, 2350], s, [1560, 3140], [1620, 3536]]),
    trail(62, [w, [845, 1510], [1140, 1640], [1452, 1728]]),
    trail(62, [[2004, 1728], [2270, 1830], [2510, 1590], [2740, 1490], e]),
    // 송신탑을 돌아가는 순환로
    trail(53, [[1728, 1500], [1928, 1550], [2004, 1728], [1920, 1880], [1728, 1956],
        [1520, 1880], [1452, 1728], [1530, 1560], [1728, 1500]])
];

export function inClearing(x, y, margin = 0) {
    const { x: cx, y: cy, rx, ry } = CLEARING;
    return ((x - cx) / (rx + margin)) ** 2 + ((y - cy) / (ry + margin)) ** 2 <= 1;
}

export function onTrail(x, y, margin = 0) {
    for (const { radius, points } of TRAILS) {
        const r = radius + margin;
        for (const point of points) {
            const dx = x - point[0];
            if (Math.abs(dx) > r) continue;
            const dy = y - point[1];
            if (dx * dx + dy * dy <= r * r) return true;
        }
    }
    return false;
}

export function surfaceSlide(x, y) {
    if (onTrail(x, y)) return 1;
    return inClearing(x, y) ? 1.1 : 1.3;
}
