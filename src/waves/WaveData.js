export const DURATION_MS = 15 * 60_000;

// 생성 간격은 ms, 적 구성은 백분율. 5분과 10분에는 보스와 신규 적이 함께 등장한다.
export const WAVES = [
    { startMs: 0,           intervalMs: 2000, limit:  24, weights: { zombie: 100 } },
    { startMs: 2 * 60_000,  intervalMs: 1000, limit:  36, weights: { zombie: 80, dog: 20 } },
    { startMs: 4 * 60_000,  intervalMs:  700, limit:  48, weights: { zombie: 70, dog: 30 } },
    { startMs: 5 * 60_000,  intervalMs:  850, limit:  60, weights: { zombie: 67, dog: 25, giant: 8 } },
    { startMs: 7 * 60_000,  intervalMs:  600, limit:  80, weights: { zombie: 58, dog: 25, giant: 9, exploder: 8 } },
    { startMs: 9 * 60_000,  intervalMs:  470, limit: 100, weights: { zombie: 55, dog: 25, giant: 10, exploder: 10 } },
    { startMs: 10 * 60_000, intervalMs:  420, limit: 120, weights: { zombie: 52, dog: 25, giant: 10, exploder: 10, screamer: 3 } },
    { startMs: 14 * 60_000, intervalMs:  300, limit: 150, weights: { zombie: 47, dog: 25, giant: 12, exploder: 12, screamer: 4 } }
];

// 분열한 유충 두 마리까지 고려해 2~5분의 체력 증가 폭을 고르게 맞춘다.
export const FOREST_WAVES = [
    { startMs: 0,           intervalMs: 2000, limit:  24, weights: { zombie: 100 } },
    { startMs: 2 * 60_000,  intervalMs: 1080, limit:  36, weights: { zombie: 80, maggot: 20 } },
    { startMs: 4 * 60_000,  intervalMs:  820, limit:  48, weights: { zombie: 67, maggot: 20, bird: 13 } },
    { startMs: 5 * 60_000,  intervalMs:  780, limit:  60, weights: { zombie: 62, maggot: 22, bird: 16 } },
    { startMs: 7 * 60_000,  intervalMs:  600, limit:  80, soldierLimit: 2, weights: { zombie: 60, maggot: 19, bird: 17, soldier: 4 } },
    { startMs: 9 * 60_000,  intervalMs:  470, limit: 100, soldierLimit: 3, weights: { zombie: 56, maggot: 20, bird: 19, soldier: 5 } },
    { startMs: 10 * 60_000, intervalMs:  420, limit: 120, soldierLimit: 4, weights: { zombie: 54, maggot: 20, bird: 21, soldier: 5 } },
    { startMs: 14 * 60_000, intervalMs:  300, limit: 150, soldierLimit: 5, weights: { zombie: 50, maggot: 20, bird: 24, soldier: 6 } }
];
