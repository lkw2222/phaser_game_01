import RTree from "phaser/src/structs/RTree.js";

const CELL = 16;

// Zombies share a distance map. Rebuild it only when the player changes cells
// and a zombie actually needs to detour around a footprint.
export default class VillageRoutes {
    constructor(width, height, footprints, clearance = 13, footprintTree = new RTree().load(footprints)) {
        this.columns = width / CELL;
        this.rows = height / CELL;
        this.clearance = clearance;
        this.footprints = footprints;
        this.padded = footprints.map(rect => Phaser.Geom.Rectangle.Inflate(
            Phaser.Geom.Rectangle.Clone(rect), clearance, clearance
        ));
        this.footprintTree = footprintTree;
        this.paddedTree = new RTree().load(this.padded);
        const count = this.columns * this.rows;
        this.blocked = new Uint8Array(count);
        this.next = new Int32Array(count);
        this.distance = new Uint16Array(count);
        this.queue = new Int32Array(count);
        this.lookAhead = new Int32Array(8);
        this.steps = [-1, 1, -this.columns, this.columns];
        const edge = Math.max(CELL, clearance);
        this.searchRadius = Math.ceil(edge / CELL) + 1;
        // 각 셀에서 모든 장애물을 조회하는 대신 중심점이 사각형에 속한 구간을 칠한다.
        this.blocked.fill(1);
        this.fillCells(edge, edge, width - edge, height - edge, 0);
        for (const rect of this.padded) {
            this.fillCells(rect.x, rect.y, rect.right, rect.bottom, 1);
        }
    }

    fillCells(left, top, right, bottom, value) {
        const x0 = Math.max(0, Math.ceil(left / CELL - 0.5));
        const y0 = Math.max(0, Math.ceil(top / CELL - 0.5));
        const x1 = Math.min(this.columns - 1, Math.floor(right / CELL - 0.5));
        const y1 = Math.min(this.rows - 1, Math.floor(bottom / CELL - 0.5));
        if (x0 > x1) return;
        for (let y = y0; y <= y1; y++) {
            const row = y * this.columns;
            this.blocked.fill(value, row + x0, row + x1 + 1);
        }
    }

    // 덩치가 큰 적끼리는 넓은 통로만 허용하는 별도 거리 지도를 공유한다.
    forBody(stats) {
        const size = Math.max(stats.bodyWidth, stats.bodyHeight);
        if (size <= 24) return this;
        const group = size > 36 ? "boss" : "wide";
        if (!this[group]) {
            this[group] = new VillageRoutes(this.columns * CELL, this.rows * CELL,
                this.footprints, size > 36 ? 32 : 20, this.footprintTree);
        }
        return this[group];
    }

    center(index) {
        return {
            x: (index % this.columns + 0.5) * CELL,
            y: (Math.floor(index / this.columns) + 0.5) * CELL
        };
    }

    index(point) {
        const x = Math.max(0, Math.min(this.columns - 1, Math.floor(point.x / CELL)));
        const y = Math.max(0, Math.min(this.rows - 1, Math.floor(point.y / CELL)));
        return y * this.columns + x;
    }

    // 고정된 밑동의 인덱스는 모든 적과 탄도가 공유하고 이동 여유 공간만 체격별로 나눈다.
    candidates(from, to, rectangles = this.footprints) {
        if (rectangles !== this.footprints && rectangles !== this.padded) return rectangles;
        const tree = rectangles === this.padded ? this.paddedTree : this.footprintTree;
        return tree.search({
            minX: Math.min(from.x, to.x), minY: Math.min(from.y, to.y),
            maxX: Math.max(from.x, to.x), maxY: Math.max(from.y, to.y)
        });
    }

    clear(from, to, rectangles) {
        const candidates = this.candidates(from, to, rectangles);
        if (!candidates.length) return true;
        const line = new Phaser.Geom.Line(from.x, from.y, to.x, to.y);
        for (const rect of candidates) {
            if (Phaser.Geom.Intersects.LineToRectangle(line, rect)) return false;
        }
        return true;
    }

    firstContact(from, to, rectangles) {
        const candidates = this.candidates(from, to, rectangles);
        if (!candidates.length) return;
        const line = new Phaser.Geom.Line(from.x, from.y, to.x, to.y);
        const contacts = [];
        for (const rect of candidates) {
            Phaser.Geom.Intersects.GetLineToRectangle(line, rect, contacts);
        }
        let nearest, distance = Infinity;
        for (const point of contacts) {
            const squared = (point.x - from.x) ** 2 + (point.y - from.y) ** 2;
            if (squared < distance) {
                nearest = point;
                distance = squared;
            }
        }
        return nearest;
    }

    spawn(view, player) {
        const first = Phaser.Math.Between(0, this.blocked.length - 1);
        for (let n = 0; n < this.blocked.length; n++) {
            const index = (first + n * 7919) % this.blocked.length;
            if (this.blocked[index]) continue;
            const point = this.center(index);
            if (view.contains(point.x, point.y) && Phaser.Math.Distance.BetweenPoints(point, player) >= 300) {
                return point;
            }
        }
        return null;
    }

    rebuild(goal, requested = goal) {
        this.requested = requested;
        this.goal = goal;
        this.next.fill(-1);
        this.next[goal] = goal;
        this.distance[goal] = 0;
        this.queue[0] = goal;
        this.head = 0;
        this.tail = 1;
    }

    // 가장 먼 적에게 닿을 때까지만 탐색한다. 같은 목표 셀을 향하는 다음 적은 큐를 이어 쓴다.
    findPathTo(index) {
        if (this.blocked[index] && index !== this.goal) return false;
        while (this.next[index] === -1 && this.head < this.tail) {
            const current = this.queue[this.head++];
            for (const step of this.steps) {
                const neighbor = current + step;
                if (this.blocked[neighbor] || this.next[neighbor] !== -1) continue;
                this.next[neighbor] = current;
                this.distance[neighbor] = this.distance[current] + 1;
                this.queue[this.tail++] = neighbor;
            }
        }
        return this.next[index] >= 0;
    }

    // 충각이나 일반 연막탄으로 밑동에 밀착하면 벽 쪽 속도를 주지 않고 여유 공간부터 확보한다.
    escapePadding(point, candidates) {
        const { x, y } = point;
        for (const rect of candidates) {
            if (!rect.contains(x, y)) continue;
            const exit = { x, y };
            if (x < rect.left + this.clearance) exit.x = rect.left - 1;
            if (x > rect.right - this.clearance) exit.x = rect.right + 1;
            if (y < rect.top + this.clearance) exit.y = rect.top - 1;
            if (y > rect.bottom - this.clearance) exit.y = rect.bottom + 1;
            if (this.clear(exit, exit, this.padded) && this.clear(point, exit)) return exit;
        }
    }

    // 모서리를 스칠 때 실제 위치는 통과 가능해도 그 칸의 중심은 막혀 있을 수 있다.
    // 이때 먼저 발견한 칸으로 되돌아가지 않도록 남은 경로까지 비교한다.
    nearbyCell(point, index, approaching) {
        const col = index % this.columns, row = Math.floor(index / this.columns);
        const obstacles = approaching ? this.padded : this.footprints;
        let best = -1, cost = Infinity;
        for (let radius = 1; radius <= this.searchRadius && best === -1; radius++) {
            for (let y = Math.max(0, row - radius); y <= Math.min(this.rows - 1, row + radius); y++) {
                for (let x = Math.max(0, col - radius); x <= Math.min(this.columns - 1, col + radius); x++) {
                    const cell = y * this.columns + x;
                    if (this.blocked[cell]) continue;
                    const center = this.center(cell);
                    if (!this.clear(point, center, obstacles)) continue;
                    if (approaching && !this.findPathTo(cell)) continue;
                    const distance = Math.hypot(center.x - point.x, center.y - point.y)
                        + (approaching ? this.distance[cell] * CELL : 0);
                    if (distance < cost) {
                        cost = distance;
                        best = cell;
                    }
                }
            }
        }
        return best;
    }

    waypoint(enemy, player) {
        const candidates = this.candidates(enemy, player, this.padded);
        if (this.clear(enemy, player, candidates)) return player;
        const exit = this.escapePadding(enemy, candidates);
        if (exit) return exit;
        const goal = this.index(player);
        if (goal !== this.requested) {
            // 전차가 바짝 붙은 벽이나 맵 경계 안쪽을 대형 적의 출발 칸으로 열지 않는다.
            const open = this.blocked[goal] ? this.nearbyCell(player, goal, false) : goal;
            if (open < 0) return enemy;
            this.rebuild(open, goal);
        }
        let index = this.index(enemy);
        if (this.blocked[index]) index = this.nearbyCell(enemy, index, true);
        if (index < 0 || !this.findPathTo(index)) return enemy;
        // 직선으로 갈 수 있는 가장 먼 지점부터 검사해 긴 통로에서는 한 번에 통과한다.
        let count = 0;
        for (let cell = index; count < this.lookAhead.length && cell !== this.goal;) {
            cell = this.next[cell];
            this.lookAhead[count++] = cell;
        }
        while (count) {
            const candidate = this.center(this.lookAhead[--count]);
            if (this.clear(enemy, candidate, this.padded)) return candidate;
        }
        return this.center(index);
    }
}
