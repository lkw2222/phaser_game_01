/**
 * 상점 아이템 정의.
 * 아이템을 추가하려면 이 배열에 항목 하나만 추가하면 된다.
 * - price : 가격(돈)
 * - apply : Player에 효과 적용. 실제로 효과가 있었으면 true, (이미 가득 등) 없으면 false 반환.
 *           false면 돈을 차감하지 않는다.
 */
export const SHOP_DATA = [
    { key: "mainAmmo", name: "주포 탄약 충전", price: 18,  apply: (p) => p.refillMainAmmo() },
    { key: "subAmmo",  name: "보조 탄약 충전", price: 18,  apply: (p) => p.refillSubAmmo() },
    { key: "hp",       name: "체력 회복",      price: 180, apply: (p) => p.healFull() },
];
