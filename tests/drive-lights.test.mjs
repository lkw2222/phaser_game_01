import test from "node:test";
import assert from "node:assert/strict";
import { beamStrength, DriveLights, headlightVisibility } from "../src/effects/DriveLights.js";

function createLights() {
    const scene = {
        textures: { exists: () => true },
        make: { image: () => ({
            setAlpha(alpha) { this.alpha = alpha; return this; },
            setVisible(visible) { this.visible = visible; return this; },
            setScale(scale) { this.scale = scale; return this; },
            setPosition(x, y) { this.x = x; this.y = y; }
        }) }
    };
    return new DriveLights({ scene, scaleX: 1.5, scaleY: 1.5, roof: { rotation: 0 }, add() {} }, 0.56, 18);
}

test("전조등은 앞쪽으로 넓어지고 양쪽 가장자리와 끝에서 사라진다", () => {
    assert.equal(beamStrength(-5, 0), 0);
    assert.equal(beamStrength(30, 25), 0);
    assert.ok(beamStrength(150, 25) > 0);
    assert.equal(beamStrength(150, 25), beamStrength(150, -25));
    assert.ok(beamStrength(150, 0) > beamStrength(260, 0));
    assert.equal(beamStrength(310, 0), 0);
});

test("차체가 제자리에서 회전하면 추가 시야도 앞쪽으로만 회전한다", () => {
    const lights = createLights();
    for (let i = 0; i < 8; i++) {
        const angle = i * Math.PI / 4;
        lights.armor.roof.rotation = Math.atan2(Math.sin(angle) * 0.56, Math.cos(angle));
        lights.update(angle, 1, false, false);
        const x = Math.sin(angle) * 275;
        const y = -Math.cos(angle) * 275;
        assert.ok(headlightVisibility(x, y, lights) > 0.2);
        assert.equal(headlightVisibility(-x, -y, lights), 0);
        assert.equal(headlightVisibility(y, -x, lights), 0);
    }
});

test("제동과 후진은 방향을 바꾸지 않고 후면 등화만 바꾼다", () => {
    const lights = createLights();
    lights.update(0, 1, false, false);
    const pair = lights.front[0];
    const original = pair.tail.alpha;
    const night = pair.head.scale;
    lights.update(0, 1, true, false);
    assert.ok(pair.tail.alpha > original);
    assert.equal(pair.reverse.visible, false);
    lights.update(0, 1, false, true);
    assert.equal(pair.tail.alpha, original);
    assert.ok(lights.front.every(side => side.reverse.visible));
    assert.equal(lights.fy, -1);
    lights.update(0, 0, false, false);
    assert.ok(pair.head.scale < night);
    assert.equal(pair.reverse.visible, false);
});
