import { Scene } from 'phaser';
import Config from "../Config";
import Player from "../units/Player";
import Bullet from "../effects/Bullet";
import {addEnemiesEvent, removeOldestEnemiesEvent} from "../utils/enemyManager";
import {mouseLeftButtonClicked, mouseRightButtonClicked} from "../utils/mouseManager";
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
         * scene에서 사용할 소리
         * @type {Phaser.Sound.NoAudioSound | Phaser.Sound.HTML5AudioSound | Phaser.Sound.WebAudioSound}
         */
        this.m_pistolShot = this.sound.add("pistol_shot");
        this.m_meatHit = this.sound.add("meat_hit");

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
        //addEnemiesEvent(this, 3000, "human", "private");

        /**
         * 마우스 버튼 클릭 가능여부
         * @type {boolean}
         */
        this.m_leftClick = true;
        this.m_rightClick = true;

        /**
         * 브라우저 기본 우클릭 비활성화
         */
        this.input.mouse.disableContextMenu();

        /**
         * 마우스 이벤트
         * 마우스고 누르고 있는 시간 밀리세컨드 - pointer.getDuration()
         */
        this.input.on("pointerdown", function(pointer){
            if (pointer.rightButtonDown()) {
                //오른족 클릭
                if(!this.m_rightClick) return ;
                mouseRightButtonClicked(this, 1000);
            } else if(pointer.leftButtonDown()) {
                //왼쪽 클릭
                if(!this.m_leftClick) return ;

                this.m_pistolShot.play();
                //this.m_player.play("player_move_anim");
                new Bullet(this, this.m_player, this.input.activePointer);

                mouseLeftButtonClicked(this, 250);
            }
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
                bullet.hit();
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
            if(body.gameObject.texture.key === "bullet") {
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
