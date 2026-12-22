import { SKILLS, SPLASH_DAMAGE_BONUS, availableUpgrades, masteryPercent, pickRandomUpgrades, rollSubPierce } from "./UpgradeData.js";

// 한 판에만 유지되는 효과와 재사용 시간. 씬이 멈추면 advance도 멈춘다.
export default class SkillState {
    constructor(player) {
        this.player = player;
        this.levels = player.m_upgradeCounts;
        this.rerollUsed = false;
        this.frenzyKills = 0;
        this.frenzy = this.evade = this.evadeCooldown = this.supplyCooldown = 0;
        this.repairTime = 0;
        this.prevented = 0;
        this.expRemainder = 0;
        this.moneyRemainder = 0;
    }

    canReroll(choices) {
        return !this.rerollUsed && choices.length > 0 &&
            availableUpgrades(this.levels, this.player.vehicle?.loadout).some(up => !choices.includes(up));
    }

    reroll(choices, random = Math.random) {
        if (!this.canReroll(choices)) return null;
        const next = pickRandomUpgrades(this.levels, null, random, this.player.vehicle?.loadout, choices);
        this.rerollUsed = true;
        return next;
    }

    value(key) {
        return SKILLS[key].values[this.levels[key] - 1] || 0;
    }

    roll(key, random = Math.random) {
        return !!this.levels[key] && random() * 100 < this.value(key);
    }

    rollPierce(random = Math.random) {
        const chance = this.value("pierce");
        return rollSubPierce(this.player.m_stats.subPierce, random(), chance ? chance / 100 : undefined);
    }

    get movement() {
        return this.evade ? 1 + this.value("evade") / 100 : 1;
    }

    get fireRate() {
        return this.frenzy ? 1 + this.value("frenzy") / 100 : 1;
    }

    // 공격력과 폭발 범위 보너스를 모두 적용한 뒤 발사 시점에 한 번만 반올림한다.
    splashDamage(base) {
        const multiplier = (1 + SPLASH_DAMAGE_BONUS) ** (this.levels.splashRadius || 0);
        return Math.round(base * this.player.m_stats.damage * multiplier);
    }

    onKill(exp = 0, money = 0) {
        if (this.levels.frenzy && ++this.frenzyKills === 20) {
            this.frenzyKills = 0;
            this.frenzy = 5000;
        }
        // 1 미만의 추가 보상은 100분의 1 단위로 각각 다음 처치에 이월한다.
        const bonus = masteryPercent(this.levels.mastery);
        this.expRemainder += exp * bonus;
        this.moneyRemainder += money * bonus;
        exp += Math.floor(this.expRemainder / 100);
        money += Math.floor(this.moneyRemainder / 100);
        this.expRemainder %= 100;
        this.moneyRemainder %= 100;
        return { exp, money };
    }

    onHit(damage) {
        this.repairTime = 0;
        if (this.levels.evade && !this.evadeCooldown) {
            this.evade = 3000;
            this.evadeCooldown = 10000;
        }
        // 작은 근접 피해에도 감소율이 유지되도록 소수 부분을 이월한다.
        this.prevented += damage * this.value("armor");
        const reduction = Math.floor(this.prevented / 100);
        this.prevented %= 100;
        return damage - reduction;
    }

    get repairing() {
        return this.levels.repair && this.repairTime >= 5000 && this.player.m_hp < this.player.m_maxHp;
    }

    advance(delta) {
        const p = this.player;
        this.frenzy = Math.max(0, this.frenzy - delta);
        this.evade = Math.max(0, this.evade - delta);
        this.evadeCooldown = Math.max(0, this.evadeCooldown - delta);
        this.supplyCooldown = Math.max(0, this.supplyCooldown - delta);
        this.repairTime += delta;
        if (this.levels.repair) {
            while (this.repairTime >= 6000) {
                this.repairTime -= 1000;
                p.m_hp = Math.min(p.m_maxHp, p.m_hp + Math.round(p.m_maxHp * this.value("repair") / 100));
            }
        } else this.repairTime = Math.min(5000, this.repairTime);
        if (this.levels.supply && !this.supplyCooldown) {
            const weapons = [p.m_mainWeapon, p.m_subWeapon];
            if (weapons.some(w => w.m_ammo <= w.m_maxAmmo * 0.1)) {
                for (const w of weapons) w.addAmmo(Math.round(w.m_maxAmmo * this.value("supply") / 100));
                this.supplyCooldown = 60000;
            }
        }
    }
}

export function weaponDamage(skills, enemy, base, distance, direct, boss, random = Math.random) {
    if (direct && skills.roll("instant", random)) {
        return boss ? { damage: base * 3, critical: true } : { damage: enemy.m_hp, instant: true };
    }
    const critical = skills.roll("critical", random);
    const execute = enemy.m_hp <= enemy.stats.hp * 0.3 ? skills.value("execute") : 0;
    const range = skills.value("range") * Math.min(1, distance / 400);
    return {
        damage: Math.round(base * (critical ? 2 : 1) * (1 + execute / 100) * (1 + range / 100)),
        critical
    };
}

export function nearTargets(origin, enemies, routes, radius) {
    return enemies.filter(e => e !== origin && e.active && e.m_canHit
        && (e.x - origin.x) ** 2 + (e.y - origin.y) ** 2 <= radius ** 2 && routes.clear(origin, e));
}

export function bounceTargets(origin, enemies, routes, level) {
    const distance = e => (e.x - origin.x) ** 2 + (e.y - origin.y) ** 2;
    return nearTargets(origin, enemies, routes, 150)
        .sort((a, b) => distance(a) - distance(b)).slice(0, 2 + level);
}
