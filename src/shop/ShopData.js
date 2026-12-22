import { AMMO_ITEM, HP_ITEM } from "../items/Supplies.js";
import { SMOKE_ITEMS } from "../items/Smoke.js";
import { ARTILLERY_ITEM } from "../items/Artillery.js";
import { GUNSHIP_ITEM } from "../items/Gunship.js";
import { DECOY_ITEM } from "../items/Decoy.js";
import { NAPALM_ITEM } from "../items/Napalm.js";

/**
 * 상점 아이템 정의.
 * 아이템을 추가하려면 이 배열에 항목 하나만 추가하면 된다.
 * - price : 가격(돈)
 * - apply : Player에 효과 적용. 실제로 효과가 있었으면 true, (이미 가득 등) 없으면 false 반환.
 *           false면 돈을 차감하지 않는다.
 */
export const SHOP_DATA = [
    AMMO_ITEM,
    HP_ITEM,
    DECOY_ITEM,
    ARTILLERY_ITEM,
    NAPALM_ITEM,
    GUNSHIP_ITEM,
    ...SMOKE_ITEMS
];
