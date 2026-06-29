import {mouseLeftButtonClicked, mouseRightButtonClicked} from "../utils/mouseManager";
import DamageText from "../effects/DamageText";
import Weapon from "../weapons/Weapon";

export default class Player extends Phaser.Physics.Arcade.Sprite {
    constructor(scene, x, y) {
        super(scene, x, y, "player");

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

        scene.add.existing(this);
        scene.physics.add.existing(this);

        this.body.setCollideWorldBounds(true);

        this.setDepth(50);
        this.setOrigin(0.5, 0.5);
        this.scale = 1.5;

        /**
         * 이동 설정
         * m_currentSpeed : 현재속도
         * m_maxSpeed : 최대속도
         * m_minSpeed : 최소속도
         * m_accelation : 가속 수치
         * m_isMove : 이동 여부
         */
        this.m_followers = scene.add.group();
        this.m_currentSpeed = 0;
        this.m_maxSpeed = 100;
        this.m_minSpeed = -50;
        this.m_accelation = 5;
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
        this.m_mainWeapon = new Weapon(scene, this, "cannon");
        this.m_subWeapon  = new Weapon(scene, this, "machinegun");

        this.m_leftDelay = this.m_mainWeapon.m_fireDelay;
        this.m_rightDelay = this.m_subWeapon.m_fireDelay;
        this.m_leftClick = true;
        this.m_rightClick = true;
        this.m_leftWhilePressing = null;
        this.m_rightWhilePressing = null;

        /**
         * HP 설정
         */
        this.m_maxHp = 300;
        this.m_hp = this.m_maxHp;

        /**
         * 레벨 설정
         * m_maxExp : 다음 레벨까지 필요한 경험치 (레벨이 오를수록 증가)
         */
        this.m_level = 1;
        this.m_exp = 0;
        this.m_maxExp = this._calcMaxExp(this.m_level);

        /**
         * 돈 (적 처치 시 reward 범위 내에서 랜덤 지급)
         */
        this.m_money = 0;

        /**
         * 능력치 배수 (탄환이 발사 시점에 읽는 값)
         * 나머지 능력치(HP·이동속도·탄약·공격속도)는 해당 값을 직접 갱신한다.
         */
        this.m_stats = {
            damage: 1.0,
            bulletSpeed: 1.0,
            splashRadius: 1.0, // 범위공격(주포) 전용
        };

        /**
         * 업그레이드 적용 횟수 (key → 횟수). ESC 화면에서 현황 표시에 사용.
         */
        this.m_upgradeCounts = {};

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

    update() {
        if (this.scene.m_isGameOver || this.scene.m_isPaused) return;
        this.move(this.scene);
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

    move(scene) {
        const { blocked } = this.body;
        if (blocked.up || blocked.down || blocked.left || blocked.right) {
            this.m_currentSpeed = 0;
        }

        this.scene.physics.velocityFromAngle(this.angle-90, this.m_currentSpeed, this.body.velocity);

        /**
         * 가속
         */
        if (scene.m_cursorKeys.up.isDown) {
            if(this.m_maxSpeed > this.m_currentSpeed) {
                this.m_currentSpeed += this.m_accelation;
            }
        }

        /**
         * 감속
         */
        if (scene.m_cursorKeys.down.isDown) {
            if(this.m_minSpeed < this.m_currentSpeed) {
                this.m_currentSpeed -= this.m_accelation;
            }
        }

        /**
         * 브레이크
         */
        if(scene.m_cursorKeys.spaceBar.isDown) {
            if(this.m_currentSpeed > 0) {
                this.m_currentSpeed -= this.m_accelation;
                if(this.m_currentSpeed <= 0) {
                    this.m_currentSpeed = 0;
                }
            } else if(this.m_currentSpeed < 0) {
                this.m_currentSpeed += this.m_accelation;
                if(this.m_currentSpeed >= 0) {
                    this.m_currentSpeed = 0;
                }
            }
        }

        /**
         * 방향전환
         */
        this.setAngularVelocity(0);
        if (scene.m_cursorKeys.right.isDown) {
            this.setAngularVelocity(30);
        }
        if (scene.m_cursorKeys.left.isDown) {
            this.setAngularVelocity(-30);
        }

        if(this.m_currentSpeed === 0) {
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

        this.m_followers.children.each(follower => {
            follower.x = this.x;
            follower.y = this.y;
        }, this);
    }

    mainFire() {
        this.m_mainWeapon.fire(this.scene.input.activePointer);
    }

    subFire() {
        this.m_subWeapon.fire(this.scene.input.activePointer);
    }

    mouseButtonDown(pointer, scene) {
        const button = pointer.event.button; // 0: 좌클릭, 2: 우클릭

        if (button === 2) {
            if(!this.m_rightClick) return;

            this.subFire();
            this.m_rightWhilePressing = scene.time.addEvent({
                delay : this.m_rightDelay,
                callback : () => {
                    this.subFire();
                },
                loop : true
            });

            mouseRightButtonClicked(scene, this, this.m_rightDelay);
        } else if (button === 0) {
            if(!this.m_leftClick) return;

            this.mainFire();
            this.m_leftWhilePressing = scene.time.addEvent({
                delay : this.m_leftDelay,
                callback : () => {
                    this.mainFire();
                },
                loop : true
            });

            mouseLeftButtonClicked(scene, this, this.m_leftDelay);
        }
    }

    mouseButtonUp(pointer) {
        const button = pointer.event.button; // 0: 좌클릭, 2: 우클릭

        if (button === 0 && this.m_leftWhilePressing !== null) {
            this.m_leftWhilePressing.remove();
            this.m_leftWhilePressing = null;
        }

        if (button === 2 && this.m_rightWhilePressing !== null) {
            this.m_rightWhilePressing.remove();
            this.m_rightWhilePressing = null;
        }
    }

    hit(dmg) {
        if (this.m_isDead) return;

        this.m_playerHit.play();
        this.m_hp = Math.max(0, this.m_hp - dmg);
        new DamageText(this.scene, this.x, this.y - 40, dmg);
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
            t.setTint(0xffffff);
            t.setAlpha(0.6);
        });
        this.scene.time.delayedCall(80, () => {
            targets.forEach((t) => {
                if (t.active) {
                    t.clearTint();
                    t.setAlpha(1);
                }
            });
        });
    }

    /**
     * 레벨에 따른 필요 경험치: 10 × 1.5^(레벨-1)
     * Lv.1→10, Lv.2→15, Lv.3→22, Lv.4→33 ...
     */
    _calcMaxExp(level) {
        return Math.floor(10 * Math.pow(1.5, level - 1));
    }

    gainMoney(amount) {
        this.m_money += amount;
    }

    spendMoney(amount) {
        this.m_money -= amount;
    }

    /* ===== 상점 효과 (효과가 있으면 true, 이미 가득이면 false) ===== */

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

    healFull() {
        if (this.m_hp >= this.m_maxHp) return false;
        this.m_hp = this.m_maxHp;
        return true;
    }

    gainExp(amount) {
        this.m_exp += amount;

        // 한 번에 여러 레벨이 오를 수 있으므로 while 사용
        let leveledUp = false;
        while (this.m_exp >= this.m_maxExp) {
            this.m_exp -= this.m_maxExp;
            this.levelUp();
            leveledUp = true;
        }

        // 모든 레벨업 처리 후 최종 레벨로 한 번만 알린다
        if (leveledUp) {
            this.scene.onLevelUp(this.m_level);
        }
    }

    levelUp() {
        this.m_level++;
        this.m_maxExp = this._calcMaxExp(this.m_level);

        /**
         * 레벨업 보상: HP와 탄약 최대치로 회복
         */
        this.m_hp = this.m_maxHp;
        this.m_mainWeapon.addAmmo(this.m_mainWeapon.m_maxAmmo);
        this.m_subWeapon.addAmmo(this.m_subWeapon.m_maxAmmo);
    }

    /* ===== 업그레이드 (퍼센트 배수, 양쪽 무기 공통 적용) ===== */

    recordUpgrade(key) {
        this.m_upgradeCounts[key] = (this.m_upgradeCounts[key] || 0) + 1;
    }

    upgradeDamage(pct) {
        this.m_stats.damage *= (1 + pct);
    }

    upgradeBulletSpeed(pct) {
        this.m_stats.bulletSpeed *= (1 + pct);
    }

    upgradeSplashRadius(pct) {
        this.m_stats.splashRadius *= (1 + pct);
    }

    upgradeMoveSpeed(pct) {
        this.m_maxSpeed = Math.round(this.m_maxSpeed * (1 + pct));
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