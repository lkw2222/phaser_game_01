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
         * 에임 점선
         */
        this.m_aimGraphics = this.add.graphics();
        this.m_aimGraphics.setDepth(40);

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
        const pointer = this.input.activePointer;
        this.m_turret.rotation = Phaser.Math.Angle.Between(this.m_turret.x, this.m_turret.y, pointer.worldX, pointer.worldY) + Math.PI / 2;

        this._drawAimLine(pointer);
    }

    _drawAimLine(pointer) {
        const gfx = this.m_aimGraphics;
        gfx.clear();
        gfx.fillStyle(0xffffff, 0.55);

        const ox = this.m_turret.x;
        const oy = this.m_turret.y;
        const angle = Phaser.Math.Angle.Between(ox, oy, pointer.worldX, pointer.worldY);

        const startDist = 35;
        const endDist   = 350;
        const dotRadius = 1.2;
        const dotGap    = 10;

        for (let d = startDist; d < endDist; d += dotGap) {
            const alpha = 0.8 * (1 - (d - startDist) / (endDist - startDist));
            gfx.fillStyle(0xff3300, alpha);
            gfx.fillCircle(
                ox + Math.cos(angle) * d,
                oy + Math.sin(angle) * d,
                dotRadius
            );
        }
    }
}
