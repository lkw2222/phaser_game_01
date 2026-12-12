const CELL = 16;

// Zombies share a distance map. Rebuild it only when the player changes cells
// and a zombie actually needs to detour around a footprint.
export default class VillageRoutes {
    constructor(width, height, footprints, clearance = 13) {
        this.columns = width / CELL;
        this.rows = height / CELL;
        this.footprints = footprints;
        this.padded = footprints.map(rect => Phaser.Geom.Rectangle.Inflate(
            Phaser.Geom.Rectangle.Clone(rect), clearance, clearance
        ));
        const count = this.columns * this.rows;
        this.blocked = new Uint8Array(count);
        this.next = new Int32Array(count);
        this.queue = new Int32Array(count);
        this.steps = [-1, 1, -this.columns, this.columns];
        const edge = Math.max(CELL, clearance);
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
        if (size > 36) {
            if (!this.boss) this.boss = new VillageRoutes(this.columns * CELL, this.rows * CELL, this.footprints, 32);
            return this.boss;
        }
        if (!this.wide) this.wide = new VillageRoutes(this.columns * CELL, this.rows * CELL, this.footprints, 20);
        return this.wide;
    }

    center(index) {
        return {
            x: (index % this.columns + 0.5) * CELL,
            y: (Math.floor(index / this.columns) + 0.5) * CELL
        };
    }

    index(point) {
        return Math.floor(point.y / CELL) * this.columns + Math.floor(point.x / CELL);
    }

    clear(from, to, rectangles = this.footprints) {
        const line = new Phaser.Geom.Line(from.x, from.y, to.x, to.y);
        const left = Math.min(from.x, to.x), right = Math.max(from.x, to.x);
        const top = Math.min(from.y, to.y), bottom = Math.max(from.y, to.y);
        for (const rect of rectangles) {
            if (rect.x > right || rect.right < left || rect.y > bottom || rect.bottom < top) continue;
            if (Phaser.Geom.Intersects.LineToRectangle(line, rect)) return false;
        }
        return true;
    }

    firstContact(from, to, rectangles = this.footprints) {
        const line = new Phaser.Geom.Line(from.x, from.y, to.x, to.y);
        const contacts = [];
        for (const rect of rectangles) {
            Phaser.Geom.Intersects.GetLineToRectangle(line, rect, contacts);
        }
        const distance = point => Phaser.Math.Distance.BetweenPoints(from, point);
        return contacts.sort((a, b) => distance(a) - distance(b))[0];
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

    rebuild(goal) {
        this.goal = goal;
        this.next.fill(-1);
        this.next[goal] = goal;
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
                this.queue[this.tail++] = neighbor;
            }
        }
        return this.next[index] >= 0;
    }

    waypoint(enemy, player) {
        if (this.clear(enemy, player, this.padded)) return player;
        const goal = this.index(player);
        if (goal !== this.goal) this.rebuild(goal);
        let index = this.index(enemy);
        // An off-center approach can put the zombie in a boundary cell.
        if (this.blocked[index]) {
            for (const step of this.steps) {
                const neighbor = index + step;
                if (!this.findPathTo(neighbor)) continue;
                const exit = this.center(neighbor);
                if (this.clear(enemy, exit)) return exit;
            }
            return enemy;
        }
        this.findPathTo(index);
        let target = this.center(index);
        for (let i = 0; i < 8 && this.next[index] >= 0; i++) {
            index = this.next[index];
            const candidate = this.center(index);
            if (!this.clear(enemy, candidate, this.padded)) break;
            target = candidate;
        }
        return target;
    }
}
