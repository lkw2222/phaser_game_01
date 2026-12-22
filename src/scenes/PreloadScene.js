import { Scene } from 'phaser';
import { ENEMY_DATA } from "../enemies/EnemyData";
import { STAGES } from "../stages/StageData";
import { FOREST_PROPS } from "../stages/ForestObstacles";
import { createHullFrames } from "../units/HullArt";
import Soundtrack from "../audio/Soundtrack";

const enemies = [...Object.values(ENEMY_DATA), ...new Set(STAGES.flatMap(stage => stage.bosses))];

/**
 * 자원을 미리 불러오는 씬
 */
export class PreloadScene extends Scene {
    constructor () {
        super("PreloadScene")
    }

    preload () {
        // filecomplete는 다운로드와 이미지·오디오 디코딩이 모두 끝난 파일만 센다.
        this.readyFiles = 0;
        const status = document.getElementById("loading-status");
        const bar = document.getElementById("loading-bar");
        const value = document.getElementById("loading-value");
        const update = () => {
            const total = this.load.totalToLoad;
            const percent = total ? Math.floor(this.readyFiles * 100 / total) : 100;
            bar.style.setProperty("--progress", percent + "%");
            bar.setAttribute("aria-valuenow", percent);
            value.textContent = percent + "%";
            if (this.readyFiles === 0) status.textContent = "게임 자원 불러오는 중";
            if (this.readyFiles === total) status.textContent = "전차 선택 화면 준비 중";
        };
        this.load.once("start", update);
        this.load.on("filecomplete", () => {
            this.readyFiles++;
            update();
        });
        this.load.setPath('assets');
        // 탈출 결과 화면에서 다음 스테이지를 미리 보여 준다.
        for (const { preview } of STAGES.slice(1)) this.load.image(preview, `stages/${preview}.png`);
        this.load.image("patton-deploy", "village/patton-deploy.png");
        this.load.spritesheet("bradley-hull", "village/bradley-hull.png", { frameWidth: 40, frameHeight: 54 });
        this.load.spritesheet("stryker-hull", "village/stryker-hull.png", { frameWidth: 40, frameHeight: 54 });
        this.load.image("stryker-turret", "village/stryker-turret.png");
        this.load.image("stryker-deploy", "village/stryker-deploy.png");
        for (const key of ["bradley-deploy", "bradley-turret", "bradley-launcher", "m242-round", "tow-missile"]) {
            this.load.image(key, `village/${key}.png`);
        }

        for (const { texture, frameWidth, frameHeight, partsSize, folder = "village" } of enemies) {
            this.load.spritesheet(texture, `${folder}/${texture}.png`, { frameWidth, frameHeight });
            const size = partsSize ?? (texture === "zombie" ? 24 : 48);
            this.load.spritesheet(`${texture}-parts`, `${folder}/${texture}-parts.png`, {
                frameWidth: size, frameHeight: size
            });
        }
        this.load.spritesheet("corpse-saw", "forest/corpse-saw.png", { frameWidth: 184, frameHeight: 64 });
        this.load.spritesheet("zombie-fall", "village/zombie-fall.png", {
            frameWidth: 64,
            frameHeight: 44,
        });

        // player
        this.load.spritesheet("hull-base", "village/patton-hull.png", {
            frameWidth: 40,
            frameHeight: 54,
        });
        this.load.spritesheet("turret", "village/patton-turret.png", {
            frameWidth: 30,
            frameHeight: 52,
        });
        this.load.image("secondary", "village/secondary.png");

        // bullet
        this.load.spritesheet("bullet", "quarry/shell.png", {
            frameWidth: 16,
            frameHeight: 16,
        });
        this.load.spritesheet("gun_bullet", "quarry/tracer.png", {
            frameWidth: 1,
            frameHeight: 40,
        });

        this.load.image("paddies", "village/paddies.jpg");
        const forest = ["floor", "clearing", "dirt", "undergrowth", "fir", "cedar", "pine", "oak", "elm", "maple"];
        for (const name of [...forest, ...FOREST_PROPS.map(prop => prop.name)]) {
            this.load.image("forest-" + name, `forest/${name}.png`);
        }
        for (const key of ["blue-house", "red-house", "market", "pole", "streetlamp"]) {
            this.load.image(key, `village/${key}.png`);
        }

        this.load.spritesheet("combat-fx", "village/combat-fx.png", {
            frameWidth: 64,
            frameHeight: 64,
        });

        /**
         * 효과음
         */
        this.load.audio("meat_hit", "sounds/effect/meat_hit.mp3");
        this.load.audio("banshee", "sounds/effect/banshee.wav");
        this.load.audio("daughter-gaze", "sounds/effect/daughter-gaze.wav");
        this.load.audio("daughter-rush", "sounds/effect/daughter-rush.wav");
        this.load.audio("leech-dig", "sounds/effect/leech-dig.wav");
        this.load.audio("leech-bite", "sounds/effect/leech-bite.wav");
        this.load.audio("saw-rev", "sounds/effect/saw-rev.wav");
        this.load.audio("saw-cut", "sounds/effect/saw-cut.wav");
        for (const name of ["wind", "crickets", "birds", "hum", "alert"]) {
            this.load.audio("forest-" + name, `sounds/effect/forest-${name}.wav`);
        }
        this.load.audio("rupture", "sounds/effect/rupture.wav");
        this.load.audio("hit", "sounds/effect/hit.mp3");
        this.load.audio("tank_idle", "sounds/effect/tank_idle.mp3");
        this.load.audio("tank_move", "sounds/effect/tank_move.mp3");
        this.load.audio("track_skid", "sounds/effect/track_skid.wav");
        this.load.audio("artillery_shot", "sounds/effect/artillery_shot.mp3");
        this.load.audio("tow-launch", "sounds/effect/tow-launch.wav");
        this.load.audio("jet-pass", "sounds/effect/jet-pass.wav");
        for (const name of ["incoming", "impact-1", "impact-2", "impact-3", "gunship-engine", "gunship-gau", "gunship-40"]) {
            this.load.audio(name, `sounds/effect/${name}.wav`);
        }
        this.load.audio("machinegun_shot", "sounds/effect/machinegun.mp3");
        this.load.audio("empty_weapon", "sounds/effect/empty_weapon.mp3");
    }

    create () {
        const screen = document.getElementById("loading-screen");
        if (this.readyFiles < this.load.totalToLoad) {
            document.getElementById("loading-status").textContent = "게임 자원을 불러오지 못했습니다";
            screen.classList.add("failed");
            return;
        }
        createHullFrames(this.textures);

        /**
         * 애니메이션
         */
        // 이동 4장, 특수 동작 1장, 쓰러지는 동작 3장 뒤에 보스 전용 동작이 이어진다.
        for (const stats of enemies) {
            this.anims.create({
                key: stats.walkAnimation,
                frames: this.anims.generateFrameNumbers(stats.texture, {
                    start: 0, end: stats.texture === "zombie" ? 1 : 3
                }),
                frameRate: stats.walkRate,
                repeat: -1
            });
        }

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

        this.registry.set("soundtrack", new Soundtrack(this.sound, this.game.events));
        this.scene.get("VehicleSelectScene").events.once("render", () => screen.remove());
        this.scene.start("VehicleSelectScene");
    }
}
