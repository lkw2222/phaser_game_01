import { pelletCount } from "../weapons/StrykerAmmo.js";

const SPLASH_RADIUS_BONUS = 0.05;
export const SPLASH_DAMAGE_BONUS = 0.15;
const MOVE_SPEED_BONUS = 0.10;
const SUB_PIERCE_CHANCE = 0.10;
const pierceChanceText = `${Math.round(SUB_PIERCE_CHANCE * 100)}%`;

export function masteryPercent(level = 0) {
    return level * 25;
}

// 발사할 때 한 번만 판정하고, 성공하면 스킬 레벨만큼 적을 통과한다.
export function rollSubPierce(level, roll = Math.random(), chance = SUB_PIERCE_CHANCE) {
    return roll < chance ? level : 0;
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
    {
        key: "splashRadius", name: "폭발 범위", pct: SPLASH_RADIUS_BONUS,
        apply: p => p.upgradeSplashRadius(SPLASH_RADIUS_BONUS),
        cardText: n => `폭발 반경 +${SPLASH_RADIUS_BONUS * 100}%  ·  누적 +${cumulativePercent(SPLASH_RADIUS_BONUS, n + 1)}%\n` +
            `범위 피해 +${SPLASH_DAMAGE_BONUS * 100}%  ·  누적 +${cumulativePercent(SPLASH_DAMAGE_BONUS, n + 1)}%`,
        summary: n => `반경 +${cumulativePercent(SPLASH_RADIUS_BONUS, n)}% · 피해 +${cumulativePercent(SPLASH_DAMAGE_BONUS, n)}%`
    },
    {
        key: "subPierce", name: "보조무기 관통",
        apply: (p) => p.upgradeSubPierce(),
        cardText: (n, chance) => `확률 ${chance ? chance + "%" : pierceChanceText}\n${n} → ${n + 1}마리`,
        summary: (n) => `${pierceChanceText} 확률로 ${n}마리 관통`
    },
    {
        key: "mastery", name: "전투 숙련", maxLevel: 3,
        cardText: n => `처치 경험치와 획득 금액\n+${masteryPercent(n)}% → +${masteryPercent(n + 1)}%`,
        summary: n => `경험치·돈 +${masteryPercent(n)}%`
    },
];

export const BASIC_MAX = 5;
export const UNLOCK_AT = 3;
export const ADVANCED_MAX = 3;
export const BRANCH_LIMIT = 4;

// 카드, ESC 요약, 전투 판정 모두 같은 레벨별 수치를 사용한다.
function skill(parent, name, values, describe) {
    return { parent, name, values, describe };
}

export const SKILLS = {
    critical: skill("damage", "치명타", [20, 25, 30], v => `${v}% 확률로\n피해 2배`),
    execute: skill("damage", "처형자", [60, 80, 100], v => `체력 30% 이하인 적에게\n피해 +${v}%`),
    frenzy: skill("fireRate", "광폭화", [50, 65, 80], v => `20마리 처치마다 5초간\n공격 속도 +${v}%`),
    doubleShot: skill("fireRate", "추가 공격", [15, 20, 25], v => `${v}% 확률로 탄약 소모 없이\n한 발 더 발사`),
    ram: skill("moveSpeed", "돌파", [60, 90, 120], v => `최고 속도 80% 이상에서\n충돌 피해 ${v} · 밀쳐내기`),
    evade: skill("moveSpeed", "긴급 기동", [50, 65, 80], v => `피격 후 3초간 이동·선회\n+${v}% · 재사용 10초`),
    repair: skill("maxHp", "자동 수리", [2, 3, 4], v => `5초간 무피격 시\n초당 최대 체력 ${v}% 회복`),
    armor: skill("maxHp", "철벽", [20, 25, 30], v => `받는 피해 ${v}% 감소`),
    saveAmmo: skill("maxAmmo", "탄약 절약", [25, 35, 45], v => `${v}% 확률로\n탄약 소모 없음`),
    supply: skill("maxAmmo", "긴급 보급", [30, 40, 50], v => `잔탄 10% 이하 시 양쪽 탄약\n${v}% 회복 · 재사용 60초`),
    range: skill("bulletSpeed", "장거리 특화", [50, 65, 80], v => `이동 거리에 따라 피해 증가\n400px에서 최대 +${v}%`),
    instant: skill("bulletSpeed", "즉사", [1, 2, 3], v => `직격 시 ${v}% 확률로 즉사\n보스는 피해 3배`),
    chain: skill("splashRadius", "연쇄 폭발", [20, 30, 40], v => `주포 폭발로 처치 시 ${v}%\n확률로 재폭발 · 최대 3회`),
    fire: skill("splashRadius", "백린탄", [10, 15, 20], (v, n) => `주포 착탄 지점에 ${n + 2}초간\n화염 지대 · 초당 피해 ${v}`),
    pierce: skill("subPierce", "관통 강화", [35, 45, 55], (v, n, loadout) =>
        `${loadout?.main === "canister" ? "주무기" : "보조무기"} 관통 확률을\n${v}%로 증가`),
    bounce: skill("subPierce", "도비탄", [70, 80, 90], (v, n, loadout) =>
        `첫 관통 시 주변 ${n + 2}마리에게\n${loadout?.main === "canister" ? "산탄 1개 공격력" : "공격력"}의 ${v}% 피해`)
};
export const ADVANCED = Object.entries(SKILLS).map(([key, data]) => ({
    key, ...data, summary: (n, loadout) => data.describe(data.values[n - 1], n, loadout)
}));

export function maxLevel(up) {
    return up.maxLevel ?? (up.parent ? ADVANCED_MAX : BASIC_MAX);
}

export function hasAdvanced(key) {
    return ADVANCED.some(up => up.parent === key);
}

export function branches(counts) {
    return ADVANCED.filter(up => counts[up.key]);
}

// 같은 스킬 계열과 해금 조건을 유지한다. 추첨과 획득이 동일한 카드 객체를 사용해야 한다.
const canisterPierce = {
    ...UPGRADE_DATA.find(up => up.key === "subPierce"),
    name: "주무기 관통",
    cardText: (n, chance) => `발사당 ${chance ? chance + "%" : pierceChanceText} 확률로\n산탄마다 ${n} → ${n + 1}마리 관통`
};

const morePellets = {
    key: "pellets", name: "산탄 수 증가",
    cardText: n => `캐니스터탄 한 발당 산탄 +2개\n${pelletCount(n)}개 → ${pelletCount(n + 1)}개`,
    summary: n => `발당 ${pelletCount(n)}개`
};

export function basicUpgrades(loadout) {
    const basic = UPGRADE_DATA.filter(up => !loadout?.disabledSkills?.includes(up.key));
    if (loadout?.main === "canister") {
        return [...basic.map(up => up.key === "subPierce" ? canisterPierce : up), morePellets];
    }
    return basic;
}

export function availableUpgrades(counts, loadout) {
    const owned = branches(counts);
    const basic = basicUpgrades(loadout).filter(up => (counts[up.key] || 0) < maxLevel(up));
    const advanced = ADVANCED.filter(up => {
        if (loadout?.disabledSkills?.includes(up.parent)) return false;
        if (counts[up.key]) return counts[up.key] < maxLevel(up);
        return counts[up.parent] >= UNLOCK_AT && owned.length < BRANCH_LIMIT
            && !owned.some(other => other.parent === up.parent);
    });
    return [...basic, ...advanced];
}

export function pickRandomUpgrades(counts, unlocked, random = Math.random, loadout, previous = []) {
    const pool = availableUpgrades(counts, loadout);
    // 첫 추첨은 새로 해금한 두 갈래를, 다시 뽑기는 직전에 없던 카드를 우선한다.
    const priority = pool.filter(up => previous.length ? !previous.includes(up) : unlocked && up.parent === unlocked);
    const choices = [];
    for (const group of [priority, pool.filter(up => !priority.includes(up))]) {
        while (group.length && choices.length < 3) {
            // 보유 스킬은 레벨과 관계없이 추첨권 2장. 한 번 뽑히면 두 장 모두 제외한다.
            const tickets = group.flatMap(up => counts[up.key] ? [up, up] : [up]);
            const picked = tickets[Math.floor(random() * tickets.length)];
            choices.push(picked);
            group.splice(group.indexOf(picked), 1);
        }
    }
    return choices;
}

export function acquireUpgrade(player, up) {
    const counts = player.m_upgradeCounts;
    if (!availableUpgrades(counts, player.vehicle?.loadout).includes(up)) return false;
    up.apply?.(player);
    counts[up.key] = (counts[up.key] || 0) + 1;
    player.unlocked = counts[up.key] === UNLOCK_AT && hasAdvanced(up.key) ? up.key : null;
    return true;
}

/**
 * n회 적용 시 누적 효과(%)를 반환한다. 매회 곱연산(1+pct)이므로 (1+pct)^n - 1.
 */
export function cumulativePercent(pct, n) {
    return Math.round((Math.pow(1 + pct, n) - 1) * 100);
}
