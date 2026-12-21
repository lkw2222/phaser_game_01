// 보스는 일반 웨이브의 추첨과 개체 수 상한에서 제외한다.
const common = {
    speed: 20, damage: [20, 30], stunMs: 0,
    bodyWidth: 56, bodyHeight: 48, shadowHeight: 17, hpBarWidth: 0,
    walkRate: 6, frameWidth: 184, frameHeight: 144, footOffset: 64,
    partsSize: 96
};

export const BOSSES = [
    {
        ...common, atMs: 5 * 60_000, name: "굶주린 사냥꾼", color: 0xffae55,
        texture: "weaver", walkAnimation: "weaver_walk", shadowWidth: 86, footOffset: 46,
        hp: 3000, exp: 50, reward: [100, 100],
        patterns: ["rush"], attackIntervalMs: 3200
    },
    {
        ...common, atMs: 10 * 60_000, name: "통곡의 어미", color: 0x62e5dc,
        texture: "brood", walkAnimation: "brood_walk", shadowWidth: 102, footOffset: 55,
        hp: 6000, exp: 100, reward: [200, 200],
        patterns: ["burst", "rush"], attackIntervalMs: 2700
    },
    {
        ...common, atMs: 15 * 60_000, name: "천 개의 얼굴", color: 0xff6576,
        texture: "hive", walkAnimation: "hive_walk", shadowWidth: 122, isFinal: true,
        hp: 12000, exp: 200, reward: [500, 500],
        patterns: ["web", "rush", "burst"], attackIntervalMs: 2200,
        enrageAt: 0.5
    }
];

export const FOREST_BOSSES = [
    {
        ...common, atMs: 5 * 60_000, name: "언덕의 딸", color: 0xff6377,
        texture: "hill-daughter", folder: "forest", walkAnimation: "daughter_crawl",
        frameWidth: 224, frameHeight: 160, walkRate: 9, footOffset: 51, shadowWidth: 132,
        hp: 3000, speed: 29, exp: 50, reward: [100, 100],
        patterns: ["gaze"], attackIntervalMs: 3400
    },
    {
        ...common, atMs: 10 * 60_000, name: "철을 먹는 자", color: 0xffab5e,
        texture: "iron-leech", folder: "forest", walkAnimation: "leech_crawl",
        frameWidth: 240, frameHeight: 176, walkRate: 7, footOffset: 52, shadowWidth: 146,
        hp: 6000, speed: 33, exp: 100, reward: [200, 200],
        patterns: ["bite"], attackIntervalMs: 2300,
        burrowDamage: 600, surfaceMs: 4000, drainMultiplier: 6
    },
    {
        ...common, atMs: 15 * 60_000, name: "성난 임금체불 노동자", color: 0xff8054,
        texture: "saw-worker", folder: "forest", walkAnimation: "worker_walk",
        frameWidth: 208, frameHeight: 224, footOffset: 78, shadowWidth: 115,
        hp: 12000, speed: 39, exp: 200, reward: [500, 500], isFinal: true,
        patterns: ["sweep", "charge"], attackIntervalMs: 2100, enrageAt: 0.5
    }
];
