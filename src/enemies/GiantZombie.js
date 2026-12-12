import Zombie from "./Zombie";
import { ENEMY_DATA } from "./EnemyData";

export default class GiantZombie extends Zombie {
    constructor(scene, spawn) {
        super(scene, spawn, ENEMY_DATA.giant);
    }

    attack(player) {
        this.showAction(360);
        super.attack(player);
        const dust = this.scene.add.image(this.x, this.y + this.stats.footOffset, "combat-fx", 1)
            .setDepth(3).setScale(0.4).setAlpha(0.6);
        this.scene.tweens.add({
            targets: dust, scaleX: 1.7, scaleY: 0.65, alpha: 0, duration: 420,
            onComplete: () => dust.destroy()
        });
    }
}
