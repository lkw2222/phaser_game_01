import Zombie from "./Zombie";
import { ENEMY_DATA } from "./EnemyData.js";
import { splitPositions } from "./LarvaSpawn.js";
import EnemyRocket from "../weapons/EnemyRocket.js";

export class Maggot extends Zombie {
    attack(player) {
        this.showAction(250);
        super.attack(player);
    }

    onDeath() {
        super.onDeath();
        const scene = this.scene;
        const positions = splitPositions(this, this.routes.footprints, scene.physics.world.bounds);
        for (const point of positions) {
            const larva = new Zombie(scene, point, ENEMY_DATA.larva);
            scene.m_enemies.add(larva);
            // 전차 바로 밑에서 분리돼도 즉시 근접 피해를 입히지 않는다.
            larva.attackCooldownMs = 500;
            larva.showAction(220);
        }
    }
}

export class BirdZombie extends Zombie {
    attack(player) {
        this.showAction(220);
        super.attack(player);
    }
}

export class SoldierZombie extends Zombie {
    constructor(scene, point) {
        super(scene, point, ENEMY_DATA.soldier);
        this.sight = scene.add.graphics().setDepth(28);
        this.once("destroy", () => this.sight.destroy());
    }

    canAttack(player) {
        // 밤에는 전차에서 식별할 수 있는 거리까지 다가온 뒤 조준한다.
        return !this.stunRemainingMs && this.scene.nightLighting.visibilityAt(this) > 0.25
            && this.routes.clear(this, player);
    }

    attack(player) {
        this.body.stop();
        // 같은 장면의 군인들이 한꺼번에 발사하지 않도록 조준 시작을 엇갈리게 한다.
        // 대기 중 보스가 나타나면 직전 조준부터 늘어난 간격을 적용한다.
        const scene = this.scene;
        if (scene.sinceRocketAimMs < (scene.bosses.size ? 1500 : 1000)) {
            this.attackCooldownMs = 100;
            return;
        }
        scene.sinceRocketAimMs = 0;
        this.showAction(this.stats.aimMs);
        this.target = { x: player.x, y: player.y };
        this.drawWarning();
    }

    updateBehavior(player, delta) {
        if (!this.target) return super.updateBehavior(player, delta);
        if (this.smoke.control || this.stunRemainingMs) {
            this.cancelAim();
            return super.updateBehavior(player, delta);
        }
        if (this.poseRemainingMs > 0) return this.drawWarning();
        new EnemyRocket(this.scene, this, this.target, this.stats);
        this.target = null;
        this.sight.clear();
    }

    cancelAim() {
        this.target = null;
        this.sight.clear();
        this.poseRemainingMs = 0;
        this.play(this.stats.walkAnimation);
        if (this.stunRemainingMs) this.anims.pause();
    }

    hit(source, damage) {
        super.hit(source, damage);
        if (this.target && (!this.m_canHit || this.stunRemainingMs)) this.cancelAim();
    }

    drawWarning() {
        const { x, y } = this.target;
        const progress = 1 - this.poseRemainingMs / this.stats.aimMs;
        const r = this.stats.blastRadius;
        const g = this.sight.clear();
        const color = progress > 0.76 ? 0xff4326 : 0xff8846;
        g.lineStyle(3, 0x360c1c, 0.55).lineBetween(this.x, this.y, x, y);
        g.lineStyle(1, color, 0.95).lineBetween(this.x, this.y, x, y);
        g.lineStyle(2, color, 0.55).strokeCircle(x, y, r);
        g.lineStyle(3, 0xffecd0, 0.92).beginPath()
            .arc(x, y, r, -Math.PI / 2, Math.PI * (progress * 2 - 0.5)).strokePath();
        g.lineStyle(2, color, 1);
        for (const sign of [-1, 1]) {
            g.lineBetween(x + 6 * sign, y, x + 15 * sign, y);
            g.lineBetween(x, y + 6 * sign, x, y + 15 * sign);
        }
    }
}
