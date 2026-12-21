import Zombie from "./Zombie";
import { drawBossAttack, bossImpact } from "../effects/BossEffects";
import { GAZE, gazeTarget, touchesLine } from "./GazeRush";
import DaughterEffects from "../effects/DaughterEffects";

const ATTACKS = {
    gaze: GAZE,
    rush:  { name: "돌진", range: 218, warning: 1100, duration: 560, radius: 43 },
    burst: { name: "연쇄 파열", range: 285, warning: 1450, duration: 320, radius: 49 },
    web:   { name: "거미줄", range: 254, warning: 1350, duration: 400, radius: 18 }
};

// 경고가 시작되는 순간 경로와 중심을 고정한다. 벽 너머로 이어지는 경로는 잘라낸다.
function lockTargets(boss, player, type) {
    const origin = { x: boss.x, y: boss.y };
    const angle = Math.atan2(player.y - origin.y, player.x - origin.x);
    const { routes } = boss;
    if (type === "burst") {
        return [-105, 0, 105].map(offset => ({
            x: player.x - offset * Math.sin(angle),
            y: player.y + offset * Math.cos(angle)
        })).filter(point => routes.clear(origin, point));
    }
    const rush = type === "rush";
    const length = rush ? Math.min(245, Phaser.Math.Distance.BetweenPoints(boss, player) + 40) : 285;
    return Array.from({ length: rush ? 1 : 8 }, (_, i) => {
        const a = angle + i * Math.PI / 4;
        const end = { x: origin.x + length * Math.cos(a), y: origin.y + length * Math.sin(a) };
        const bounds = boss.scene.physics.world.bounds;
        const margin = rush ? 32 : 0;
        end.x = Phaser.Math.Clamp(end.x, margin, bounds.width - margin);
        end.y = Phaser.Math.Clamp(end.y, margin, bounds.height - margin);
        return routes.firstContact(origin, end, rush ? routes.padded : routes.footprints) ?? end;
    });
}

export default class BossZombie extends Zombie {
    constructor(scene, spawn, stats) {
        super(scene, spawn, stats);
        this.patternIndex = 0;
        this.attackCooldownMs = 1200;
        this.cast = null;
        this.warning = scene.add.graphics().setDepth(5);
        if (stats.patterns.includes("gaze")) this.daughter = new DaughterEffects(this);
        this.once("destroy", () => this.warning.destroy());
        this.setFlipX(scene.m_player.x < this.x);
    }

    get enraged() {
        return this.m_hp <= this.stats.hp * (this.stats.enrageAt ?? 0);
    }

    updateBehavior(player, delta) {
        if (this.cast) {
            this.updateCast(player, delta);
            return;
        }
        if (this.smoke.control) return super.updateBehavior(player, delta);
        // 재사용 대기 중에는 이동을 갱신할 때만 장애물과 돌진 경로를 확인한다.
        if (this.attackCooldownMs && this.moveElapsedMs + delta < 100) {
            this.moveElapsedMs += delta;
            return;
        }
        const type = this.stats.patterns[this.patternIndex];
        const attack = ATTACKS[type];
        const distance = Phaser.Math.Distance.BetweenPoints(this, player);
        const gaze = type === "gaze";
        const target = gaze && gazeTarget(this, player, this.routes, this.scene.physics.world.bounds);
        const clear = gaze ? target && this.scene.nightLighting.visibilityAt(this) > 0.25
            : distance <= attack.range && this.routes.clear(this, player);
        if (clear && !this.attackCooldownMs && this.visible) {
            this.body.stop();
            this.cast = {
                ...attack, type, elapsed: 0, hit: false,
                origin: { x: this.x, y: this.y }, targets: gaze ? [target] : lockTargets(this, player, type)
            };
            this.showAction(attack.warning + attack.duration);
            if (gaze) {
                this.daughter.begin();
                return;
            }
            this.scene.sound.play(type === "burst" ? "banshee" : "meat_hit", {
                volume: 0.42, rate: 0.7
            });
            return;
        }
        this.moveElapsedMs += delta;
        if (this.moveElapsedMs < 100) return;
        this.moveElapsedMs %= 100;
        if (clear && distance < 85) this.body.stop();
        else this.moveTowards(player);
    }

    updateCast(player, delta) {
        const cast = this.cast;
        cast.elapsed += delta;
        const { type, origin, targets, radius, warning, duration } = cast;
        const progress = Phaser.Math.Clamp((cast.elapsed - warning) / duration, 0, 1);
        drawBossAttack(this.warning, cast, progress);
        if (type === "gaze") this.daughter.update(cast, progress);
        if (cast.elapsed < warning) return;

        // 돌진의 이동 경로는 충돌체 크기까지 고려해 미리 비워 둔 구간이다.
        if (type === "rush" || type === "gaze") {
            const last = { x: this.x, y: this.y };
            this.body.reset(Phaser.Math.Linear(origin.x, targets[0].x, progress),
                Phaser.Math.Linear(origin.y, targets[0].y, progress));
            if (!cast.hit && touchesLine(last, this, player, radius) && this.routes.clear(this, player)) {
                this.strike(player);
            }
        } else if (!cast.released) {
            const inArea = type === "burst"
                ? targets.some(p => Phaser.Math.Distance.BetweenPoints(p, player) <= radius && this.routes.clear(p, player))
                : targets.some(p => touchesLine(origin, p, player, radius));
            if (inArea && this.routes.clear(origin, player)) this.strike(player);
        }
        if (!cast.released) {
            cast.released = true;
            if (type !== "gaze") bossImpact(this.scene, cast);
        }
        if (progress === 1) {
            this.warning.clear();
            this.cast = null;
            this.patternIndex = (this.patternIndex + 1) % this.stats.patterns.length;
            this.attackCooldownMs = this.stats.attackIntervalMs * (this.enraged ? 0.6 : 1);
        }
    }

    strike(player) {
        this.cast.hit = true;
        // 경고가 있는 보스 공격은 일반 좀비의 근접 피해와 별도로 적용한다.
        player.hit(Phaser.Math.Between(...this.stats.damage));
    }

    onDeath() {
        super.onDeath();
        this.scene.events.emit("boss-defeated", this.stats);
    }
}
