import test from "node:test";
import assert from "node:assert/strict";
import { bulletContacts, resolveBullets } from "../src/weapons/ProjectileCollision.js";

function body(left, top, width, height, wall = false) {
    return { left, right: left + width, top, bottom: top + height, enable: true,
        gameObject: { x: left, active: true, m_canHit: !wall, wall } };
}

const obstacles = { contains: target => target.wall };
const bullet = { prev: { x: -1, y: -1 }, x: 99, y: -1, width: 2, height: 2 };

test("고속탄은 얇은 연석과 적을 입사 순서로 판정하고 같은 위치라면 연석을 먼저 맞힌다", () => {
    const pole = body(44, -3, 10, 6, true);
    const near = body(25, -5, 10, 10), far = body(74, -5, 10, 10);
    const same = body(44, -4, 10, 8);
    const targets = [far, same, near, pole];
    const hits = bulletContacts(bullet, targets, obstacles);
    assert.deepEqual(hits.map(h => h.target), [near, pole, same, far].map(o => o.gameObject));
    assert.equal(hits[1].x, 44);
    const reverse = { ...bullet, prev: { x: 99, y: -1 }, x: -1 };
    assert.equal(bulletContacts(reverse, [pole], obstacles)[0].x, 54);
});

test("탄두가 스친 밑동에만 충돌하며 비스듬히 지날 때는 선분 밖의 물체를 건너뛴다", () => {
    const trunk = body(35, 35, 28, 16, true);
    const side = body(10, 35, 10, 16, true);
    const diagonal = { ...bullet, y: 99 };
    const hits = bulletContacts(diagonal, [side, trunk], obstacles);
    assert.equal(hits.length, 1);
    assert.deepEqual([hits[0].x, hits[0].y], [35, 35]);
    assert.equal(bulletContacts(bullet, [body(45, 2, 10, 6, true)], obstacles).length, 0);
    assert.equal(bulletContacts(bullet, [body(45, 1, 10, 6, true)], obstacles).length, 1);
});

test("관통과 도비탄으로 이미 맞은 적은 건너뛰고 관통이 끝나면 뒤의 적을 타격하지 않는다", () => {
    const bodies = [10, 26, 45, 66, 80].map(x => body(x, -4, 10, 8));
    const hit = [];
    const shot = {
        body: bullet, active: true, x: 0, y: 0,
        hitTargets: new Set([bodies[0].gameObject]), bounced: new Set([bodies[1].gameObject]),
        setPosition(x, y) { this.x = x; this.y = y; },
        hit(target) { hit.push(target); this.active = hit.length < 2; }
    };
    resolveBullets({
        m_bullets: { getChildren: () => [shot] },
        physics: { overlapRect: () => bodies.slice().reverse() },
        village: { obstacles }
    });
    assert.deepEqual(hit, [bodies[2].gameObject, bodies[3].gameObject]);
});
