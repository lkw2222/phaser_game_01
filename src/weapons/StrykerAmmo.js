export const CANISTER = {
    label: "캐니스터탄", soundKey: "artillery_shot", soundConfig: { volume: 0.8, detune: 90 },
    fireDelay: 1200, maxAmmo: 40, speed: 850, range: 350, damage: 35,
    spread: Math.PI / 4, pellets: 15
};

export const SABOT = {
    label: "날탄", soundKey: "artillery_shot", soundConfig: { volume: 0.88, detune: -235 },
    fireDelay: 1800, maxAmmo: 25, speed: 1850, range: 1000, damage: 250, piercing: true
};

export function pelletCount(level = 0) {
    return CANISTER.pellets + 2 * level;
}
