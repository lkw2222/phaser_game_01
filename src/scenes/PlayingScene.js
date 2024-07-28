import { Scene } from 'phaser';
import Config from "../Config";
import Player from "../units/Player";
import {addEnemiesEvent} from "../utils/enemyManager";
import Turret from "../units/Turret";


/**
 * 게임 플레이 씬
 */
export class PlayingScene extends Scene {
    constructor () {
        super("PlayingScene")
    }

    create() {
        /**
         * 플레이어
         * @type {Player}
         */
        this.m_player = new Player(this, Config.width / 2, Config.height - 100);
        this.m_turret = new Turret(this.m_player);

        /**
         * 총알
         */
        this.m_bullets = this.add.group();

        /**
         * 적 생성
         * @type {Phaser.Physics.Arcade.Group}
         */
        this.m_enemies = this.physics.add.group();
        this.m_addEnemiesEvents = [];
        addEnemiesEvent(this, 3000, "human", "private");

        /**
         * 브라우저 기본 우클릭 비활성화
         */
        this.input.mouse.disableContextMenu();

        /**
         * 마우스 버튼 다운 이벤트
         */
        this.input.on("pointerdown", function(pointer){
            this.m_player.mouseButtonDown(pointer, this);
        }, this);

        /**
         * 마우스 버튼 업 이벤트
         */
        this.input.on("pointerup", function(pointer){
            this.m_player.mouseButtonUp(pointer);
        }, this);

        /**
         * 키보드 이벤트
         */
        this.m_cursorKeys = this.input.keyboard.addKeys({
            up:Phaser.Input.Keyboard.KeyCodes.W,
            down:Phaser.Input.Keyboard.KeyCodes.S,
            left:Phaser.Input.Keyboard.KeyCodes.A,
            right:Phaser.Input.Keyboard.KeyCodes.D,
            spaceBar : Phaser.Input.Keyboard.KeyCodes.SPACE
        });

        /**
         * 총알과 적 충돌 이벤트
         */
        this.physics.add.overlap(
            this.m_bullets,
            this.m_enemies,
            (bullet, enemy) => {
                bullet.hit(enemy);
                enemy.hit(bullet);
            },
            null,
            this
        );

        /**
         * scene 경계 충돌 이벤트
         * @type {boolean}
         */
        this.physics.world.on("worldbounds", function(body, up, down, left, right){
            if(body.gameObject.m_type === "bullet") {
                body.gameObject.destroy();
            }
        });
    }

    update() {
        //마우스 포인터
        const pointer = this.input.activePointer;
        this.m_turret.rotation = Phaser.Math.Angle.Between(this.m_turret.x, this.m_turret.y, pointer.worldX, pointer.worldY) + Math.PI / 2;
    }
}
