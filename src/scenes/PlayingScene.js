import { createVillage } from "./Village";
import { createForest } from "./Forest";
import TrackMarks from "../effects/TrackMarks";
import SpeedHud from "../effects/SpeedHud";
import { createNightLighting } from "../effects/NightLighting";
import { dayNightAt } from "../environment/DayNightManager";
import { drawTracers } from "../effects/CombatEffects";
import { resolveBullets } from "../weapons/ProjectileCollision";
import { CANISTER, SABOT } from "../weapons/StrykerAmmo";
import { Scene } from 'phaser';
import Config from "../Config";
import Player from "../units/Player";
import { shouldCollideWithObstacle } from "../units/Movement";
import { spawnEnemy, spawnBoss } from "../utils/enemyManager";
import { bindMouseInput } from "../utils/mouseManager";
import BossHud from "../effects/BossHud";
import BossAlert from "../effects/BossAlert";
import EscapeZone from "./EscapeZone";
import EscapeMarker from "../effects/EscapeMarker";
import { showRunResult } from "../effects/RunResult";
import WaveManager from "../waves/WaveManager";
import { stageById } from "../stages/StageData";
import { enableWaveDebug } from "../waves/WaveDebug";
import Turret from "../units/Turret";
import { acquireUpgrade, pickRandomUpgrades } from "../upgrades/UpgradeData";
import { showSkillMenu, showSkillSummary } from "../upgrades/SkillMenu";
import SkillEffects from "../effects/SkillEffects";
import {SHOP_DATA} from "../shop/ShopData";
import SupplyDrops from "../items/SupplyDrops";
import { itemIcon } from "../items/ItemIcon.js";
import SmokeFields from "../effects/SmokeFields";
import Decoy from "../effects/Decoy";
import ArtillerySupport from "../effects/ArtillerySupport";
import GunshipSupport from "../effects/GunshipSupport";
import { SMOKE_MS, SMOKE_RADIUS } from "../items/Smoke.js";
import ItemBar from "../items/ItemBar";
import { SLOT_KEYS } from "../items/ItemSlots.js";

const terrainBuilders = { village: createVillage, forest: createForest };

// Phaser의 setColor는 같은 색을 다시 넘겨도 텍스트 텍스처를 갱신한다.
function setWarningColor(text, warning) {
    const color = warning ? "#ff7865" : "#f0e9d1";
    if (text.style.color !== color) text.setColor(color);
}

/**
 * 게임 플레이 씬
 */
export class PlayingScene extends Scene {
    constructor () {
        super("PlayingScene")
    }

    create({ vehicle, stageId }) {
        /**
         * 게임 오버 상태 초기화
         * Clock(this.time)은 재시작 시 paused 값이 유지되므로 명시적으로 해제한다.
         */
        this.m_isGameOver = false;
        this.m_isPaused = false;
        this.m_pauseMode = null; // null | "pause" | "shop" | "levelup"
        this.m_pauseUI = [];
        this.pendingLevels = 0;
        this.time.paused = false;
        this.tweens.resumeAll();
        this.m_killCount = 0;

        /**
         * 맵 크기 설정
         */
        this.stage = stageById(stageId);
        const { width, height, spawn, terrain } = this.stage;
        this.physics.world.setBounds(0, 0, width, height);
        this.cameras.main.setBounds(0, 0, width, height);
        // 카메라를 축소해도 HUD와 나중에 열리는 상점·스킬 메뉴는 원래 크기로 입력을 받는다.
        const world = this.cameras.main;
        const hud = this.cameras.add();
        const assignCamera = () => {
            for (const obj of this.children.list) {
                if (!obj.cameraFilter) obj.cameraFilter = obj.scrollFactorX === 0 && obj.depth >= 65 ? world.id : hud.id;
            }
        };
        this.events.on("prerender", assignCamera);
        this.events.once("shutdown", () => this.events.off("prerender", assignCamera));

        this.waves = new WaveManager(this.stage);
        this.music = this.registry.get("soundtrack");
        this.music.setQuiet(false);
        this.music.play("night");
        this.dayNight = dayNightAt(0, terrain);
        this.village = terrainBuilders[terrain](this, width, height);

        /**
         * 플레이어
         * @type {Player}
         */
        this.m_player = new Player(this, spawn.x, spawn.y, vehicle);
        this.m_turret = new Turret(this.m_player);
        this.trackMarks = new TrackMarks(this, this.m_player);
        this.tracers = this.add.graphics().setDepth(29);

        /**
         * 카메라가 플레이어를 부드럽게 추적
         */
        this.cameras.main.startFollow(this.m_player, true, 0.1, 0.1);
        this.nightLighting = createNightLighting(this, this.m_player, this.village.lamps);
        this.supplies = new SupplyDrops(this);
        this.smoke = new SmokeFields(this);
        this.decoy = new Decoy(this);
        this.artillery = new ArtillerySupport(this);
        this.gunship = new GunshipSupport(this);
        this.skillEffects = new SkillEffects(this);
        this.itemBar = new ItemBar(this);

        /**
         * 총알
         */
        this.m_bullets = this.add.group();
        this.rounds = new Set();

        /**
         * 적 생성
         * @type {Phaser.Physics.Arcade.Group}
         */
        this.m_enemies = this.physics.add.group();
        this.spawnEnemy = type => spawnEnemy(this, type);
        this.bosses = new Map();
        this.bossAlert = new BossAlert(this);
        this.sinceRocketAimMs = Infinity;
        this.escapeZone = null;
        this.escapeMarker = null;
        const unlockExit = stats => {
            if (!stats.isFinal || this.escapeZone || this.m_isGameOver) return;
            this.escapeZone = new EscapeZone(this.m_player, this.village.roads, width);
        };
        this.events.on("boss-defeated", unlockExit);
        this.events.once("shutdown", () => this.events.off("boss-defeated", unlockExit));
        this.spawnBoss = stats => {
            const boss = spawnBoss(this, stats);
            if (!boss) return false;
            this.bosses.set(boss, new BossHud(this, boss));
            boss.once("destroy", () => this.bosses.delete(boss));
            this.events.emit("boss-spawned", boss);
            return true;
        };
        this.physics.add.collider(this.m_player, this.village.obstacles, (player, obstacle) => {
            obstacle.highlight.contact();
        }, shouldCollideWithObstacle);
        this.physics.add.collider(this.m_enemies, this.village.obstacles, null,
            enemy => !enemy.stats.flying);
        const physicsWorld = this.physics.world;
        const checkBullets = () => resolveBullets(this);
        physicsWorld.on("worldstep", checkBullets);
        this.events.once("shutdown", () => physicsWorld.off("worldstep", checkBullets));

        /**
         * 브라우저 기본 우클릭 비활성화
         */
        this.input.mouse.disableContextMenu();
        bindMouseInput(this, this.m_player);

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
         * ESC 일시정지/재개 토글
         * event.repeat 체크로 키를 누르고 있을 때의 반복 입력은 무시한다.
         */
        this.input.keyboard.on("keydown-ESC", (event) => {
            if (event.repeat) return;
            if (this.artillery.aiming) return this.artillery.cancel();
            this.togglePause();
        });

        /**
         * B 상점 열기/닫기 토글
         */
        this.input.keyboard.on("keydown-B", (event) => {
            if (event.repeat) return;
            this.toggleShop();
        });

        this.physics.add.overlap(this.m_player, this.m_enemies, (player, enemy) => {
            if (player.skills.levels.ram && enemy.m_canHit) this.skillEffects.ram(enemy);
        });

        /**
         * 에임 점선
         */
        this.m_aimGraphics = this.add.graphics();
        this.m_aimGraphics.setDepth(24);

        // Arcade가 이동을 반영하고 Player가 차체를 그린 뒤 같은 좌표로 포탑과 조준선을 맞춘다.
        const syncTurret = () => {
            if (this.m_isPaused || this.m_isGameOver) {
                this.m_turret.syncMount();
                return;
            }
            this.m_turret.aimAt(this.input.activePointer);
            this._drawAimLine();
        };
        this.events.on("postupdate", syncTurret);
        this.events.once("shutdown", () => this.events.off("postupdate", syncTurret));

        /**
         * 탄약 표시 UI (카메라에 고정)
         * 무기별로 색을 따로 주기 위해 줄마다 별도 텍스트 객체 사용
         */
        const ammoTextStyle = {
            fontSize: "16px",
            fontStyle: "bold",
            color: "#f0e9d1",
            stroke: "#16252a",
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
            color: "#f0e9d1",
            stroke: "#16252a",
            strokeThickness: 3,
        });
        this.m_levelText.setScrollFactor(0);
        this.m_levelText.setDepth(100);

        /**
         * 돈 표시 UI (우측 하단, 탄약 표시 바로 위, 금색)
         */
        this.m_moneyText = this.add.text(Config.width - 16, Config.height - 56, "", {
            fontSize: "18px",
            fontStyle: "bold",
            color: "#ffd11a",
            stroke: "#000000",
            strokeThickness: 4,
        });
        this.m_moneyText.setOrigin(1, 1);
        this.m_moneyText.setScrollFactor(0);
        this.m_moneyText.setDepth(100);

        /**
         * 생존 시간과 현재 웨이브 (상단 중앙)
         */
        this.m_timeText = this.add.text(Config.width / 2, 9, "", {
            fontSize: "22px",
            fontStyle: "bold",
            color: "#f0e9d1",
            stroke: "#16252a",
            strokeThickness: 3,
        });
        this.m_timeText.setOrigin(0.5, 0);
        this.m_timeText.setScrollFactor(0);
        this.m_timeText.setDepth(100);
        this.m_waveText = this.add.text(Config.width / 2, 37, "", {
            fontFamily: "sans-serif",
            fontSize: "14px",
            fontStyle: "bold",
            color: "#ffce78",
            stroke: "#101d2b",
            strokeThickness: 3,
        }).setOrigin(0.5, 0).setScrollFactor(0).setDepth(100);
        this.m_worldClock = this.add.text(Config.width - 16, 39, "", {
            fontFamily: "sans-serif", fontSize: "15px", fontStyle: "bold",
            stroke: "#101d2b", strokeThickness: 3
        }).setOrigin(1, 0).setScrollFactor(0).setDepth(100);
        this._updateTimeText();
        if (process.env.NODE_ENV === "development" && new URLSearchParams(location.search).has("waves")) {
            enableWaveDebug(this);
        }

        /**
         * HP 표시 UI (좌측 하단, 카메라에 고정)
         */
        this.m_hpText = this.add.text(16, Config.height - 12, "", {
            fontSize: "20px",
            fontStyle: "bold",
            color: "#f0e9d1",
            stroke: "#16252a",
            strokeThickness: 3,
        });
        this.m_hpText.setOrigin(0, 1);
        this.m_hpText.setScrollFactor(0);
        this.m_hpText.setDepth(100);
        this.speedHud = new SpeedHud(this);

        /**
         * 처치 수 표시 UI (우측 상단, 카메라에 고정)
         */
        this.m_killText = this.add.text(Config.width - 16, 12, "", {
            fontSize: "20px",
            fontStyle: "bold",
            color: "#f0e9d1",
            stroke: "#16252a",
            strokeThickness: 3,
        });
        this.m_killText.setOrigin(1, 0);
        this.m_killText.setScrollFactor(0);
        this.m_killText.setDepth(100);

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

    get regularEnemyCount() {
        return this.m_enemies.getLength() - this.bosses.size;
    }

    update(time, delta) {
        if (this.m_isGameOver || this.m_isPaused) return;

        const pointer = this.input.activePointer;

        /**
         * worldX/worldY는 마우스가 움직일 때만 갱신되므로,
         * 카메라가 플레이어를 따라 이동 중일 때도 정확하도록 매 프레임 재계산
         */
        pointer.updateWorldPoint(this.cameras.main);
        for (const round of this.rounds) round.update(delta, pointer);

        this.sinceRocketAimMs += delta;
        this.waves.advance(delta, this.regularEnemyCount, this.spawnEnemy, this.spawnBoss);
        this.music.battle(this.waves, this.bosses.size, this.escapeZone);
        let row = 0;
        for (const hud of this.bosses.values()) hud.update(row++, this.m_player);
        this.dayNight = dayNightAt(this.waves.elapsedMs, this.stage.terrain);
        this.supplies.update(delta);
        this.artillery.update(pointer, delta);
        this.gunship.update(delta);
        this.smoke.update(delta);
        this.decoy.update(delta);
        this.skillEffects.update(delta);
        this.trackMarks.update(this.m_player, delta);
        drawTracers(this.tracers, this.m_bullets.getChildren());

        this._updateAmmoText();
        this._updateLevelText();
        this._updateMoneyText();
        const distance = this.escapeZone?.distanceTo(this.m_player);
        this._updateTimeText(distance);
        this._updateHpText();
        this.speedHud.update(this.m_player);
        this._updateKillText();
        // 보상 처리가 끝나고 레벨업 창을 닫은 뒤에만 탈출을 진행한다.
        if (this.escapeZone) {
            if (!this.escapeMarker) {
                this.escapeMarker = new EscapeMarker(this, this.escapeZone);
                this.m_waveText.setColor("#84ffd8");
            }
            this.escapeMarker.update(this.cameras.main, this.m_player, this.bosses.size);
            if (distance === 0 && !this.m_player.m_isDead) this.gameOver(true);
        }
    }

    _updateKillText() {
        this.m_killText.setText(`처치 ${this.m_killCount}`);
    }

    _updateHpText() {
        const player = this.m_player;
        this.m_hpText.setText(`HP ${player.m_hp} / ${player.m_maxHp}`);
        setWarningColor(this.m_hpText, player.m_hp <= player.m_maxHp * 0.3);
    }

    _updateTimeText(distance) {
        const totalSec = Math.floor(this.waves.elapsedMs / 1000);
        const min = Math.floor(totalSec / 60);
        const sec = totalSec % 60;
        this.m_timeText.setText(`${String(min).padStart(2, "0")}:${String(sec).padStart(2, "0")}`);
        if (this.m_worldClock.text !== this.dayNight.label) {
            this.m_worldClock.setText(this.dayNight.label).setColor(this.dayNight.sky);
        }
        if (this.escapeZone) {
            this.m_waveText.setText(distance === 0 ? "탈출 완료" : `탈출 지점으로 이동 · ${Math.ceil(distance / 10)} m`);
        } else {
            this.m_waveText.setText(this.waves.current
                ? `${this.stage.name}  ·  웨이브 ${this.waves.index + 1} / ${this.waves.schedule.length}`
                : this.bosses.size ? "보스 전투" : "웨이브 종료");
        }
    }

    /**
     * 사망과 탈출 모두 같은 프레임에서 전투와 기록을 멈춘다.
     */
    gameOver(escaped = false) {
        if (this.m_isGameOver) return;
        this.m_isGameOver = true;
        this.music.play(escaped ? "escape" : null);
        this.smoke.refreshMarks();
        this.artillery.cancel();
        this.artillery.stop();
        this.gunship.stop();
        this.m_player.releaseMouseButtons();

        // 모든 물리 이동 정지 + 모든 타이머(스폰, 발사, 공격 쿨다운) 정지
        this.physics.pause();
        this.time.paused = true;
        this.tweens.pauseAll();

        // 루프 사운드 정지
        this.m_player.m_tankIdle.stop();
        this.m_player.m_tankMove.stop();
        this.m_player.skidSound.stop();

        this._updateHpText();
        this._updateKillText();
        showRunResult(this, escaped);
    }

    /**
     * 게임을 멈추고 오버레이 모드로 진입한다. (ESC/상점/레벨업 공통)
     */
    _enterPause(mode) {
        this.music.setQuiet(true);
        // 처치로 레벨업하면 해당 프레임의 씬 update가 생략된다.
        this.smoke.refreshMarks();
        this.artillery.pause();
        this.gunship.pause();
        this.m_player.skidSound.pause();
        this.m_player.releaseMouseButtons();
        this.m_isPaused = true;
        this.m_pauseMode = mode;
        this.physics.pause();    // 물리 이동 정지
        this.tweens.pauseAll();
        this.time.paused = true; // 타이머(스폰/발사/공격) 정지
    }

    /**
     * ESC로 일시정지하거나 상점을 닫는다. 레벨업 선택과 게임 오버 중에는 무시한다.
     */
    togglePause() {
        if (this.m_isGameOver) return;

        if (this.m_pauseMode === null) {
            this.pauseGame();
        } else if (this.m_pauseMode === "pause" || this.m_pauseMode === "shop") {
            this.resumeGame();
        }
    }

    pauseGame() {
        this._enterPause("pause");
        this._showPauseUI();
    }

    resumeGame() {
        this.music.setQuiet(false);
        this.artillery.resume();
        this.gunship.resume();
        if (this.m_player.skidSound.isPaused) this.m_player.skidSound.resume();
        this.m_isPaused = false;
        this.m_pauseMode = null;
        this.physics.resume();
        this.tweens.resumeAll();
        this.time.paused = false;
        this._hidePauseUI();
    }

    /**
     * B 상점 토글. 게임 오버 중이거나 다른 오버레이가 열려 있으면 무시.
     */
    toggleShop() {
        if (this.m_isGameOver) return;

        if (this.m_pauseMode === null) {
            this.openShop();
        } else if (this.m_pauseMode === "shop") {
            this.resumeGame();
        }
    }

    openShop() {
        this._enterPause("shop");
        this._showShopUI();
    }

    _showShopUI() {
        const cx = Config.width / 2;
        const cy = Config.height / 2;
        const player = this.m_player;

        const overlay = this.add.rectangle(cx, cy, Config.width, Config.height, 0x000000, 0.55);
        overlay.setScrollFactor(0).setDepth(200);

        const labels = [];
        const panel = this.add.graphics().setScrollFactor(0).setDepth(200);
        panel.fillStyle(0x09151f, 0.97).fillRoundedRect(cx - 392, 66, 784, 650, 10);
        panel.lineStyle(1, 0x72858b).strokeRoundedRect(cx - 392, 66, 784, 650, 10);
        panel.fillStyle(0xffcf76).fillRect(cx - 360, 66, 64, 4);
        const label = (x, y, value, size, color, origin = 0) => {
            const text = this.add.text(cx + x, y, value, {
                fontFamily: "sans-serif", fontSize: size + "px", fontStyle: "bold", color
            }).setOrigin(origin, 0.5).setScrollFactor(0).setDepth(201);
            labels.push(text);
            return text;
        };
        label(-360, 105, "보급 상점", 28, "#ffda83");
        const moneyText = label(360, 105, "", 21, "#ffda83", 1);
        const hint = label(-360, 676, "전투 중 상단 숫자키 1~9, 0으로 보관한 아이템 사용", 16, "#bdd0da");
        const itemButtons = [];
        const storeButtons = [];
        const refresh = () => {
            this._updateHpText();
            this._updateAmmoText();
            this._updateMoneyText();
            moneyText.setText(`보유 금액  $${player.m_money}`);
            const next = this.itemBar.slots.firstEmpty;
            itemButtons.forEach((btn, i) => {
                const affordable = player.m_money >= btn.m_item.price;
                btn.setColor(affordable ? "#e5f3ff" : "#83929e");
                btn.setBackgroundColor(affordable ? "#304559" : "#1b2934");
                const canStore = affordable && next !== -1;
                storeButtons[i].setText(next === -1 ? "빈칸 없음" : `${SLOT_KEYS[next]}번 칸에 보관`)
                    .setColor(canStore ? "#ffdb8b" : "#83929e")
                    .setBackgroundColor(canStore ? "#493925" : "#1b2934");
            });
        };

        const button = (x, y, title, width, action) => {
            const btn = this.add.text(cx + x, y, title, {
                fontFamily: "sans-serif", fontSize: "16px", fontStyle: "bold",
                fixedWidth: width, fixedHeight: 42, padding: { top: 11 }, align: "center"
            }).setOrigin(0.5).setScrollFactor(0).setDepth(201).setInteractive({ useHandCursor: true });
            btn.on("pointerdown", (pointer, px, py, event) => {
                event.stopPropagation();
                action();
            });
            return btn;
        };

        let y = 96;
        SHOP_DATA.forEach((item, i) => {
            const support = item.targeted && !SHOP_DATA[i - 1]?.targeted;
            const smoke = item.smoke && !SHOP_DATA[i - 1]?.smoke;
            if (support || smoke) {
                label(-360, y + 48, support ? "전술 지원" : "연막탄", 17, "#ffda83");
                label(-267, y + 48, support ? "좌클릭으로 위치 확정  ·  우클릭 또는 ESC로 취소"
                    : `사용 위치에 ${SMOKE_MS / 1000}초간 유지  ·  반경 ${SMOKE_RADIUS}px`, 14, "#abbfc9");
                y += 42;
            }
            y += 54;
            panel.fillStyle(item.key === "gunship" ? 0x382e20 : 0x152631).fillRect(cx - 366, y - 23, 490, 46);
            const icon = this.add.image(cx - 340, y, itemIcon(this, item))
                .setScrollFactor(0).setDepth(201);
            labels.push(icon);
            label(-309, y, item.name, 17, item.color ?? "#f0e9d1");
            label(-178, y, item.description, 14, "#c2d2dd");
            label(110, y, `$${item.price}`, 17, "#ffda83", 1);
            const use = button(185, y, item.targeted ? "위치 지정" : "즉시 사용", 104, () => {
                if (player.m_money < item.price) return;
                if (item.targeted) {
                    if (item.key === "gunship" && this.gunship.active) {
                        hint.setText(`${item.name}이 끝나면 다시 요청할 수 있습니다`);
                        return;
                    }
                    this.resumeGame();
                    this.artillery.aim(point => {
                        if (item.apply(player, point)) player.spendMoney(item.price);
                    }, item);
                    return;
                }
                if (item.apply(player)) {
                    player.spendMoney(item.price);
                    hint.setText(item.smoke ? `${item.name} 전개 완료  ·  상점을 닫으면 효과가 시작됩니다` : `${item.name} 완료`);
                } else {
                    hint.setText("이미 가득 찼습니다. 나중에 쓰려면 빈칸에 보관하세요.");
                }
                refresh();
            });
            use.m_item = item;
            itemButtons.push(use);
            const store = button(306, y, "", 122, () => {
                if (player.m_money < item.price) return;
                const index = this.itemBar.store(item);
                if (index === -1) return;
                player.spendMoney(item.price);
                hint.setText(`${item.name} 보관 완료  ·  전투 중 상단 숫자키 [${SLOT_KEYS[index]}]로 사용`);
                refresh();
            });
            storeButtons.push(store);
        });
        const closeBtn = button(306, 676, "닫기 (ESC)", 122, () => this.resumeGame())
            .setColor("#101c24").setBackgroundColor("#ffda83");
        closeBtn.on("pointerover", () => closeBtn.setBackgroundColor("#fff2d8"));
        closeBtn.on("pointerout", () => closeBtn.setBackgroundColor("#ffda83"));
        refresh();
        this.m_pauseUI = [overlay, panel, ...labels, ...itemButtons, ...storeButtons, closeBtn];
    }

    _showPauseUI() {
        this.m_pauseUI = showSkillSummary(this);
    }

    _hidePauseUI() {
        this.m_pauseUI.forEach(obj => obj.destroy());
        this.m_pauseUI = [];
    }

    onLevelUp(gained) {
        this._updateLevelText();
        this.pendingLevels += gained;
        if (!this.m_isPaused) this._nextUpgrade();
    }

    _nextUpgrade(choices) {
        const player = this.m_player;
        choices ??= this.pendingLevels
            ? pickRandomUpgrades(player.m_upgradeCounts, player.unlocked, Math.random, player.vehicle.loadout) : [];
        if (!choices.length) {
            // 모두 만렙이어도 레벨 보상은 유지하고 빈 선택 창은 띄우지 않는다.
            this.pendingLevels = 0;
            if (this.m_pauseMode === "levelup") this.resumeGame();
            return;
        }
        if (!this.m_isPaused) this._enterPause("levelup");
        this._hidePauseUI();
        const level = player.m_level - this.pendingLevels + 1;
        const reroll = () => {
            const next = player.skills.reroll(choices);
            if (next) this._nextUpgrade(next);
        };
        this.m_pauseUI = showSkillMenu(this, level, choices, up => {
            if (!acquireUpgrade(player, up)) return;
            this.pendingLevels--;
            this._nextUpgrade();
        }, player.skills.canReroll(choices) ? reroll : null);
    }

    _updateLevelText() {
        const player = this.m_player;
        this.m_levelText.setText(`Lv.${player.m_level}  EXP ${player.m_exp} / ${player.m_maxExp}`);
    }

    _updateMoneyText() {
        this.m_moneyText.setText(`$ ${this.m_player.m_money}`);
    }

    _updateAmmoText() {
        const main = this.m_player.m_mainWeapon;
        const sub = this.m_player.m_subWeapon;

        this.m_ammoTextMain.setText(`${main.label} ${main.m_ammo} / ${main.m_maxAmmo}`);
        setWarningColor(this.m_ammoTextMain, main.m_ammo <= 0);

        this.m_ammoTextSub.setText(`${sub.label} ${sub.m_ammo} / ${sub.m_maxAmmo}`);
        setWarningColor(this.m_ammoTextSub, sub.m_ammo <= 0);
    }

    _drawAimLine() {
        const gfx = this.m_aimGraphics;
        gfx.clear();
        if (this.artillery.aiming) return;

        const { x: ox, y: oy } = this.m_turret.muzzle();
        const angle = this.m_turret.bearing;

        const dx = Math.cos(angle);
        const dy = Math.sin(angle);
        const canister = this.m_player.m_mainWeapon.m_name === "canister";
        const pointAim = this.m_player.m_mainWeapon.m_name === "m242";
        const pointer = this.input.activePointer;
        const range = canister ? CANISTER.range : 350;
        const end = pointAim ? { x: pointer.worldX, y: pointer.worldY } : { x: ox + dx * range, y: oy + dy * range };
        const muzzle = { x: ox, y: oy };
        const close = pointAim && (end.x - ox) * dx + (end.y - oy) * dy < 0;
        const start = close ? this.m_turret : muzzle;
        const blocked = this.village.routes.firstContact(this.m_player, start);
        const contact = blocked || this.village.routes.firstContact(start, end);
        if (canister && !blocked) {
            // 양쪽 금색 경계는 산탄, 중심선 끝의 푸른 점은 날탄이 더 뻗는 방향이다.
            for (const side of [-1, 1]) {
                const a = angle + side * CANISTER.spread / 2;
                const x = Math.cos(a), y = Math.sin(a);
                const tip = { x: ox + x * range, y: oy + y * range };
                const stop = this.village.routes.firstContact(muzzle, tip) || tip;
                const length = Math.hypot(stop.x - ox, stop.y - oy);
                for (let d = 16; d < length; d += 19) {
                    const px = Math.round(ox + x * d), py = Math.round(oy + y * d);
                    gfx.fillStyle(0x392018, 0.4).fillCircle(px, py, 2);
                    gfx.fillStyle(0xffcb73, 0.78 - 0.34 * d / range).fillRect(px - 1, py - 1, 2, 2);
                }
            }
            if (!contact) {
                const tip = { x: ox + dx * SABOT.range, y: oy + dy * SABOT.range };
                const stop = this.village.routes.firstContact(end, tip) || tip;
                const length = Math.hypot(stop.x - ox, stop.y - oy);
                for (let d = range; d < length; d += 18) {
                    gfx.fillStyle(0x97eaff, 0.52).fillCircle(ox + dx * d, oy + dy * d, 1.3);
                }
            }
        }
        const length = close ? 0 : Math.hypot((contact || end).x - ox, (contact || end).y - oy);
        for (let d = 7; !blocked && d < length; d += 13) {
            const alpha = 0.85 * (1 - d / Math.max(400, length + 50));
            const x = Math.round(ox + dx * d);
            const y = Math.round(oy + dy * d);
            gfx.fillStyle(0x392018, alpha).fillCircle(x, y, 2);
            gfx.fillStyle(0xffdb81, alpha).fillRect(x - 1, y - 1, 2, 2);
        }
        if (pointAim && !contact) {
            gfx.lineStyle(2, 0x16252a, 0.9).strokeCircle(end.x, end.y, 8);
            gfx.lineStyle(1, 0xffe3a1, 1).strokeCircle(end.x, end.y, 7);
        }
        if (contact) {
            gfx.lineStyle(2, 0x451d18, 0.8).strokeCircle(contact.x, contact.y, 6);
            gfx.lineStyle(2, 0xff9462, 1).strokeCircle(contact.x, contact.y, 4);
        }
    }
}
