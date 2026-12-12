const SPLASH_RADIUS_BONUS = 0.05;

/**
 * 레벨업 업그레이드 카드 정의.
 * 카드를 추가하려면 이 배열에 항목 하나만 추가하면 된다.
 * - pct  : 1회당 증가율 (누적 효과 계산 및 카드 설명에 사용)
 * - apply: Player의 업그레이드 메서드 호출
 */
export const UPGRADE_DATA = [
    { key: "damage",      name: "공격력",     pct: 0.15, apply: (p) => p.upgradeDamage(0.15) },
    { key: "fireRate",    name: "공격 속도",   pct: 0.12, apply: (p) => p.upgradeFireRate(0.12) },
    { key: "moveSpeed",   name: "이동 속도",   pct: 0.10, apply: (p) => p.upgradeMoveSpeed(0.10) },
    { key: "maxHp",       name: "최대 체력",   pct: 0.20, apply: (p) => p.upgradeMaxHp(0.20) },
    { key: "maxAmmo",     name: "최대 탄약",   pct: 0.20, apply: (p) => p.upgradeMaxAmmo(0.20) },
    { key: "bulletSpeed", name: "탄속",       pct: 0.15, apply: (p) => p.upgradeBulletSpeed(0.15) },
    { key: "splashRadius", name: "폭발 범위",  pct: SPLASH_RADIUS_BONUS, apply: (p) => p.upgradeSplashRadius(SPLASH_RADIUS_BONUS) },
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
