import DamageText from "../effects/DamageText";
import RewardText from "../effects/RewardText";

const HUMAN_ENEMY_DATA = {
    "private" : {
        texture : "private",
        anim : "private_anim",
        scale : 1,
        speed : 25,
        hp : 100,
        dmg : [2, 3], // 데미지 2에서 3
        range : 50, // 사거리
        attackSpeed : 1000, // 공격속도, 밀리초, 해당 시간마다 공격
        exp : 2, // 경험치
        reward: [2, 4] // 보상금 2에서 4 사이에 랜덤하게 지급
    }
};

/**
 * 플레이어와의 최소 스폰 거리(px)
 */
const MIN_SPAWN_DIST = 300;

/**
 * 카메라 시야 내에서 플레이어와 일정 거리 이상 떨어진 스폰 위치를 구한다
 */
function getSpawnPoint(scene) {
    const view = scene.cameras.main.worldView;
    const player = scene.m_player;

    let x, y;
    let attempts = 0;
    do {
        x = view.x + Math.random() * view.width;
        y = view.y + Math.random() * view.height;
        attempts++;
    } while (
        attempts < 20 &&
        Phaser.Math.Distance.Between(x, y, player.x, player.y) < MIN_SPAWN_DIST
    );

    return { x, y };
}

export default class HumanEnemy extends Phaser.Physics.Arcade.Sprite {
    constructor(scene, name) {
        const spawn = getSpawnPoint(scene);
        super(scene, spawn.x, spawn.y, HUMAN_ENEMY_DATA[name].texture);

        scene.add.existing(this);
        scene.physics.add.existing(this);

        this.m_dieSound = scene.sound.add("meat_hit", {volume:0.7, detune: -200, rate: 1.5});

        this.play(HUMAN_ENEMY_DATA[name].anim);
        this.setDepth(10);
        this.scale = HUMAN_ENEMY_DATA[name].scale;
        this.m_hp = HUMAN_ENEMY_DATA[name].hp;

        this.m_events = [];
        this.m_events.push(
            this.scene.time.addEvent({
                delay: 100,
                callback : () => {
                    if (this.m_isStunned) return;

                    const dist = Phaser.Math.Distance.Between(this.x, this.y, scene.m_player.x, scene.m_player.y);
                    if (dist <= this.m_range) {
                        this.body.setVelocity(0, 0);
                    } else {
                        scene.physics.moveToObject(this, scene.m_player, HUMAN_ENEMY_DATA[name].speed);
                    }
                },
                loop : true
            })
        );

        /**
         * scene.restart() 시 자동 제거되지 않으므로 파괴 시 직접 정리한다.
         * (적이 죽을 때마다 리스너가 쌓이는 누수도 함께 방지)
         */
        this.m_updateListener = (time, delta) => this.update(time, delta);
        scene.events.on("update", this.m_updateListener);
        this.once(Phaser.GameObjects.Events.DESTROY, () => {
            scene.events.off("update", this.m_updateListener);
        });

        this.m_maxHp       = HUMAN_ENEMY_DATA[name].hp;
        this.m_dmg         = HUMAN_ENEMY_DATA[name].dmg;
        this.m_range       = HUMAN_ENEMY_DATA[name].range;
        this.m_attackSpeed = HUMAN_ENEMY_DATA[name].attackSpeed;
        this.m_exp         = HUMAN_ENEMY_DATA[name].exp;
        this.m_reward      = HUMAN_ENEMY_DATA[name].reward;
        this.m_canHit = true;
        this.m_isDead = false;
        this.m_canAttack = true;
        this.m_isStunned = false;

        this.m_hpBar = scene.add.graphics();
        this.m_hpBar.setDepth(20);
        this._drawHpBar();
    }

    update() {
        if(!this.body){
            return;
        }

        if (this.scene.m_isGameOver || this.scene.m_isPaused) return;

        this._drawHpBar();
        this._checkAttack();

        if(this.m_hp <= 0 && !this.m_isDead) {
            this.die();
        }
    }

    _checkAttack() {
        const player = this.scene.m_player;
        if (!player || !player.active) return;

        const dist = Phaser.Math.Distance.Between(this.x, this.y, player.x, player.y);
        if (dist <= this.m_range && this.m_canAttack) {
            this._attackPlayer(player);
        }
    }

    _attackPlayer(player) {
        const dmg = Phaser.Math.Between(this.m_dmg[0], this.m_dmg[1]);
        player.hit(dmg);

        this.m_canAttack = false;
        this.scene.time.delayedCall(this.m_attackSpeed, () => {
            this.m_canAttack = true;
        });
    }

    _drawHpBar() {
        const bar = this.m_hpBar;
        bar.clear();

        const ratio = Math.max(0, this.m_hp / this.m_maxHp);
        const barW = 26;
        const barH = 3;
        const x = this.x - barW / 2;
        const y = this.y + 16;

        // 배경
        bar.fillStyle(0x000000, 0.55);
        bar.fillRect(x, y, barW, barH);

        // HP 게이지
        const color = ratio <= 0.3 ? 0xff2222 : 0x44dd44;
        bar.fillStyle(color, 1);
        bar.fillRect(x, y, barW * ratio, barH);
    }

    hit(bullet, overrideDmg) {
        if (!this.m_canHit) return;

        /**
         * 인스턴스를 재사용하면 연타 시 소리가 끊기므로 매번 새로 재생.
         * detune을 살짝 랜덤하게 줘서 연속 타격음의 단조로움을 줄임
         */
        this.scene.sound.play("hit", {
            volume: 0.5,
            detune: Phaser.Math.Between(-150, 150),
        });
        const dmg = (overrideDmg != null) ? overrideDmg : bullet.m_dmg;
        this.m_hp -= dmg;
        new DamageText(this.scene, this.x, this.y - 14, dmg);

        /**
         * 경직: 잠시 멈췄다가 다시 이동
         */
        this.m_isStunned = true;
        this.body.setVelocity(0, 0);
        this.anims.pause();
        this.scene.time.delayedCall(150, () => {
            if (this.active) {
                this.m_isStunned = false;
                this.anims.resume();
            }
        });

        this.setTint(0xffffff);
        this.setAlpha(0.6);
        this.scene.time.delayedCall(80, () => {
            if (this.active) {
                this.clearTint();
                this.setAlpha(1);
            }
        });
    }

    die() {
        this.m_isDead = true;
        this.m_hpBar.destroy();
        this.scene.time.removeEvent(this.m_events);
        this.m_dieSound.play();

        const player = this.scene.m_player;
        if (player && player.active) {
            const reward = Phaser.Math.Between(this.m_reward[0], this.m_reward[1]);
            player.gainExp(this.m_exp);
            player.gainMoney(reward);
            new RewardText(this.scene, this.x, this.y, reward);
        }

        this.scene.m_killCount++;

        this.destroy();
    }
}