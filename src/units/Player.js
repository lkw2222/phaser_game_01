import { worldDepth } from "../scenes/Village";
import { TankArmor, PITCH, deckHeight, modelHeading } from "./TankArmor";
import { DriveLights } from "../effects/DriveLights";
import {mouseLeftButtonClicked, mouseRightButtonClicked} from "../utils/mouseManager";
import DamageText from "../effects/DamageText";
import Weapon from "../weapons/Weapon";
import { requiredExp } from "../upgrades/Progression";
import SkillState from "../upgrades/SkillState";
import { impactFlash } from "../effects/CombatEffects";
import { BASE_TURN_RATE, Drive, shouldStopOnContact, speedPercent } from "./Movement";

// Canvas에서도 차체 무늬가 남지 않도록 프레임의 알파만 복사한다.
function createHullShadow(scene, textureKey) {
    const key = textureKey + "-shadow";
    if (!scene.textures.exists(key)) {
        const frame = scene.textures.getFrame(textureKey, 0);
        const { cutX, cutY, cutWidth: w, cutHeight: h } = frame;
        const texture = scene.textures.createCanvas(key, w, h);
        const ctx = texture.getContext();
        ctx.drawImage(frame.source.image, cutX, cutY, w, h, 0, 0, w, h);
        ctx.globalCompositeOperation = "source-in";
        ctx.fillStyle = "#07141b";
        ctx.fillRect(0, 0, w, h);
        texture.refresh();
    }
    return scene.make.image({ key, add: false });
}

export default class Player extends Phaser.Physics.Arcade.Sprite {
    constructor(scene, x, y, vehicle) {
        super(scene, x, y, "player");
        this.vehicle = vehicle;

        /**
         * 사운드 설정
         * @type {Phaser.Sound.NoAudioSound}
         */
        this.m_playerHit = scene.sound.add("meat_hit", {volume:0.2, detune: -1200, rate: 2});
        this.m_tankIdle = scene.sound.add("tank_idle");
        this.m_tankIdle.loop = true;
        this.m_tankIdle.volume = 0.3;
        this.m_tankIdle.play();
        this.m_tankMove = scene.sound.add("tank_move");
        this.m_tankMove.loop = true;
        this.m_tankMove.volume = 0.2;
        this.skidSound = scene.sound.add("track_skid", { volume: 0.35 });
        this.once("destroy", () => this.skidSound.destroy());

        scene.add.existing(this);
        scene.physics.add.existing(this);

        this.body.setCollideWorldBounds(true);

        this.setDepth(worldDepth(y));
        this.setVisible(false);
        this.setAngle(28);
        this.armor = new TankArmor(scene, false, vehicle.id);
        this.driveLights = new DriveLights(this.armor, PITCH, deckHeight);
        this.drive = new Drive(vehicle.loadout.wheeled);
        this.bounceMs = 0;
        this.chassisOffset = 0;
        const shadowImage = createHullShadow(scene, this.armor.roof.texture.key);
        this.m_shadow = scene.add.container(x + 5, y + 4, [shadowImage])
            .setScale(1.55, 0.85).setAlpha(0.65).setDepth(2);
        const syncArmor = () => {
            this.armor.setPosition(this.x, this.y - deckHeight + this.chassisOffset)
                .setDepth(worldDepth(this.y)).setAlpha(this.alpha);
            this.armor.draw(this.rotation, this.frame.name);
            this.driveLights.update(this.rotation, scene.dayNight.lamp, this.drive.braking, this.m_currentSpeed < 0);
            const sun = scene.dayNight.sun;
            this.m_shadow.setPosition(this.x + 5 - 24 * sun, this.y + 4 + 10 * sun)
                .setScale(1.55 + 0.65 * sun, 0.85 + 0.22 * sun).setAlpha(0.65 - 0.14 * sun);
            shadowImage.setRotation(modelHeading(this.rotation));
        };
        syncArmor();
        scene.events.on("postupdate", syncArmor);
        this.once("destroy", () => {
            scene.events.off("postupdate", syncArmor);
            this.armor.destroy();
            this.m_shadow.destroy();
        });
        this.setOrigin(0.5, 0.5);
        this.scale = 1.5;
        // 원본에서 각 변을 2px씩 안으로 옮기면 월드 좌표에서 3px씩 여유가 생긴다.
        this.body.setSize(36, 32);

        /**
         * 이동 설정
         * m_currentSpeed : 현재속도
         * m_maxSpeed : 최대속도
         * m_minSpeed : 최소속도
         * m_isMove : 이동 여부
         */
        this.m_followers = scene.add.group();
        // Drive는 최고 속도에 비례해 가속하므로 브래들리의 가속도도 20% 높아진다.
        this.m_maxSpeed = vehicle.loadout.speed;
        this.m_minSpeed = -vehicle.loadout.speed / 2;
        this.m_turnSpeed = BASE_TURN_RATE;
        this.m_isMove = false;

        /**
         * 마우스 버튼 설정
         * m_leftDelay : 왼쪽버튼 딜레이
         * m_rightDelay : 오른쪽버튼 딜레이
         * m_leftClick : 왼쪽버튼 클릭 가능여부
         * m_rightClick : 왼쪽버튼 클릭 가능여부
         * m_leftWhilePressing : 왼쪽 버튼을 누르는 동안 이벤트
         * m_rightWhilePressing : 오른쪽 버튼을 누르는 동안 이벤트
         */
        /**
         * 무기 설정
         * 발사 딜레이는 무기 데이터(fireDelay)를 따른다
         */
        this.m_mainWeapon = new Weapon(scene, this, vehicle.loadout.main);
        this.m_subWeapon  = new Weapon(scene, this, vehicle.loadout.sub);

        this.m_leftDelay = this.m_mainWeapon.m_fireDelay;
        this.m_rightDelay = this.m_subWeapon.m_fireDelay;
        this.m_leftClick = true;
        this.m_rightClick = true;
        this.m_leftWhilePressing = null;
        this.m_rightWhilePressing = null;

        /**
         * HP 설정
         */
        this.m_maxHp = vehicle.loadout.hp;
        this.m_hp = this.m_maxHp;
        this.m_recentMeleeDamage = 0;

        /**
         * 레벨 설정
         * m_maxExp : 다음 레벨까지 필요한 경험치 (레벨이 오를수록 증가)
         */
        this.m_level = 1;
        this.m_exp = 0;
        this.m_maxExp = requiredExp(this.m_level);

        /**
         * 돈 (적 처치 시 reward 범위 내에서 랜덤 지급)
         */
        this.m_money = 0;

        /**
         * 탄환이 발사 시점에 읽는 능력치
         * 나머지 능력치(HP·이동속도·탄약·공격속도)는 해당 값을 직접 갱신한다.
         */
        this.m_stats = {
            damage: 1.0,
            bulletSpeed: 1.0,
            splashRadius: 1.0, // 범위공격(주포) 전용
            subPierce: 0, // 관통 발동 시 기관총탄 또는 산탄 하나가 통과할 수 있는 적 수
        };

        /**
         * 업그레이드 적용 횟수 (key → 횟수). ESC 화면에서 현황 표시에 사용.
         */
        this.m_upgradeCounts = {};
        this.skills = new SkillState(this);

        this.m_isDead = false;

        this.m_hpBar = scene.add.graphics();
        this.m_hpBar.setDepth(60);
        this._drawHpBar();

        /**
         * Phaser.Scene 에는 update 함수가 있지만
         * Mob은 Phasher.Physics.Arcade.Sprite를 상속한 클래스로 update 함수가 없기 때문에
         * Scene의 update가 실행될 때마다 update 함수가 실행되게 구현해준 부분입니다.
         *
         * scene.restart() 시에도 이 리스너는 자동 제거되지 않으므로,
         * 객체가 파괴될 때 직접 제거해 메모리 누수와 재시작 후 크래시를 방지한다.
         */
        this.m_updateListener = (time, delta) => this.update(time, delta);
        scene.events.on("update", this.m_updateListener);
        this.once(Phaser.GameObjects.Events.DESTROY, () => {
            scene.events.off("update", this.m_updateListener);
        });
    }

    update(time, delta) {
        if (this.scene.m_isGameOver || this.scene.m_isPaused) return;
        this.skills.advance(delta);
        if (this.m_leftWhilePressing) this.m_leftWhilePressing.delay = this.mainDelay;
        if (this.m_rightWhilePressing) this.m_rightWhilePressing.delay = this.subDelay;
        this.move(this.scene, delta);
        this.setDepth(worldDepth(this.y));
        this._drawHpBar();
    }

    _drawHpBar() {
        const bar = this.m_hpBar;
        bar.clear();

        const ratio = Math.max(0, this.m_hp / this.m_maxHp);
        const barW = 60;
        const barH = 7;
        const x = this.x - barW / 2;
        const y = this.y + 50;

        // 배경
        bar.fillStyle(0x000000, 0.6);
        bar.fillRect(x, y, barW, barH);

        // HP 게이지
        const color = ratio <= 0.3 ? 0xff2222 : 0x44dd44;
        bar.fillStyle(color, 1);
        bar.fillRect(x, y, barW * ratio, barH);
    }

    get m_currentSpeed() {
        return this.drive.speed;
    }

    get speedPercent() {
        return speedPercent(this.m_currentSpeed, this.m_maxSpeed, this.m_minSpeed);
    }

    get canRam() {
        return this.skills.levels.ram && this.m_currentSpeed > 0 && this.speedPercent >= 80;
    }

    move(scene, delta) {
        const { blocked, velocity } = this.body;
        const keys = scene.m_cursorKeys;
        const factor = this.skills.movement;
        const wasDrifting = this.drive.drifting;
        const surface = scene.village.surfaceSlide(this.x, this.y);
        const control = (1 + 0.05 * (this.m_upgradeCounts.moveSpeed || 0)) *
            (this.m_turnSpeed / BASE_TURN_RATE) * factor;
        this.drive.update(delta, {
            forward: keys.up.isDown, reverse: keys.down.isDown, brake: keys.spaceBar.isDown,
            turn: Number(keys.right.isDown) - Number(keys.left.isDown),
            heading: this.angle, max: this.m_maxSpeed, min: this.m_minSpeed,
            turnRate: this.m_turnSpeed * factor, slide: surface / control
        });
        scene.physics.velocityFromAngle(this.drive.travelAngle - 90, this.m_currentSpeed * factor, velocity);
        // 정지하면 Arcade가 다음 프레임에 blocked를 해제한다. 같은 면으로 계속
        // 가속할 때 계기판과 엔진음이 깜박이지 않도록 출발할 때까지 접촉면을 기억한다.
        if (shouldStopOnContact(blocked, velocity)) this.stopFace = { ...blocked };
        if (this.stopFace && shouldStopOnContact(this.stopFace, velocity)) {
            if (Math.abs(this.m_currentSpeed) >= this.m_maxSpeed * 0.7) this.bounceMs = 170;
            if (wasDrifting) this.skidSound.stop();
            this.drive.stop(this.angle);
            velocity.set(0, 0);
        } else if (this.m_currentSpeed !== 0) {
            this.stopFace = null;
        }

        this.setAngularVelocity(this.drive.turnRate);
        if (this.drive.drifting && !wasDrifting) {
            this.skidSound.play({ rate: surface < 1 ? 1.12 : 0.91 });
            this.bounceMs = 130;
        }
        this.bounceMs = Math.max(0, this.bounceMs - delta);
        this.chassisOffset = 2 * Math.sin(this.bounceMs * 0.095) * this.bounceMs / 170;

        if (!this.m_currentSpeed && !this.drive.turnRate) {
            if(this.m_isMove) {
                this.play("player_idle_anim");
                this.m_tankMove.stop();
            }
            this.m_isMove = false;
        } else {
            if(!this.m_isMove) {
                this.play("player_move_anim");
                this.m_tankMove.play();
            }
            this.m_isMove = true;
        }

    }

    get mainDelay() { return Math.max(50, this.m_leftDelay / this.skills.fireRate); }
    get subDelay() { return Math.max(50, this.m_rightDelay / this.skills.fireRate); }

    mainFire() {
        this.m_mainWeapon.fire(this.scene.input.activePointer);
    }

    subFire() {
        this.m_subWeapon.fire(this.scene.input.activePointer);
    }

    mouseButtonDown(pointer, scene) {
        const button = pointer.event.button; // 0: 좌클릭, 2: 우클릭

        if (button === 2) {
            if (!this.m_rightClick || this.m_rightWhilePressing) return;

            this.subFire();
            this.m_rightWhilePressing = scene.time.addEvent({
                delay : this.subDelay,
                callback : () => {
                    this.subFire();
                },
                loop : true
            });

            mouseRightButtonClicked(scene, this, this.subDelay);
        } else if (button === 0) {
            if (!this.m_leftClick || this.m_leftWhilePressing) return;

            this.mainFire();
            this.m_leftWhilePressing = scene.time.addEvent({
                delay : this.mainDelay,
                callback : () => {
                    this.mainFire();
                },
                loop : true
            });

            mouseLeftButtonClicked(scene, this, this.mainDelay);
        }
    }

    // buttons는 현재 눌린 버튼의 비트 마스크다. 인자가 없으면 양쪽 모두 중지한다.
    releaseMouseButtons(buttons = 0) {
        if (!(buttons & 1) && this.m_leftWhilePressing) {
            this.m_leftWhilePressing.remove();
            this.m_leftWhilePressing = null;
        }

        if (!(buttons & 2) && this.m_rightWhilePressing) {
            this.m_rightWhilePressing.remove();
            this.m_rightWhilePressing = null;
        }
    }

    // 포위 시 0.3초 안의 근접 공격은 가장 큰 한 번의 피해까지만 누적한다.
    // 먼저 맞은 일반 좀비 때문에 뒤이어 오는 거대 좀비의 타격이 사라지지 않도록 차액을 적용한다.
    hitMelee(dmg) {
        if (this.m_isDead || dmg <= this.m_recentMeleeDamage) return;
        if (!this.m_recentMeleeDamage) {
            this.scene.time.delayedCall(300, () => { this.m_recentMeleeDamage = 0; });
        }
        const extra = dmg - this.m_recentMeleeDamage;
        this.m_recentMeleeDamage = dmg;
        this.hit(extra);
    }

    hit(dmg) {
        if (this.m_isDead) return;
        dmg = this.skills.onHit(dmg);
        if (!dmg) return;

        this.m_playerHit.play();
        this.m_hp = Math.max(0, this.m_hp - dmg);
        new DamageText(this.scene, this.x, this.y - 48, dmg, true);
        impactFlash(this.scene, { x: this.x, y: this.y - deckHeight }, false);
        this._flash();

        if (this.m_hp <= 0) {
            this.m_isDead = true;
            this.scene.gameOver();
        }
    }

    /**
     * 피격 시 본체와 포탑을 잠깐 하얗게 빛낸다. (적 피격 효과와 동일)
     */
    _flash() {
        const targets = [this, ...this.m_followers.getChildren()];
        targets.forEach((t) => {
            t.setAlpha(0.6);
        });
        this.scene.time.delayedCall(80, () => {
            targets.forEach((t) => {
                if (t.active) {
                    t.setAlpha(1);
                }
            });
        });
    }

    gainMoney(amount) {
        this.m_money += amount;
    }

    spendMoney(amount) {
        this.m_money -= amount;
    }

    /* ===== 상점과 보급 상자의 탄약 충전 ===== */

    refillMainAmmo() {
        if (this.m_mainWeapon.m_ammo >= this.m_mainWeapon.m_maxAmmo) return false;
        this.m_mainWeapon.addAmmo(this.m_mainWeapon.m_maxAmmo);
        return true;
    }

    refillSubAmmo() {
        if (this.m_subWeapon.m_ammo >= this.m_subWeapon.m_maxAmmo) return false;
        this.m_subWeapon.addAmmo(this.m_subWeapon.m_maxAmmo);
        return true;
    }

    gainExp(amount) {
        this.m_exp += amount;

        // 한 번에 여러 레벨이 오를 수 있으므로 while 사용
        const before = this.m_level;
        while (this.m_exp >= this.m_maxExp) {
            this.m_exp -= this.m_maxExp;
            this.levelUp();
        }

        if (this.m_level > before) this.scene.onLevelUp(this.m_level - before);
    }

    levelUp() {
        this.m_level++;
        this.m_maxExp = requiredExp(this.m_level);

        /**
         * 레벨업 보상: HP와 탄약 최대치로 회복
         */
        this.m_hp = this.m_maxHp;
        this.m_mainWeapon.addAmmo(this.m_mainWeapon.m_maxAmmo);
        this.m_subWeapon.addAmmo(this.m_subWeapon.m_maxAmmo);
    }

    /* ===== 업그레이드 ===== */

    upgradeDamage(pct) {
        this.m_stats.damage *= (1 + pct);
    }

    upgradeBulletSpeed(pct) {
        this.m_stats.bulletSpeed *= (1 + pct);
    }

    upgradeSplashRadius(pct) {
        this.m_stats.splashRadius *= (1 + pct);
    }

    upgradeSubPierce() {
        this.m_stats.subPierce++;
    }

    upgradeMoveSpeed(pct) {
        this.m_maxSpeed = Math.round(this.m_maxSpeed * (1 + pct));
        this.m_turnSpeed *= 1 + pct;
    }

    upgradeMaxHp(pct) {
        this.m_maxHp = Math.round(this.m_maxHp * (1 + pct));
        this.m_hp = this.m_maxHp; // 증가분만큼 회복
    }

    upgradeMaxAmmo(pct) {
        [this.m_mainWeapon, this.m_subWeapon].forEach((w) => {
            w.m_maxAmmo = Math.round(w.m_maxAmmo * (1 + pct));
            w.addAmmo(w.m_maxAmmo); // 가득 채움
        });
    }

    /**
     * 공격 속도 = 발사 간격 단축. 최소 50ms로 제한한다.
     * 버튼을 누르고 있는 중이면 새 간격으로 연사 타이머를 재생성한다.
     */
    upgradeFireRate(pct) {
        const factor = 1 + pct;
        this.m_leftDelay = Math.max(50, Math.round(this.m_leftDelay / factor));
        this.m_rightDelay = Math.max(50, Math.round(this.m_rightDelay / factor));

        if (this.m_leftWhilePressing) {
            this.m_leftWhilePressing.remove();
            this.m_leftWhilePressing = this.scene.time.addEvent({
                delay: this.m_leftDelay,
                callback: () => this.mainFire(),
                loop: true,
            });
        }
        if (this.m_rightWhilePressing) {
            this.m_rightWhilePressing.remove();
            this.m_rightWhilePressing = this.scene.time.addEvent({
                delay: this.m_rightDelay,
                callback: () => this.subFire(),
                loop: true,
            });
        }
    }

    die() {
        this.m_hpBar.destroy();
        this.destroy();
    }
}
