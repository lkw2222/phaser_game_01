import { BOSSES } from "../enemies/BossData.js";

// 각 MP3 앞뒤에 0.5초씩 순환 구간을 복사해 인코더 경계가 재생되지 않게 했다.
const PADDING = 0.5;
const PERIOD = { ready: 82.5, night: 120, pressure: 140, "first-light": 112, faces: 340 / 3, escape: 70 };
const VOLUME = 0.32;
const FADE_SECONDS = 3;
const PREPARE_MS = 20_000;

export function fieldTrack(elapsedMs, bosses = BOSSES) {
    if (elapsedMs >= bosses[1]?.atMs) return "first-light";
    if (elapsedMs >= bosses[0]?.atMs) return "pressure";
    return "night";
}

// 씬을 바꿔도 재생 중인 곡을 이어받고 Phaser의 음소거와 탭 전환을 따른다.
export default class Soundtrack {
    constructor(sound, events) {
        this.context = sound.context;
        this.voices = new Map();
        if (!this.context) return;
        this.bus = this.context.createGain();
        this.bus.gain.value = VOLUME;
        this.bus.connect(sound.destination);
        events.on("step", this.updateFade, this);
        events.once("destroy", () => {
            events.off("step", this.updateFade, this);
            this.target = null;
            this.prepared = null;
            for (const voice of this.voices.values()) this.stop(voice);
            this.bus.disconnect();
        });
    }

    battle(waves, bossCount, escaping) {
        const bosses = waves.bosses ?? BOSSES;
        const field = fieldTrack(waves.elapsedMs, bosses);
        this.play(escaping ? "escape" : bossCount ? "faces" : field);
        if (escaping) return;
        if (bossCount) {
            this.prepare(waves.elapsedMs >= bosses[bosses.length - 1]?.atMs ? "escape" : field);
        } else if (bosses[waves.nextBoss]?.atMs - waves.elapsedMs <= PREPARE_MS) {
            this.prepare("faces");
        }
    }

    // 긴 음원을 모두 PCM으로 보관하지 않고 다음 한 곡만 미리 준비한다.
    prepare(key) {
        if (!this.context || this.prepared?.key === key || this.voices.has(key)) return;
        this.prepared = { key, buffer: this.load(key) };
    }

    async load(key) {
        try {
            const response = await fetch(`assets/sounds/music/${key}.mp3`);
            if (!response.ok) throw Error(`HTTP ${response.status}`);
            return await this.context.decodeAudioData(await response.arrayBuffer());
        } catch (error) {
            console.warn(`배경음악 로드 실패 (${key})`, error);
            return null;
        }
    }

    play(key) {
        if (!this.context || key === this.target) return;
        this.target = key;
        if (!key || this.voices.has(key)) {
            this.fadeTo(key);
            return;
        }
        const prepared = this.prepared?.key === key ? this.prepared.buffer : null;
        this.prepared = null;
        return this.start(key, prepared);
    }

    async start(key, prepared) {
        // 미리 불러오지 못한 곡은 실제 전환 시 한 번 더 요청한다.
        const buffer = (await prepared) ?? await this.load(key);
        if (!buffer || this.target !== key || this.voices.has(key)) return;
        const source = this.context.createBufferSource();
        source.buffer = buffer;
        source.loop = true;
        source.loopStart = PADDING;
        source.loopEnd = PADDING + PERIOD[key];
        const gain = this.context.createGain();
        gain.gain.value = 0;
        source.connect(gain);
        gain.connect(this.bus);
        source.start(0, PADDING);
        this.voices.set(key, { key, source, gain, level: 0 });
        this.fadeTo(key);
    }

    fadeTo(key) {
        this.current = key;
        this.started = this.context.currentTime;
        this.duration = key && this.voices.size > 1 ? FADE_SECONDS : 1;
        for (const voice of this.voices.values()) voice.from = voice.level;
    }

    updateFade() {
        if (!this.duration) return;
        const now = this.context.currentTime;
        const t = Math.min(1, (now - this.started) / this.duration);
        // 빠른 재전환도 현재 음량에서 시작하며 각 게인의 제곱합을 유지한다.
        const mix = Math.sin(t * Math.PI / 2) ** 2;
        for (const voice of this.voices.values()) {
            const active = voice.key === this.current;
            if (!active && t === 1) {
                this.stop(voice);
                continue;
            }
            voice.level = Math.sqrt(voice.from ** 2 * (1 - mix) + (active ? mix : 0));
            voice.gain.gain.setTargetAtTime(voice.level, now, 0.02);
        }
        if (t === 1) this.duration = 0;
    }

    setQuiet(quiet) {
        this.bus?.gain.setTargetAtTime(VOLUME * (quiet ? 0.35 : 1), this.context.currentTime, 0.12);
    }

    stop({ source, gain, key }) {
        source.stop();
        source.disconnect();
        gain.disconnect();
        this.voices.delete(key);
    }
}
