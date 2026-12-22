import { worldDepth } from "../scenes/Village";
import DamageText from "../effects/DamageText";
import RewardText from "../effects/RewardText";
import { SLOW_PERCENT, SmokeStatus } from "../items/Smoke";
import { SCREAM_SPEED_FACTOR, tickScreamBoost } from "./Scream";

const MOVE_INTERVAL_MS = 100;
const HIT_FLASH_MS = 80;

export default class BaseEnemy extends Phaser.Physics.Arcade.Sprite {
    constructor(scene, spawn, stats) {
        super(scene, spawn.x, spawn.y, stats.texture);
        scene.add.existing(this);
        scene.physics.add.existing(this);

        this.stats = stats;
        this.routes = scene.village.routes.forBody(stats);
        this.m_hp = stats.hp;
        this.m_canHit = true;
        this.m_isDead = false;
        this.killedByExplosion = false;
        this.moveElapsedMs = 0;
        this.attackCooldownMs = 0;
        this.stunRemainingMs = 0;
        this.screamBoostMs = 0;
        this.flashRemainingMs = 0;
        this.poseRemainingMs = 0;
        this.smoke = new SmokeStatus();

        this.play(stats.walkAnimation);
        this.body.setSize(stats.bodyWidth, stats.bodyHeight);
        this.m_shadow = scene.add.ellipse(this.x, this.y, stats.shadowWidth, stats.shadowHeight, 0x07141b, 0.65)
            .setSmoothness(stats.shadowWidth < 60 ? 24 : 48).setDepth(2);
        this.m_hpBar = scene.add.graphics().setDepth(20);
        this._syncVisuals();

        // 물리 충돌이 끝난 뒤 처리한다. 재시작이나 직접 제거 시에도 함께 정리한다.
        scene.events.on("update", this.update, this);
        this.once("destroy", () => {
            scene.events.off("update", this.update, this);
            this.m_shadow.destroy();
            this.m_hpBar.destroy();
        });
    }

    preUpdate(time, delta) {
        if (!this.scene.m_isPaused && !this.scene.m_isGameOver) super.preUpdate(time, delta);
    }

    update(time, delta) {
        if (!this.body || this.scene.m_isGameOver || this.scene.m_isPaused) return;
        if (this.m_canHit && (this.scene.smoke.fields.length || this.scene.decoy.active || this.hasFieldEffect)) {
            this.updateSmoke(delta);
        }
        if (this.m_hp <= 0) {
            this.die();
            return;
        }

        // 웨이브 배속과 시간 이동은 개별 적의 행동 속도에 영향을 주지 않는다.
        this._updateHitEffects(delta);
        if (this.screamBoostMs) tickScreamBoost(this, delta);
        if (this.ramCooldown) this.ramCooldown = Math.max(0, this.ramCooldown - delta);
        if (this.pushMs) {
            this.pushMs = Math.max(0, this.pushMs - delta);
            if (!this.pushMs) this.body.stop();
            this._syncVisuals();
            return;
        }
        if (this.poseRemainingMs > 0) {
            this.poseRemainingMs = Math.max(0, this.poseRemainingMs - delta);
            if (!this.poseRemainingMs) {
                this.play(this.stats.walkAnimation);
                if (this.stunRemainingMs) this.anims.pause();
            }
        }
        this.attackCooldownMs = Math.max(0, this.attackCooldownMs - delta);
        const player = this.scene.m_player;
        if (player?.active) this.updateBehavior(player, delta);
        this._syncVisuals();
    }

    updateSmoke(delta) {
        const status = this.smoke;
        const previous = status.control;
        const wasSlowed = status.slowed;
        const fields = this.scene.smoke.fields;
        const damage = status.update(fields, this, delta, this.scene.decoy.targetFor(this));
        this.hasFieldEffect = !!status.control || status.slowed;
        if (damage) this.hit({ m_isSmoke: true }, damage);
        if (previous !== status.control || wasSlowed !== status.slowed) {
            this.body.stop();
            this.moveElapsedMs = MOVE_INTERVAL_MS;
        }
    }

    // 기본 행동은 장애물을 우회해 접근한 뒤 근접 공격하는 것이다.
    updateBehavior(player, delta) {
        this.moveElapsedMs += delta;
        const moveDue = this.moveElapsedMs >= MOVE_INTERVAL_MS;
        if (moveDue) this.moveElapsedMs %= MOVE_INTERVAL_MS;
        const field = this.smoke.control;
        if (field) {
            if (this.stunRemainingMs) return;
            if (field.type === "veil") {
                this.smoke.wanderMs -= delta;
                if (this.smoke.wanderMs <= 0 || this.body.velocity.lengthSq() === 0) {
                    this.smoke.wanderMs = Phaser.Math.Between(550, 1050);
                    this.body.velocity.setToPolar(Math.random() * Math.PI * 2, this.moveSpeed);
                    this.body.setCollideWorldBounds(true);
                }
            } else if (field.type === "decoy" && moveDue) {
                if (Phaser.Math.Distance.BetweenPoints(this, field) > 8) this.moveTowards(field);
                else this.body.stop();
            }
            return;
        }
        if (!moveDue && this.attackCooldownMs > 0) return;

        const inReach = Phaser.Math.Distance.BetweenPoints(this, player) <= this.stats.range
            && this.canAttack(player);
        if (moveDue && !this.stunRemainingMs) {
            if (inReach) this.body.setVelocity(0, 0);
            else this.moveTowards(player);
        }
        if (inReach && !this.attackCooldownMs) {
            this.attackCooldownMs = this.stats.attackIntervalMs;
            this.attack(player);
        }
    }

    get moveSpeed() {
        const speed = this.stats.speed * (this.screamBoostMs ? SCREAM_SPEED_FACTOR : 1);
        return speed * (this.smoke.slowed ? 1 - SLOW_PERCENT / 100 : 1);
    }

    canAttack(player) {
        // 비행형도 벽 위에서 공격을 멈춰 서지 않고 전차가 반격할 수 있는 곳까지 나온다.
        return this.routes.clear(this, player);
    }

    moveTowards(goal) {
        const target = this.stats.flying ? goal : this.routes.waypoint(this, goal);
        // 다음 경로 갱신 전에 가까운 모서리를 지나쳤다가 반대로 움직이지 않게 한다.
        const distance = Phaser.Math.Distance.BetweenPoints(this, target);
        if (distance < 0.01) return this.body.stop();
        const speed = Math.min(this.moveSpeed, distance * 1000 / MOVE_INTERVAL_MS);
        this.scene.physics.moveToObject(this, target, speed);
    }

    showAction(durationMs) {
        this.setFlipX(this.scene.m_player.x < this.x);
        this.poseRemainingMs = durationMs;
        this.anims.stop();
        this.setFrame(4);
    }

    attack(player) {
        const [min, max] = this.stats.damage;
        player.hitMelee(Phaser.Math.Between(min, max));
    }

    _syncVisuals() {
        if (!this.poseRemainingMs && this.body.velocity.x !== 0) this.setFlipX(this.body.velocity.x < 0);
        const visibility = this.scene.nightLighting.visibilityAt(this);
        // 어둠 속에서도 추적과 충돌은 유지하고, 보이지 않는 그림자와 체력바 갱신만 건너뛴다.
        if (visibility <= 0.05) {
            this.setVisible(false).setAlpha(0);
            this.m_shadow.setVisible(false);
            this.m_hpBar.setVisible(false);
            return;
        }
        const footY = this.y + this.stats.footOffset;
        const depth = this.stats.flying ? 18 : worldDepth(footY);
        if (this.depth !== depth) this.setDepth(depth);
        const sun = this.scene.dayNight.sun;
        const length = this.stats.footOffset * sun;
        this.m_shadow.setPosition(this.x + 2 - length, footY + length * 0.55)
            .setRotation(-0.54 * sun).setScale(1 + 1.15 * sun, 1 + 0.34 * sun);
        this.setVisible(true);
        const fade = Math.min(1, visibility * 3);
        this.setAlpha(fade * (this.flashRemainingMs > 0 ? 0.82 : 1));
        this.m_shadow.setVisible(true).setAlpha((0.65 - 0.26 * sun) * fade);
        const width = this.stats.hpBarWidth;
        const bar = this.m_hpBar;
        bar.setAlpha(visibility).setVisible(width > 0);
        if (!bar.visible) return;
        bar.setPosition(this.x - width / 2, footY + 5);
        const boosted = this.screamBoostMs > 0;
        if (this.barHp === this.m_hp && this.barBoosted === boosted) return;
        this.barHp = this.m_hp;
        this.barBoosted = boosted;
        const ratio = this.m_hp / this.stats.hp;
        bar.clear().fillStyle(0x000000, 0.55).fillRect(0, 0, width, 3);
        bar.fillStyle(ratio <= 0.3 ? 0xff2222 : 0xe85c46, 1).fillRect(0, 0, width * ratio, 3);
        if (boosted) {
            const x = width + 7;
            bar.fillStyle(0x041820, 0.9).fillRoundedRect(x - 6, -5, 12, 13, 3);
            bar.lineStyle(2, 0x70faff);
            for (const y of [-3, 1]) {
                bar.lineBetween(x - 4, y + 3, x, y).lineBetween(x, y, x + 4, y + 3);
            }
        }
    }

    hit(source, damage = source.m_dmg) {
        if (!this.m_canHit) return;
        if (!source.m_isSmoke && !source.m_isArtillery && !source.fire) {
            this.scene.sound.play("hit", { volume: 0.5, detune: Phaser.Math.Between(-150, 150) });
        }
        this.m_hp = Math.max(0, this.m_hp - damage);
        if (!source.m_isSmoke || this.visible) {
            const text = new DamageText(this.scene, this.x, this.y - this.height / 2 - 2, damage);
            if (source.m_isSmoke) text.setColor("#fff3bd");
            if (source.fire) text.setColor("#ffb761");
            if (source.critical) text.setColor("#ff6657").setFontSize(23);
            if (source.instant) {
                text.setText("☠ INSTANT KILL").setColor("#ff6359").setFontSize(20);
                this.scene.sound.play("meat_hit", { rate: 0.75, volume: 0.55 });
            }
        }
        if (this.m_hp === 0) {
            this.killedByArtillery = source.m_isArtillery;
            this.queueDeath(Boolean(source.m_isExplosive || source.shatter));
            return;
        }

        // 지속 피해는 별도 경직을 주지 않는다.
        if (source.m_isSmoke || source.fire) return;
        this.stunRemainingMs = this.stats.stunMs;
        if (this.stunRemainingMs > 0) {
            this.body.setVelocity(0, 0);
            this.anims.pause();
        }
        this.flashRemainingMs = HIT_FLASH_MS;
        this.setTintFill(0xffe2a1);
    }

    _updateHitEffects(delta) {
        if (this.stunRemainingMs > 0) {
            this.stunRemainingMs = Math.max(0, this.stunRemainingMs - delta);
            if (!this.stunRemainingMs && !this.poseRemainingMs) this.anims.resume();
        }
        if (this.flashRemainingMs > 0) {
            this.flashRemainingMs = Math.max(0, this.flashRemainingMs - delta);
            if (!this.flashRemainingMs) this.clearTint();
        }
    }

    // 범위 피해로 그룹을 순회하는 도중에는 충돌만 끄고 제거는 update에서 한다.
    queueDeath(explosive) {
        this.m_hp = 0;
        this.m_canHit = false;
        this.killedByExplosion = explosive;
        this.body.stop();
        this.body.enable = false;
    }

    die() {
        if (this.m_isDead) return;
        this.m_isDead = true;
        this.m_canHit = false;
        this.onDeath();

        const player = this.scene.m_player;
        if (player?.active && !player.m_isDead) {
            const [min, max] = this.stats.reward;
            const { exp, money } = player.skills.onKill(this.stats.exp, Phaser.Math.Between(min, max));
            player.gainExp(exp);
            player.gainMoney(money);
            this.scene.supplies.drop(this.x, this.y);
            new RewardText(this.scene, this.x, this.y, money);
        }
        this.scene.m_killCount++;
        this.destroy();
    }

    onDeath() {
        // 종류별 사망 연출이나 특수 행동만 여기서 구현한다.
    }
}
