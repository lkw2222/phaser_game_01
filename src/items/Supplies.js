import { SMOKE_ITEMS } from "./Smoke.js";
import { ARTILLERY_ITEM } from "./Artillery.js";
import { GUNSHIP_ITEM } from "./Gunship.js";
import { DECOY_ITEM } from "./Decoy.js";
import { NAPALM_ITEM } from "./Napalm.js";

export const HEAL_PERCENT = 30;
export const AMMO_ITEM = {
    key: "ammo", name: "탄약 충전", description: "주포와 보조무기 탄약 모두 충전",
    color: "#ffcc5a", price: 300, apply: refillAllAmmo
};
export const HP_ITEM = {
    key: "hp", name: `체력 ${HEAL_PERCENT}% 회복`, description: `최대 체력의 ${HEAL_PERCENT}% 회복`,
    color: "#60ffc1", price: 540, apply: restoreHealth
};

// 1만 번당 기대 드롭 수. 보관용은 상점과 같은 아이템 정의를 사용한다.
export const DROPS = [
    { item: AMMO_ITEM, weight: 200 },
    { item: HP_ITEM, weight: 100 },
    ...SMOKE_ITEMS.map(item => ({ item, weight: 20, store: true })),
    { item: DECOY_ITEM, weight: 20, store: true },
    { item: NAPALM_ITEM, weight: 10, store: true },
    { item: ARTILLERY_ITEM, weight: 30, store: true },
    { item: GUNSHIP_ITEM, weight: 5, store: true }
];

// 처치 한 번에 한 번만 추첨한다.
export function pickSupply(roll = Math.random()) {
    let threshold = 0;
    for (const { item, weight } of DROPS) {
        threshold += weight;
        if (roll < threshold / 10000) return item.key;
    }
    return null;
}

export function restoreHealth(player) {
    if (player.m_hp >= player.m_maxHp || player.m_isDead) return false;
    const amount = Math.round(player.m_maxHp * HEAL_PERCENT / 100);
    player.m_hp = Math.min(player.m_maxHp, player.m_hp + amount);
    return true;
}

export function refillAllAmmo(player) {
    // 한쪽이 충전돼도 다른 쪽을 반드시 확인한다.
    const main = player.refillMainAmmo();
    const sub = player.refillSubAmmo();
    return main || sub;
}
