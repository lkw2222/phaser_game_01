import Bullet from "../effects/Bullet";
import GunBullet from "../effects/GunBullet";
import BradleyRound from "./BradleyRound";
import StrykerRound from "./StrykerRound";
import { CANISTER, SABOT } from "./StrykerAmmo";
import { playObstacleImpact } from "../effects/ObstacleImpact";
import { muzzleFlash } from "../effects/CombatEffects";

/**
 * 무기 스펙 데이터
 * 새 무기를 추가할 때는 여기에 항목을 추가하면 된다
 */
export const WEAPON_DATA = {
    "cannon" : {
        label: "주포",
        bulletClass : Bullet,
        soundKey : "artillery_shot",
        soundConfig : { volume: 0.8, detune: -400 },
        fireDelay : 1500, // 발사 간격(ms)
        maxAmmo : 30 // 기본 상태에서 양쪽 모두 연속 사용 약 45초
    },
    "machinegun" : {
        label: "보조", menuLabel: "기관총",
        bulletClass : GunBullet,
        soundKey : "machinegun_shot",
        soundConfig : { volume: 0.7, detune: 800 },
        fireDelay : 150,
        maxAmmo : 300
    },
    canister: { ...CANISTER, bulletClass: StrykerRound },
    sabot: { ...SABOT, bulletClass: StrykerRound },
    m242: {
        label: "M242", menuLabel: "M242 부시마스터", bulletClass: BradleyRound,
        soundKey: "gunship-40", soundConfig: { volume: 0.44, rate: 1.35 },
        fireDelay: 300, maxAmmo: 120, speed: 800,
        damage: 22, splash: 9, radius: 44
    },
    tow: {
        label: "TOW", bulletClass: BradleyRound, guided: true,
        soundKey: "tow-launch", soundConfig: { volume: 0.58 },
        fireDelay: 2400, maxAmmo: 8, speed: 320,
        damage: 320, splash: 140, radius: 128
    }
};

export default class Weapon {
    constructor(scene, owner, name) {
        const data = WEAPON_DATA[name];

        this.m_scene = scene;
        this.m_owner = owner;
        this.m_name = name;
        this.label = data.label;
        this.m_BulletClass = data.bulletClass;
        this.m_fireDelay = data.fireDelay;
        this.m_maxAmmo = data.maxAmmo;
        this.m_ammo = data.maxAmmo;
        this.m_sound = scene.sound.add(data.soundKey, data.soundConfig);
        this.m_emptySound = scene.sound.add("empty_weapon", { volume: 0.6 });
    }

    /**
     * 발사. 탄약이 없으면 딸깍 소리만 내고 false를 반환한다
     */
    fire(pointer) {
        if (this.m_ammo <= 0) {
            this.m_emptySound.play();
            return false;
        }

        const skills = this.m_owner.skills;
        if (!skills.roll("saveAmmo")) this.m_ammo--;
        pointer.updateWorldPoint(this.m_scene.cameras.main);
        this.shoot(pointer);
        if (skills.roll("doubleShot")) {
            const target = { worldX: pointer.worldX, worldY: pointer.worldY };
            this.m_scene.time.delayedCall(65, () => this.shoot(target));
        }
        return true;
    }

    shoot(pointer) {
        this.m_sound.play();
        const turret = this.m_scene.m_turret;
        turret.aimAt(pointer);
        if (this.m_BulletClass === BradleyRound || this.m_BulletClass === StrykerRound) {
            const data = WEAPON_DATA[this.m_name];
            const muzzle = data.guided ? turret.secondaryMuzzle() : turret.muzzle();
            new this.m_BulletClass(this.m_scene, muzzle, pointer, data);
            return;
        }
        const heavy = this.m_name === "cannon";
        const muzzle = heavy ? turret.muzzle() : turret.secondaryMuzzle();
        const contact = this.m_scene.village.routes.firstContact(this.m_owner, muzzle);
        if (contact) {
            playObstacleImpact(this.m_scene, contact, heavy, this.m_owner.m_stats.splashRadius, this.m_owner);
        } else {
            // Inside the tank silhouette the pointer can be behind the offset sprite.
            const nearTank = Math.hypot(pointer.worldX - turret.x, pointer.worldY - turret.y) < 48;
            const bearing = heavy || nearTank ? turret.bearing
                : Math.atan2(pointer.worldY - muzzle.y, pointer.worldX - muzzle.x);
            muzzleFlash(this.m_scene, muzzle, bearing, heavy);
            new this.m_BulletClass(this.m_scene, muzzle, bearing);
        }
    }

    /**
     * 탄약 보급 (최대치를 넘지 않음)
     */
    addAmmo(amount) {
        this.m_ammo = Math.min(this.m_maxAmmo, this.m_ammo + amount);
    }
}
