import Bullet from "../effects/Bullet";
import {mouseLeftButtonClicked, mouseRightButtonClicked} from "../utils/mouseManager";
import GunBullet from "../effects/GunBullet";
import DamageText from "../effects/DamageText";

export default class Player extends Phaser.Physics.Arcade.Sprite {
    constructor(scene, x, y) {
        super(scene, x, y, "player");

        /**
         * 사운드 설정
         * @type {Phaser.Sound.NoAudioSound}
         */
        this.m_artilleryShot = scene.sound.add("artillery_shot", {volume: 0.8, detune: -400});
        this.m_machinegunShot = scene.sound.add("machinegun_shot", {volume: 0.7, detune: 800});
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
        this.m_leftDelay = 1500;
        this.m_rightDelay = 150;
        this.m_leftClick = true;
        this.m_rightClick = true;
        this.m_leftWhilePressing = null;
        this.m_rightWhilePressing = null;

        /**
         * HP 설정
         */
        this.m_maxHp = 300;
        this.m_hp = this.m_maxHp;

        this.m_hpBar = scene.add.graphics();
        this.m_hpBar.setDepth(60);
        this._drawHpBar();

        /**
         * Phaser.Scene 에는 update 함수가 있지만
         * Mob은 Phasher.Physics.Arcade.Sprite를 상속한 클래스로 update 함수가 없기 때문에
         * Scene의 update가 실행될 때마다 update 함수가 실행되게 구현해준 부분입니다.
         */
        scene.events.on("update", (time, delta) => {
            this.update(time, delta);
        });
    }

    update() {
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
        this.m_artilleryShot.play();
        new Bullet(this.scene, this, this.scene.input.activePointer);
    }

    subFire() {
        this.m_machinegunShot.play();
        new GunBullet(this.scene, this, this.scene.input.activePointer);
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
        this.m_playerHit.play();
        this.m_hp = Math.max(0, this.m_hp - dmg);
        new DamageText(this.scene, this.x, this.y - 40, dmg);
    }

    die() {
        this.m_hpBar.destroy();
        this.destroy();
    }
}