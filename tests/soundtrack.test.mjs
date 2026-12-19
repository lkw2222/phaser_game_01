import assert from "node:assert/strict";
import test from "node:test";
import Soundtrack from "../src/audio/Soundtrack.js";

function setup() {
    const node = () => ({ connect() {}, disconnect() {} });
    const context = {
        currentTime: 0,
        createGain: () => ({ ...node(), gain: { setTargetAtTime(value) { this.value = value; } } }),
        createBufferSource: () => ({
            ...node(),
            start(time, offset) { this.offset = offset; },
            stop() { this.stopped = true; }
        })
    };
    const music = new Soundtrack({ context }, { on() {}, once() {} });
    music.load = async key => ({ key });
    const advance = seconds => {
        context.currentTime += seconds;
        music.updateFade();
    };
    return { music, advance };
}

test("시간대별 필드곡보다 보스전과 최종 탈출을 우선한다", () => {
    const { music } = setup();
    const at = (minutes, bosses = 0, escaping = false) => {
        music.battle({ elapsedMs: minutes * 60000, nextBoss: Math.floor(minutes / 5) }, bosses, escaping);
        return music.target;
    };
    assert.equal(at(0), "night");
    assert.equal(at(4.9), "night");
    assert.equal(music.prepared.key, "faces");
    assert.equal(at(5, 1), "faces");
    assert.equal(music.prepared.key, "pressure");
    assert.equal(at(5), "pressure");
    assert.equal(at(10, 2), "faces");
    assert.equal(at(11, 1), "faces");
    assert.equal(at(12), "first-light");
    assert.equal(at(15, 1), "faces");
    assert.equal(music.prepared.key, "escape");
    assert.equal(at(16, 1, true), "escape");
});

test("3초 전환 도중 되돌아가도 기존 루프를 재사용하고 끝난 소스는 정리한다", async () => {
    const { music, advance } = setup();
    await music.play("night");
    advance(1);
    const night = music.voices.get("night").source;
    assert.equal(night.loop, true);
    assert.equal(night.offset, night.loopStart);
    assert.equal(night.loopEnd - night.loopStart, 120);
    await music.play("faces");
    const boss = music.voices.get("faces").source;
    advance(1.5);
    for (const voice of music.voices.values()) assert.ok(Math.abs(voice.level - Math.SQRT1_2) < 1e-6);
    music.play("night");
    advance(3);
    assert.equal(music.voices.size, 1);
    assert.equal(music.voices.get("night").source, night);
    assert.equal(boss.stopped, true);
    music.play(null);
    advance(1);
    assert.equal(night.stopped, true);
    assert.equal(music.voices.size, 0);
});

test("늦게 도착한 보스곡은 이미 시작한 탈출곡을 덮지 않는다", async () => {
    const { music, advance } = setup();
    await music.play("night");
    advance(1);
    let finish;
    const pending = new Promise(resolve => { finish = resolve; });
    music.load = key => key === "faces" ? pending : Promise.resolve({ key });
    const loading = music.play("faces");
    advance(5);
    assert.equal(music.current, "night");
    await music.play("escape");
    finish({ key: "faces" });
    await loading;
    advance(3);
    assert.deepEqual([...music.voices.keys()], ["escape"]);
});
