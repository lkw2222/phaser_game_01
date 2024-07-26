
export default class Player extends Phaser.Physics.Arcade.Sprite {
    constructor(scene, x, y) {
        super(scene, x, y, "player");

        scene.add.existing(this);
        scene.physics.add.existing(this);
        scene.m_tankIdle.play();

        this.setDepth(50);
        this.setOrigin(0.5, 0.5);
        this.scale = 1.5;

        this.m_followers = scene.add.group();
        this.m_currentSpeed = 0;
        this.m_maxSpeed = 100;
        this.m_minSpeed = -20;
        this.m_accelation = 5;
        this.m_isMove = false;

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
    }

    move(scene) {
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
                scene.m_tankMove.stop();
            }
            this.m_isMove = false;
        } else {
            if(!this.m_isMove) {
                this.play("player_move_anim");
                scene.m_tankMove.play();
            }
            this.m_isMove = true;
        }

        this.m_followers.children.each(follower => {
            follower.x = this.x;
            follower.y = this.y;
        }, this);
    }
}