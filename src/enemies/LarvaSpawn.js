import { ENEMY_DATA } from "./EnemyData.js";
import { entry } from "../weapons/ProjectileCollision.js";

// 부모를 중심으로 서로 반대편을 먼저 시도한다. 벽 옆에서는 같은 쪽의 빈 자리로 퍼진다.
export function splitPositions(origin, footprints, bounds) {
    const { bodyWidth, bodyHeight } = ENEMY_DATA.larva;
    const w = bodyWidth / 2, h = bodyHeight / 2;
    const positions = [];
    for (const radius of [19, 32]) {
        for (let i = 0; i < 16; i++) {
            const angle = (Math.floor(i / 2) + (i % 2) * 8) * Math.PI / 8;
            const dx = Math.round(radius * Math.cos(angle)), dy = Math.round(radius * Math.sin(angle));
            const x = origin.x + dx, y = origin.y + dy;
            if (x < bounds.left + w || x > bounds.right - w ||
                y < bounds.top + h || y > bounds.bottom - h) continue;
            if (positions.some(p => Math.abs(p.x - x) < bodyWidth && Math.abs(p.y - y) < bodyHeight)) continue;
            if (footprints.some(rect => entry(origin, dx, dy, rect, w, h) !== Infinity)) continue;
            positions.push({ x, y });
            if (positions.length === 2) return positions;
        }
    }
    return positions;
}
