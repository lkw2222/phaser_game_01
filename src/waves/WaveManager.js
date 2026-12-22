import { DURATION_MS, WAVES } from "./WaveData.js";
import { BOSSES } from "../enemies/BossData.js";

export function pickEnemy(weights, roll = Math.random()) {
    let ticket = roll * 100;
    for (const [type, weight] of Object.entries(weights)) {
        if (ticket < weight) return type;
        ticket -= weight;
    }
    return "zombie";
}

export default class WaveManager {
    constructor({ waves = WAVES, bosses = BOSSES, bossWarningMs = 0 } = {}) {
        this.schedule = waves;
        this.bosses = bosses;
        this.bossWarningMs = bossWarningMs;
        this.speed = 1;
        this.nextBoss = 0;
        this.seek(0);
    }

    get current() {
        return this.schedule[this.index];
    }

    get upcomingBoss() {
        const next = this.bosses[this.nextBoss];
        if (!next || !this.bossWarningMs) return null;
        const remaining = next.atMs - this.elapsedMs;
        return remaining > 0 && remaining <= this.bossWarningMs ? next : null;
    }

    // 개발용 시간 이동은 이미 지나간 생성 횟수를 소급하지 않는다.
    seek(ms) {
        this.elapsedMs = Math.max(0, Math.min(ms, DURATION_MS));
        this.index = 0;
        while (this.current && this.elapsedMs >= this.waveEndMs) this.index++;
        // 여러 구간을 건너뛰면 도착한 구간의 보스만 등장한다. 되감기로 중복 생성하지 않는다.
        while (this.bosses[this.nextBoss + 1]?.atMs <= this.elapsedMs) this.nextBoss++;
        this.pendingMs = 0;
    }

    get waveEndMs() {
        return this.schedule[this.index + 1]?.startMs ?? DURATION_MS;
    }

    advance(deltaMs, activeCount, spawn, spawnBoss) {
        const target = this.elapsedMs + deltaMs * this.speed;
        // 한 프레임이 경계를 넘으면 각 구간에 속한 시간만 해당 간격으로 계산한다.
        while (this.current && this.elapsedMs < target) {
            const { intervalMs, limit, weights } = this.current;
            const end = this.waveEndMs;
            const until = Math.min(target, end);
            this.pendingMs += until - this.elapsedMs;
            this.elapsedMs = until;

            // 상한에 막힌 몫은 버려서 처치 직후 밀린 적이 한꺼번에 나오지 않게 한다.
            const due = Math.floor(this.pendingMs / intervalMs);
            this.pendingMs %= intervalMs;
            for (let i = 0; i < due && activeCount < limit; i++) {
                if (!spawn(pickEnemy(weights))) break;
                activeCount++;
            }
            if (until === end) {
                this.index++;
                this.pendingMs = 0;
            }
        }
        // 일반 웨이브가 끝나도 생존 시간은 계속 기록한다.
        this.elapsedMs = target;
        // 마지막 웨이브 종료 후에도 확인한다. 자리를 찾지 못하면 다음 프레임에 재시도한다.
        while (spawnBoss && this.bosses[this.nextBoss]?.atMs <= target) {
            if (!spawnBoss(this.bosses[this.nextBoss])) break;
            this.nextBoss++;
        }
    }
}
