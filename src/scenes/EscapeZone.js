// 도로 양끝의 전봇대 안쪽에 둔다. 전차 중심이 표시된 사각형에 들어오면 탈출한다.
export default class EscapeZone {
    constructor(player, roads, mapWidth) {
        this.halfWidth = 64;
        this.halfHeight = 44;
        let nearest = Infinity;
        for (const y of roads) {
            for (const x of [196, mapWidth - 196]) {
                const distance = Math.hypot(x - player.x, y - player.y);
                // 처치 위치가 출구 바로 앞이면 다른 도로로 유도한다.
                if (distance < 600 || distance >= nearest) continue;
                nearest = distance;
                this.x = x;
                this.y = y;
                this.direction = x < mapWidth / 2 ? -1 : 1;
            }
        }
    }

    distanceTo(player) {
        const dx = Math.max(0, Math.abs(player.x - this.x) - this.halfWidth);
        const dy = Math.max(0, Math.abs(player.y - this.y) - this.halfHeight);
        return Math.hypot(dx, dy);
    }
}
