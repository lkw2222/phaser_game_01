import Bullet from "../effects/Bullet";
import GunBullet from "../effects/GunBullet";

/**
 * 무기 스펙 데이터
 * 새 무기를 추가할 때는 여기에 항목을 추가하면 된다
 */
export const WEAPON_DATA = {
    "cannon" : {
        bulletClass : Bullet,
        soundKey : "artillery_shot",
        soundConfig : { volume: 0.8, detune: -400 },
        fireDelay : 1500, // 발사 간격(ms)
        maxAmmo : 10 // 최대 탄약
    },
    "machinegun" : {
        bulletClass : GunBullet,
        soundKey : "machinegun_shot",
        soundConfig : { volume: 0.7, detune: 800 },
        fireDelay : 150,
        maxAmmo : 150
    }
};

export default class Weapon {
    constructor(scene, owner, name) {
        const data = WEAPON_DATA[name];

        this.m_scene = scene;
        this.m_owner = owner;
        this.m_name = name;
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

        this.m_ammo--;
        this.m_sound.play();
        new this.m_BulletClass(this.m_scene, this.m_owner, pointer);
        return true;
    }

    /**
     * 탄약 보급 (최대치를 넘지 않음)
     */
    addAmmo(amount) {
        this.m_ammo = Math.min(this.m_maxAmmo, this.m_ammo + amount);
    }
}
