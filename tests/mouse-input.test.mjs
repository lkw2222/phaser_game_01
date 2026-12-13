import test from "node:test";
import assert from "node:assert/strict";
import { EventEmitter } from "node:events";
import { bindMouseInput } from "../src/utils/mouseManager.js";

function setup() {
    const scene = { input: new EventEmitter(), game: { events: new EventEmitter() }, events: new EventEmitter() };
    const player = {
        held: 0,
        mouseButtonDown(pointer) { this.held |= pointer.buttons; },
        releaseMouseButtons(buttons = 0) { this.held &= buttons; }
    };
    bindMouseInput(scene, player);
    return { scene, player };
}

test("화면 밖에서 우클릭을 놓거나 포커스를 잃으면 새로 누르기 전까지 입력을 취소한다", () => {
    const { scene, player } = setup();
    for (const event of ["pointerupoutside", "gameout", "blur", "hidden"]) {
        scene.input.emit("pointerdown", { buttons: 2 });
        assert.equal(player.held, 2);
        const emitter = event === "blur" || event === "hidden" ? scene.game.events : scene.input;
        emitter.emit(event);
        scene.input.emit("pointermove", { buttons: 2 });
        assert.equal(player.held, 0, event);
    }
    scene.events.emit("shutdown");
    assert.equal(scene.game.events.listenerCount("blur"), 0);
    assert.equal(scene.game.events.listenerCount("hidden"), 0);
});

test("동시 클릭 중 놓은 버튼만 해제하고 누락된 해제는 다음 이동에서 처리한다", () => {
    const { scene, player } = setup();
    scene.input.emit("pointerdown", { buttons: 3 });
    scene.input.emit("pointerup", { buttons: 2 });
    assert.equal(player.held, 2);
    scene.input.emit("pointermove", { buttons: 0 });
    assert.equal(player.held, 0);
    scene.m_isPaused = true;
    scene.input.emit("pointerdown", { buttons: 2 });
    assert.equal(player.held, 0);
    scene.m_isPaused = false;
    scene.m_isGameOver = true;
    scene.input.emit("pointerdown", { buttons: 2 });
    assert.equal(player.held, 0);
});
