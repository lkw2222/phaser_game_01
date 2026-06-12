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
         * 맵 크기 설정
         */
        this.physics.world.setBounds(0, 0, Config.mapWidth, Config.mapHeight);
        this.cameras.main.setBounds(0, 0, Config.mapWidth, Config.mapHeight);

        /**
         * 플레이어
         * @type {Player}
         */
        this.m_player = new Player(this, Config.mapWidth / 2, Config.mapHeight / 2);
        this.m_turret = new Turret(this.m_player);

        /**
         * 카메라가 플레이어를 부드럽게 추적
         */
        this.cameras.main.startFollow(this.m_player, true, 0.1, 0.1);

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
         * 탄약 표시 UI (카메라에 고정)
         * 무기별로 색을 따로 주기 위해 줄마다 별도 텍스트 객체 사용
         */
        const ammoTextStyle = {
            fontSize: "16px",
            fontStyle: "bold",
            color: "#222222",
            stroke: "#ffffff",
            strokeThickness: 3,
            align: "right",
        };
        this.m_ammoTextMain = this.add.text(Config.width - 16, Config.height - 34, "", ammoTextStyle);
        this.m_ammoTextSub = this.add.text(Config.width - 16, Config.height - 12, "", ammoTextStyle);
        [this.m_ammoTextMain, this.m_ammoTextSub].forEach(text => {
            text.setOrigin(1, 1);
            text.setScrollFactor(0);
            text.setDepth(100);
        });

        /**
         * 레벨 표시 UI (좌측 상단, 카메라에 고정)
         */
        this.m_levelText = this.add.text(16, 12, "", {
            fontSize: "18px",
            fontStyle: "bold",
            color: "#222222",
            stroke: "#ffffff",
            strokeThickness: 3,
        });
        this.m_levelText.setScrollFactor(0);
        this.m_levelText.setDepth(100);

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

    update(time, delta) {
        const pointer = this.input.activePointer;

        /**
         * worldX/worldY는 마우스가 움직일 때만 갱신되므로,
         * 카메라가 플레이어를 따라 이동 중일 때도 정확하도록 매 프레임 재계산
         */
        pointer.updateWorldPoint(this.cameras.main);

        this.m_turret.rotation = Phaser.Math.Angle.Between(this.m_turret.x, this.m_turret.y, pointer.worldX, pointer.worldY) + Math.PI / 2;

        this._drawAimLine(pointer);
        this._updateAmmoText();
        this._updateLevelText();
    }

    _updateLevelText() {
        const player = this.m_player;
        this.m_levelText.setText(`Lv.${player.m_level}  EXP ${player.m_exp} / ${player.m_maxExp}`);
    }

    _updateAmmoText() {
        const main = this.m_player.m_mainWeapon;
        const sub = this.m_player.m_subWeapon;

        this.m_ammoTextMain.setText(`주포 ${main.m_ammo} / ${main.m_maxAmmo}`);
        this.m_ammoTextMain.setColor(main.m_ammo <= 0 ? "#dd1111" : "#222222");

        this.m_ammoTextSub.setText(`보조 ${sub.m_ammo} / ${sub.m_maxAmmo}`);
        this.m_ammoTextSub.setColor(sub.m_ammo <= 0 ? "#dd1111" : "#222222");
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
