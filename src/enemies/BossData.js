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
