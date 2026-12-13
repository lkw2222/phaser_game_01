import { createVillage } from "./Village";
import TrackMarks from "../effects/TrackMarks";
import { createNightLighting } from "../effects/NightLighting";
import { dayNightAt } from "../environment/DayNightManager";
import { drawTracers } from "../effects/CombatEffects";
import { impactPoint, playObstacleImpact } from "../effects/ObstacleImpact";
import { Scene } from 'phaser';
import Config from "../Config";
import Player from "../units/Player";
import { spawnEnemy, spawnBoss } from "../utils/enemyManager";
import { bindMouseInput } from "../utils/mouseManager";
import BossHud from "../effects/BossHud";
import EscapeZone from "./EscapeZone";
import EscapeMarker from "../effects/EscapeMarker";
import { showRunResult } from "../effects/RunResult";
import WaveManager from "../waves/WaveManager";
import { WAVES } from "../waves/WaveData";
import { enableWaveDebug } from "../waves/WaveDebug";
import Turret from "../units/Turret";
import {UPGRADE_DATA, pickRandomUpgrades, cumulativePercent} from "../upgrades/UpgradeData";
import {SHOP_DATA} from "../shop/ShopData";
import SupplyDrops from "../items/SupplyDrops";
import { itemIcon } from "../items/ItemIcon.js";
import SmokeFields from "../effects/SmokeFields";
import ArtillerySupport from "../effects/ArtillerySupport";
import { SMOKE_MS, SMOKE_RADIUS } from "../items/Smoke.js";
import ItemBar from "../items/ItemBar";
import { SLOT_KEYS } from "../items/ItemSlots.js";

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

    create() {
        /**
         * 게임 오버 상태 초기화
         * Clock(this.time)은 재시작 시 paused 값이 유지되므로 명시적으로 해제한다.
         */
        this.m_isGameOver = false;
        this.m_isPaused = false;
        this.m_pauseMode = null; // null | "pause" | "shop" | "levelup"
        this.m_pauseUI = [];
        this.time.paused = false;
        this.tweens.resumeAll();
        this.m_killCount = 0;

        /**
         * 맵 크기 설정
         */
        this.physics.world.setBounds(0, 0, Config.mapWidth, Config.mapHeight);
        this.cameras.main.setBounds(0, 0, Config.mapWidth, Config.mapHeight);

        this.waves = new WaveManager();
        this.dayNight = dayNightAt(0);
        this.village = createVillage(this, Config.mapWidth, Config.mapHeight);

        /**
         * 플레이어
         * @type {Player}
         */
        this.m_player = new Player(this, Config.mapWidth / 2, Config.mapHeight / 2);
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
        this.artillery = new ArtillerySupport(this);
        this.itemBar = new ItemBar(this);

        /**
         * 총알
         */
        this.m_bullets = this.add.group();

        /**
         * 적 생성
         * @type {Phaser.Physics.Arcade.Group}
         */
        this.m_enemies = this.physics.add.group();
        this.spawnEnemy = type => spawnEnemy(this, type);
        this.bosses = new Map();
        this.escapeZone = null;
        this.escapeMarker = null;
        const unlockExit = stats => {
            if (!stats.isFinal || this.escapeZone || this.m_isGameOver) return;
            this.escapeZone = new EscapeZone(this.m_player, this.village.roads, Config.mapWidth);
        };
        this.events.on("boss-defeated", unlockExit);
        this.events.once("shutdown", () => this.events.off("boss-defeated", unlockExit));
        this.spawnBoss = stats => {
            const boss = spawnBoss(this, stats);
            if (!boss) return false;
            this.bosses.set(boss, new BossHud(this, boss));
            boss.once("destroy", () => this.bosses.delete(boss));
            return true;
        };
        this.physics.add.collider(this.m_player, this.village.obstacles, (player, obstacle) => {
            obstacle.highlight.contact();
        });
        this.physics.add.collider(this.m_enemies, this.village.obstacles);
        this.physics.add.overlap(this.m_bullets, this.village.obstacles, (bullet, obstacle) => {
            const point = impactPoint(bullet.body, obstacle.body);
            playObstacleImpact(this, point, bullet.m_isExplosive, bullet.m_blastScale);
            bullet.destroy();
        });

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
            // 관통 중 같은 적과 여러 프레임 겹쳐도 한 번만 타격한다.
            (bullet, enemy) => bullet.active && enemy.m_canHit && !bullet.hitTargets?.has(enemy),
            this
        );

        /**
         * 에임 점선
         */
        this.m_aimGraphics = this.add.graphics();
        this.m_aimGraphics.setDepth(24);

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

        this.m_turret.aimAt(pointer);

        this.waves.advance(delta, this.regularEnemyCount, this.spawnEnemy, this.spawnBoss);
        let row = 0;
        for (const hud of this.bosses.values()) hud.update(row++, this.m_player);
        this.dayNight = dayNightAt(this.waves.elapsedMs);
        this.supplies.update(delta);
        this.artillery.update(pointer, delta);
        this.smoke.update(delta);
        this.trackMarks.update(this.m_player, delta);
        drawTracers(this.tracers, this.m_bullets.getChildren());

        this._drawAimLine();
        this._updateAmmoText();
        this._updateLevelText();
        this._updateMoneyText();
        const distance = this.escapeZone?.distanceTo(this.m_player);
        this._updateTimeText(distance);
        this._updateHpText();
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
                ? `웨이브 ${this.waves.index + 1} / ${WAVES.length}`
                : this.bosses.size ? "보스 전투" : "웨이브 종료");
        }
    }

    /**
     * 사망과 탈출 모두 같은 프레임에서 전투와 기록을 멈춘다.
     */
    gameOver(escaped = false) {
        if (this.m_isGameOver) return;
        this.m_isGameOver = true;
        this.smoke.refreshMarks();
        this.artillery.cancel();
        this.artillery.stop();
        this.m_player.releaseMouseButtons();

        // 모든 물리 이동 정지 + 모든 타이머(스폰, 발사, 공격 쿨다운) 정지
        this.physics.pause();
        this.time.paused = true;
        this.tweens.pauseAll();

        // 루프 사운드 정지
        this.m_player.m_tankIdle.stop();
        this.m_player.m_tankMove.stop();

        this._updateHpText();
        this._updateKillText();
        showRunResult(this, escaped);
    }

    /**
     * 게임을 멈추고 오버레이 모드로 진입한다. (ESC/상점/레벨업 공통)
     */
    _enterPause(mode) {
        // 처치로 레벨업하면 해당 프레임의 씬 update가 생략된다.
        this.smoke.refreshMarks();
        this.artillery.pause();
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
        this.artillery.resume();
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
        panel.fillStyle(0x09151f, 0.97).fillRoundedRect(cx - 392, 66, 784, 604, 10);
        panel.lineStyle(1, 0x72858b).strokeRoundedRect(cx - 392, 66, 784, 604, 10);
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
        const hint = label(-360, 628, "전투 중 상단 숫자키 1~9, 0으로 보관한 아이템 사용", 16, "#bdd0da");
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

        label(-360, 284, "연막", 17, "#ffda83");
        label(-304, 284, `사용 위치에 ${SMOKE_MS / 1000}초간 유지  ·  반경 ${SMOKE_RADIUS}px`, 14, "#abbfc9");
        SHOP_DATA.forEach((item, i) => {
            const y = 150 + i * 48 + (item.smoke ? 38 : 0);
            panel.fillStyle(0x152631).fillRect(cx - 366, y - 23, 490, 46);
            const icon = this.add.image(cx - 340, y, itemIcon(this, item))
                .setScrollFactor(0).setDepth(201);
            labels.push(icon);
            label(-309, y, item.name, 17, item.color ?? "#f0e9d1");
            label(-178, y, item.description, 14, "#c2d2dd");
            label(110, y, `$${item.price}`, 17, "#ffda83", 1);
            const use = button(185, y, item.targeted ? "범위 지정" : "즉시 사용", 104, () => {
                if (player.m_money < item.price) return;
                if (item.targeted) {
                    this.resumeGame();
                    this.artillery.aim(point => {
                        if (item.apply(player, point)) player.spendMoney(item.price);
                    });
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
        const closeBtn = button(306, 628, "닫기 (ESC)", 122, () => this.resumeGame())
            .setColor("#101c24").setBackgroundColor("#ffda83");
        closeBtn.on("pointerover", () => closeBtn.setBackgroundColor("#fff2d8"));
        closeBtn.on("pointerout", () => closeBtn.setBackgroundColor("#ffda83"));
        refresh();
        this.m_pauseUI = [overlay, panel, ...labels, ...itemButtons, ...storeButtons, closeBtn];
    }

    _showPauseUI() {
        const cx = Config.width / 2;
        const cy = Config.height / 2;

        // 반투명 배경
        const overlay = this.add.rectangle(cx, cy, Config.width, Config.height, 0x000000, 0.5);
        overlay.setScrollFactor(0).setDepth(200);

        // 일시정지 문구
        const title = this.add.text(cx, cy - 200, "일시정지", {
            fontSize: "56px",
            fontStyle: "bold",
            color: "#ffffff",
            stroke: "#000000",
            strokeThickness: 6,
        });
        title.setOrigin(0.5).setScrollFactor(0).setDepth(201);

        // 업그레이드 현황 헤더
        const header = this.add.text(cx, cy - 130, "─ 업그레이드 현황 ─", {
            fontSize: "22px",
            fontStyle: "bold",
            color: "#ffd11a",
            stroke: "#000000",
            strokeThickness: 4,
        });
        header.setOrigin(0.5, 0).setScrollFactor(0).setDepth(201);

        // 현황 목록: 이름, 횟수, 누적 효과
        const counts = this.m_player.m_upgradeCounts;
        const lines = UPGRADE_DATA
            .filter((up) => (counts[up.key] || 0) > 0)
            .map((up) => {
                const n = counts[up.key];
                const effect = up.summary ? up.summary(n) : `+${cumulativePercent(up.pct, n)}%`;
                return `${up.name}   ×${n}   (${effect})`;
            });
        const bodyStr = lines.length ? lines.join("\n") : "아직 적용한 업그레이드가 없습니다";

        const body = this.add.text(cx, cy - 90, bodyStr, {
            fontSize: "20px",
            fontStyle: "bold",
            color: "#ffffff",
            stroke: "#000000",
            strokeThickness: 3,
            align: "center",
            lineSpacing: 10,
        });
        body.setOrigin(0.5, 0).setScrollFactor(0).setDepth(201);

        // 다시시작 버튼 (목록 아래에 고정 배치)
        const button = this.add.text(cx, Config.height - 114, "다시시작 (ESC)", {
            fontSize: "26px",
            fontStyle: "bold",
            color: "#ffffff",
            backgroundColor: "#2266cc",
            padding: { x: 28, y: 14 },
        });
        button.setOrigin(0.5).setScrollFactor(0).setDepth(201);
        button.setInteractive({ useHandCursor: true });
        button.on("pointerover", () => button.setBackgroundColor("#3388ee"));
        button.on("pointerout", () => button.setBackgroundColor("#2266cc"));
        button.on("pointerdown", (pointer, x, y, event) => {
            // 씬의 발사 핸들러가 이어서 실행되지 않도록 전파를 막는다
            event.stopPropagation();
            this.resumeGame();
        });

        this.m_pauseUI = [overlay, title, header, body, button];
    }

    _hidePauseUI() {
        this.m_pauseUI.forEach(obj => obj.destroy());
        this.m_pauseUI = [];
    }

    /**
     * 레벨업 시 호출. 게임을 멈추고 레벨업 오버레이를 띄운다.
     * 일시정지와 같은 freeze/resume 메커니즘을 재사용한다.
     */
    onLevelUp(level) {
        if (this.m_isPaused) return;
        this._enterPause("levelup");
        this._showLevelUpUI(level);
    }

    _showLevelUpUI(level) {
        const cx = Config.width / 2;
        const cy = Config.height / 2;

        // 반투명 배경
        const overlay = this.add.rectangle(cx, cy, Config.width, Config.height, 0x000000, 0.5);
        overlay.setScrollFactor(0).setDepth(200);

        // LEVEL UP! 문구
        const title = this.add.text(cx, cy - 150, "LEVEL UP!", {
            fontSize: "60px",
            fontStyle: "bold",
            color: "#ffd11a",
            stroke: "#000000",
            strokeThickness: 6,
        });
        title.setOrigin(0.5).setScrollFactor(0).setDepth(201);

        // 도달한 레벨 + 안내
        const sub = this.add.text(cx, cy - 95, `Lv.${level}  ·  업그레이드를 선택하세요`, {
            fontSize: "22px",
            fontStyle: "bold",
            color: "#ffffff",
            stroke: "#000000",
            strokeThickness: 4,
        });
        sub.setOrigin(0.5).setScrollFactor(0).setDepth(201);

        // 업그레이드 카드 3장 (랜덤)
        const choices = pickRandomUpgrades(3);
        const spacing = 240;
        const startX = cx - spacing * (choices.length - 1) / 2;

        const cards = choices.map((up, i) => {
            const n = this.m_player.m_upgradeCounts[up.key] || 0;
            const effect = up.cardText ? up.cardText(n) : `\n+${Math.round(up.pct * 100)}%`;
            const card = this.add.text(startX + i * spacing, cy + 20, `${up.name}\n${effect}`, {
                fontSize: "22px",
                fontStyle: "bold",
                color: "#ffffff",
                backgroundColor: "#333a4d",
                padding: { x: 16, y: 24 },
                align: "center",
                lineSpacing: 6,
                fixedWidth: 180,
            });
            card.setOrigin(0.5).setScrollFactor(0).setDepth(201);
            card.setInteractive({ useHandCursor: true });
            card.on("pointerover", () => card.setBackgroundColor("#4a5570"));
            card.on("pointerout", () => card.setBackgroundColor("#333a4d"));
            card.on("pointerdown", (pointer, x, y, event) => {
                event.stopPropagation();
                up.apply(this.m_player);
                this.m_player.recordUpgrade(up.key);
                this.resumeGame();
            });
            return card;
        });

        this.m_pauseUI = [overlay, title, sub, ...cards];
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

        this.m_ammoTextMain.setText(`주포 ${main.m_ammo} / ${main.m_maxAmmo}`);
        setWarningColor(this.m_ammoTextMain, main.m_ammo <= 0);

        this.m_ammoTextSub.setText(`보조 ${sub.m_ammo} / ${sub.m_maxAmmo}`);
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
        const end = { x: ox + dx * 350, y: oy + dy * 350 };
        const muzzle = { x: ox, y: oy };
        const blocked = this.village.routes.firstContact(this.m_player, muzzle);
        const contact = blocked || this.village.routes.firstContact(muzzle, end);
        const length = Math.hypot((contact || end).x - ox, (contact || end).y - oy);
        for (let d = 7; !blocked && d < length; d += 13) {
            const alpha = 0.85 * (1 - d / 400);
            const x = Math.round(ox + dx * d);
            const y = Math.round(oy + dy * d);
            gfx.fillStyle(0x392018, alpha).fillCircle(x, y, 2);
            gfx.fillStyle(0xffdb81, alpha).fillRect(x - 1, y - 1, 2, 2);
        }
        if (contact) {
            gfx.lineStyle(2, 0x451d18, 0.8).strokeCircle(contact.x, contact.y, 6);
            gfx.lineStyle(2, 0xff9462, 1).strokeCircle(contact.x, contact.y, 4);
        }
    }
}
