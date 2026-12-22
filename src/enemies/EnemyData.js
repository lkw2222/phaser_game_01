// WaveData의 종류 키를 사용한다. 시간은 ms, 크기와 거리는 px 단위다.
export const ENEMY_DATA = {
    zombie: {
        texture: "zombie",
        walkAnimation: "zombie_walk",
        frameWidth: 34, frameHeight: 40, walkRate: 4,
        bodyWidth: 20,
        bodyHeight: 22,
        footOffset: 17,
        shadowWidth: 19,
        shadowHeight: 7,
        hpBarWidth: 26,

        hp: 100,
        speed: 25,
        damage: [2, 3],
        range: 50,
        attackIntervalMs: 1000,
        stunMs: 150,
        exp: 2,
        reward: [2, 4]
    },
    maggot: {
        texture: "maggot", folder: "forest", walkAnimation: "maggot_crawl",
        frameWidth: 60, frameHeight: 40, walkRate: 6,
        bodyWidth: 34, bodyHeight: 22, footOffset: 16,
        shadowWidth: 42, shadowHeight: 9, hpBarWidth: 34,
        hp: 90, speed: 22, damage: [4, 6], range: 52,
        attackIntervalMs: 1250, stunMs: 120, exp: 2, reward: [2, 3]
    },
    larva: {
        texture: "larva", folder: "forest", walkAnimation: "larva_crawl",
        frameWidth: 32, frameHeight: 24, walkRate: 10,
        bodyWidth: 18, bodyHeight: 12, footOffset: 10,
        shadowWidth: 22, shadowHeight: 6, hpBarWidth: 17,
        hp: 22, speed: 52, damage: [1, 2], range: 41,
        attackIntervalMs: 950, stunMs: 100, exp: 1, reward: [1, 1]
    },
    bird: {
        texture: "bird", folder: "forest", walkAnimation: "bird_fly", flying: true,
        frameWidth: 76, frameHeight: 64, walkRate: 9,
        bodyWidth: 24, bodyHeight: 18, footOffset: 28,
        shadowWidth: 25, shadowHeight: 8, hpBarWidth: 24,
        hp: 46, speed: 60, damage: [3, 5], range: 44,
        attackIntervalMs: 1200, stunMs: 150, exp: 3, reward: [3, 4]
    },
    soldier: {
        texture: "soldier", folder: "forest", walkAnimation: "soldier_walk",
        frameWidth: 64, frameHeight: 52, walkRate: 4,
        bodyWidth: 22, bodyHeight: 28, footOffset: 23,
        shadowWidth: 26, shadowHeight: 8, hpBarWidth: 28,
        hp: 110, speed: 22, range: 270, damage: [14, 18], aimMs: 1350,
        rocketSpeed: 155, blastRadius: 46, attackIntervalMs: 5400,
        stunMs: 140, exp: 6, reward: [6, 9]
    },
    dog: {
        texture: "dog", walkAnimation: "dog_run",
        frameWidth: 52, frameHeight: 32, walkRate: 11,
        bodyWidth: 24, bodyHeight: 14, footOffset: 12,
        shadowWidth: 30, shadowHeight: 6, hpBarWidth: 22,
        hp: 50, speed: 65, damage: [2, 4], range: 48,
        attackIntervalMs: 800, stunMs: 150,
        exp: 2, reward: [2, 3]
    },
    giant: {
        texture: "giant", walkAnimation: "giant_walk",
        frameWidth: 96, frameHeight: 84, walkRate: 3,
        bodyWidth: 36, bodyHeight: 36, footOffset: 37,
        shadowWidth: 52, shadowHeight: 13, hpBarWidth: 52,
        hp: 500, speed: 15, damage: [10, 15], range: 64,
        attackIntervalMs: 1500, stunMs: 80,
        exp: 10, reward: [10, 15]
    },
    exploder: {
        texture: "exploder", walkAnimation: "exploder_walk",
        frameWidth: 68, frameHeight: 56, walkRate: 6,
        bodyWidth: 30, bodyHeight: 28, footOffset: 24,
        shadowWidth: 34, shadowHeight: 9, hpBarWidth: 34,
        hp: 80, speed: 40, damage: [20, 30], range: 60,
        attackIntervalMs: 1000, stunMs: 150,
        fuseMs: 900, blastRadius: 100,
        exp: 4, reward: [4, 6]
    },
    screamer: {
        texture: "screamer", walkAnimation: "screamer_walk",
        frameWidth: 64, frameHeight: 56, walkRate: 5,
        bodyWidth: 18, bodyHeight: 22, footOffset: 24,
        shadowWidth: 20, shadowHeight: 6, hpBarWidth: 30,
        hp: 150, speed: 20, damage: [2, 3], range: 50,
        attackIntervalMs: 1000, stunMs: 150,
        screamRange: 220, screamMs: 1000, screamIntervalMs: 8000, summonCount: 3,
        screamBoostMs: 5000, screamSpeedPercent: 30,
        exp: 8, reward: [8, 12]
    }
};
