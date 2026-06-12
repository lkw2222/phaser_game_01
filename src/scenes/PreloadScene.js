import { Scene } from 'phaser';

/**
 * 자원을 미리 불러오는 씬
 */
export class PreloadScene extends Scene {
    constructor () {
        super("PreloadScene")
    }

    preload () {
        this.load.setPath('assets');

        // private
        this.load.spritesheet("private", "spritesheets/mob1.png", {
            frameWidth: 28,
            frameHeight: 28,
        });

        // player
        this.load.spritesheet("player", "spritesheets/body.png", {
            frameWidth: 40,
            frameHeight: 54,
        });
        this.load.spritesheet("turret", "spritesheets/turett.png", {
            frameWidth: 29,
            frameHeight: 41,
        });

        // bullet
        this.load.spritesheet("bullet", "spritesheets/bullet.png", {
            frameWidth: 16,
            frameHeight: 16,
        });
        this.load.spritesheet("gun_bullet", "spritesheets/gun_bullet.png", {
            frameWidth: 1,
            frameHeight: 40,
        });

        // spark
        this.load.spritesheet("small_spark", "spritesheets/small_spark.png", {
            frameWidth: 15,
            frameHeight: 15,
        });

        // explosions
        this.load.spritesheet("explosions", "spritesheets/explosions.png", {
            frameWidth: 32,
            frameHeight: 32,
        });

        /**
         * 효과음
         */
        this.load.audio("meat_hit", "sounds/effect/meat_hit.mp3");
        this.load.audio("hit", "sounds/effect/hit.mp3");
        this.load.audio("tank_idle", "sounds/effect/tank_idle.mp3");
        this.load.audio("tank_move", "sounds/effect/tank_move.mp3");
        this.load.audio("artillery_shot", "sounds/effect/artillery_shot.mp3");
        this.load.audio("machinegun_shot", "sounds/effect/machinegun.mp3");
        this.load.audio("empty_weapon", "sounds/effect/empty_weapon.mp3");
    }

    create () {
        this.add.text(20, 20, "Loading game...");
        this.scene.start("PlayingScene");

        /**
         * 애니메이션
         */
        this.anims.create({
            key: "private_anim",
            frames: this.anims.generateFrameNumbers("private"),
            frameRate: 12,
            repeat: -1,
        });

        //플레이어
        this.anims.create({
            key: "player_move_anim",
            frames: this.anims.generateFrameNumbers("player"),
            frameRate: 12,
            repeat: -1,
        });
        this.anims.create({
            key: "player_idle_anim",
            frames: this.anims.generateFrameNumbers("player", {
                start: 0,
                end: 0,
            }),
            frameRate: 1,
            repeat: 0,
        });

        this.anims.create({
            key: "bullet_anim",
            frames: this.anims.generateFrameNumbers("bullet"),
            frameRate: 12,
            repeat: -1,
        });

        this.anims.create({
            key: "gun_bullet_anim",
            frames: this.anims.generateFrameNumbers("gun_bullet", {
                start: 0,
                end: 0,
            }),
            frameRate: 1,
            repeat: 0,
        });

        this.anims.create({
            key: "small_spark_anim",
            frames: this.anims.generateFrameNumbers("explosions", {
                start: 237,
                end: 240,
            }),
            hideOnComplete: true,
            frameRate: 20,
            repeat: 0,
        });

        this.anims.create({
            key: "big_spark_anim",
            frames: this.anims.generateFrameNumbers("explosions", {
                start: 257,
                end: 260,
            }),
            hideOnComplete: true,
            frameRate: 20,
            repeat: 0,
        });

    }
}