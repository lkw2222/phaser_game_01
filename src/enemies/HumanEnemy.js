import Config from "../Config";

const HUMAN_ENEMY_DATA = {
    "private" : {
        texture : "private",
        anim : "private_anim",
        scale : 1,
        speed : 25,
        hp : 100
    }
};

export default class HumanEnemy extends Phaser.Physics.Arcade.Sprite {
    constructor(scene, name) {
        super(scene, Math.random() * Config.width, 50, HUMAN_ENEMY_DATA[name].texture);

        scene.add.existing(this);
        scene.physics.add.existing(this);

        this.m_meatHit = scene.sound.add("meat_hit");

        this.play(HUMAN_ENEMY_DATA[name].anim);
        this.setDepth(10);
        this.scale = HUMAN_ENEMY_DATA[name].scale;
        this.m_hp = HUMAN_ENEMY_DATA[name].hp;

        this.m_events = [];
        this.m_events.push(
            this.scene.time.addEvent({
                delay: 100,
                callback : () => {
                    scene.physics.moveToObject(this, scene.m_player, HUMAN_ENEMY_DATA[name].speed)
                },
                loop : true
            })
        );

        scene.events.on("update", (time, delta) => {
            this.update(time, delta);
        });

        this.m_canHit = true;
        this.m_isDead = false;
    }

    update() {
        if(!this.body){
            return;
        }

        if(this.m_hp <= 0 && !this.m_isDead) {
            this.die();
        }
    }

    hit(bullet) {
        if (!this.m_canHit) return;

        this.m_meatHit.play();
        this.m_hp -= bullet.m_dmg;
    }

    die() {
        this.m_isDead = true;
        this.scene.time.removeEvent(this.m_events);
        this.destroy();
    }
}