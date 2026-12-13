const SPLASH_RADIUS_BONUS = 0.05;
const MOVE_SPEED_BONUS = 0.10;
const SUB_PIERCE_CHANCE = 0.10;
const pierceChanceText = `${Math.round(SUB_PIERCE_CHANCE * 100)}%`;

// 발사할 때 한 번만 판정하고, 성공하면 스킬 레벨만큼 적을 통과한다.
export function rollSubPierce(level, roll = Math.random()) {
    return roll < SUB_PIERCE_CHANCE ? level : 0;
}

/**
 * 레벨업 업그레이드 카드 정의.
 * 카드를 추가하려면 이 배열에 항목 하나만 추가하면 된다.
 * - pct  : 1회당 증가율 (누적 효과 계산 및 카드 설명에 사용)
 * - cardText, summary: 퍼센트로 누적되지 않는 효과의 카드 및 일시정지 문구
 * - apply: Player의 업그레이드 메서드 호출
 */
export const UPGRADE_DATA = [
    { key: "damage",      name: "공격력",     pct: 0.15, apply: (p) => p.upgradeDamage(0.15) },
    { key: "fireRate",    name: "공격 속도",   pct: 0.12, apply: (p) => p.upgradeFireRate(0.12) },
    { key: "moveSpeed",   name: "이동·선회 속도", pct: MOVE_SPEED_BONUS, apply: (p) => p.upgradeMoveSpeed(MOVE_SPEED_BONUS) },
    { key: "maxHp",       name: "최대 체력",   pct: 0.20, apply: (p) => p.upgradeMaxHp(0.20) },
    { key: "maxAmmo",     name: "최대 탄약",   pct: 0.20, apply: (p) => p.upgradeMaxAmmo(0.20) },
    { key: "bulletSpeed", name: "탄속",       pct: 0.15, apply: (p) => p.upgradeBulletSpeed(0.15) },
    { key: "splashRadius", name: "폭발 범위",  pct: SPLASH_RADIUS_BONUS, apply: (p) => p.upgradeSplashRadius(SPLASH_RADIUS_BONUS) },
    {
        key: "subPierce", name: "보조무기 관통",
        apply: (p) => p.upgradeSubPierce(),
        cardText: (n) => `확률 ${pierceChanceText}\n${n} → ${n + 1}마리`,
        summary: (n) => `${pierceChanceText} 확률로 ${n}마리 관통`
    },
];

/**
 * 업그레이드 목록에서 중복 없이 count개를 랜덤으로 뽑는다.
 * (원본 배열은 건드리지 않도록 복사본을 섞는다)
 */
export function pickRandomUpgrades(count) {
    return Phaser.Utils.Array.Shuffle([...UPGRADE_DATA]).slice(0, count);
}

/**
 * n회 적용 시 누적 효과(%)를 반환한다. 매회 곱연산(1+pct)이므로 (1+pct)^n - 1.
 */
export function cumulativePercent(pct, n) {
    return Math.round((Math.pow(1 + pct, n) - 1) * 100);
}
