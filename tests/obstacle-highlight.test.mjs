import test from "node:test";
import assert from "node:assert/strict";
import ObstacleHighlight, { proximity } from "../src/effects/ObstacleHighlight.js";

function fixture() {
    const layer = (x, y, texture) => ({
        x, y, texture, width: 228, height: 156,
        setOrigin() { return this; },
        setDepth() { return this; },
        setTexture(key) { this.texture = key; },
        setAlpha(alpha) { this.alpha = alpha; },
        setVisible(visible) { this.visible = visible; return this; }
    });
    const scene = {
        textures: { exists: () => true },
        add: { image: layer },
        cameras: { main: { worldView: { left: 0, top: 0, right: 1024, bottom: 768 } } },
        m_player: { x: 396, y: 450, body: { x: 366, y: 423, right: 426, bottom: 477 } },
        nightLighting: { visibilityAt: () => 1 }
    };
    const image = Object.assign(layer(300, 300, { key: "house" }), {
        displayOriginX: 106, scaleX: 1, depth: 10, displayHeight: 140, displayWidth: 212
    });
    const rect = { x: 203, y: 222, right: 397, bottom: 300 };
    return { scene, edge: new ObstacleHighlight(scene, image, rect, false) };
}

test("건물 중심 대신 가장 가까운 벽까지의 거리로 강조하고 어둠 속에선 숨긴다", () => {
    const { scene, edge } = fixture();
    assert.equal(proximity(100), 1);
    assert.equal(proximity(200), 0);
    edge.update(scene, 16);
    assert.deepEqual(edge.nearest, { x: 396, y: 300 });
    assert.equal(edge.rim.alpha, 0.46);
    scene.nightLighting.visibilityAt = () => 0;
    edge.update(scene, 16);
    assert.equal(edge.rim.visible, false);
    assert.equal(edge.base.alpha, 0);
});

test("접촉을 유지하면 한 번만 점멸하고 벗어났다가 다시 부딪히면 재생한다", () => {
    const { scene, edge } = fixture();
    const player = scene.m_player;
    player.body.y = 300;
    player.y = 327;
    for (let i = 0; i < 20; i++) {
        edge.contact();
        if (i === 0) assert.equal(edge.rim.texture, edge.keys.hit);
        edge.update(scene, 16);
    }
    assert.equal(edge.rim.texture, edge.keys.near);
    player.body.y += 10;
    edge.update(scene, 16);
    player.body.y -= 10;
    edge.contact();
    assert.equal(edge.rim.texture, edge.keys.hit);
});
