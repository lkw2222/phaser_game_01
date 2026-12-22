import test from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { EventEmitter } from "node:events";
import { STAGES, stageById } from "../src/stages/StageData.js";
import WaveManager from "../src/waves/WaveManager.js";
import EscapeZone from "../src/scenes/EscapeZone.js";
import { showRunResult } from "../src/effects/RunResult.js";
import { VEHICLES } from "../src/units/Vehicles.js";

test("첫 출격은 시골 마을이고 다음 스테이지에 미리보기 이미지가 있다", () => {
    assert.equal(stageById().id, "village");
    assert.equal(stageById("unknown"), STAGES[0]);
    for (const stage of STAGES) {
        assert.equal(stageById(stage.id), stage);
        if (stage !== STAGES[0]) assert.ok(existsSync(new URL(`../public/assets/stages/${stage.preview}.png`, import.meta.url)));
    }
});

// 전투용 Clock이 멈춘 상태에서 결과 화면이 받는 프레임과 버튼 입력을 재현한다.
function resultScene(stage, vehicle, escaped) {
    const events = new EventEmitter();
    const restarts = [], buttons = new Map();
    const widget = (x, y, label) => {
        const node = new EventEmitter();
        for (const method of ["setScrollFactor", "setDepth", "fillStyle", "fillRect", "fillRoundedRect",
            "lineStyle", "strokeRoundedRect", "setOrigin", "lineBetween", "setText", "setAlign",
            "setFixedSize", "setPadding", "setBackgroundColor"]) node[method] = () => node;
        node.setInteractive = () => { buttons.set(label, node); return node; };
        return node;
    };
    showRunResult({
        stage, events, m_player: { vehicle, m_level: 17, m_money: 500 }, m_killCount: 700,
        m_timeText: { text: "15:50" }, cameras: { main: { width: 1024, height: 768 } },
        add: { graphics: widget, image: widget, text: widget, rectangle: widget },
        scene: { restart: data => restarts.push(data) }
    }, escaped);
    const click = label => buttons.get(label).emit("pointerdown", { button: 0 }, 0, 0, { stopPropagation() {} });
    return { events, restarts, click };
}

test("시골 마을 탈출 3초 후 차량만 전달해 송신소에 한 번 출격한다", () => {
    for (const vehicle of VEHICLES) {
        const { events, restarts } = resultScene(STAGES[0], vehicle, true);
        events.emit("postupdate", 2999, 2999);
        assert.equal(restarts.length, 0);
        events.emit("postupdate", 3000, 1);
        events.emit("postupdate", 6500, 3500);
        assert.deepEqual(restarts, [{ stageId: "forest", vehicle }]);
    }
    const interrupted = resultScene(STAGES[0], VEHICLES[0], true);
    interrupted.events.emit("shutdown");
    interrupted.events.emit("postupdate", 4000, 4000);
    assert.equal(interrupted.restarts.length, 0);
});

test("사망 시 현재 스테이지를 재시도하고 최종 탈출 후에는 첫 스테이지부터 다시 시작한다", () => {
    const vehicle = VEHICLES[1];
    for (const stage of STAGES) {
        const result = resultScene(stage, vehicle, false);
        result.events.emit("postupdate", 4000, 4000);
        assert.equal(result.restarts.length, 0);
        result.click("재시작");
        assert.deepEqual(result.restarts, [{ stageId: stage.id, vehicle }]);
    }
    const clear = resultScene(STAGES.at(-1), vehicle, true);
    clear.events.emit("postupdate", 4000, 4000);
    assert.equal(clear.restarts.length, 0);
    clear.click("처음부터");
    assert.deepEqual(clear.restarts, [{ stageId: "village", vehicle }]);
});

test("스테이지별 맵 크기와 출발점, 오른쪽 도로의 탈출 지점을 구분한다", () => {
    for (const [id, size, offset] of [["village", 3072, 0], ["forest", 3456, 280]]) {
        const { width, height, spawn } = stageById(id);
        assert.deepEqual([width, height], [size, size]);
        assert.deepEqual(spawn, { x: size / 2, y: size / 2 + offset });
        const exit = new EscapeZone({ x: size - 850, y: 512 }, [512], width);
        assert.equal(exit.x, size - 196);
    }
});

test("스테이지의 일반 적과 보스 일정을 따르고 재시작 시 진행 시간을 초기화한다", () => {
    const stage = {
        waves: [
            { startMs: 0, intervalMs: 1000, limit: 3, weights: { zombie: 100 } },
            { startMs: 1000, intervalMs: 500, limit: 3, weights: { dog: 100 } }
        ],
        bosses: [{ atMs: 1500, name: "boss" }]
    };
    const seen = [];
    const first = new WaveManager(stage);
    first.advance(1500, 0, type => seen.push(type), boss => seen.push(boss.name));
    assert.deepEqual(seen, ["zombie", "dog", "boss"]);
    const retry = new WaveManager(stage);
    assert.equal(retry.current, stage.waves[0]);
    assert.equal(retry.nextBoss, 0);
    assert.equal(retry.elapsedMs, 0);
});
