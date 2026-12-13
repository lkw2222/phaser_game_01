import BaseEnemy from "./BaseEnemy";
import { ENEMY_DATA } from "./EnemyData";
import { fallDown, scatterParts } from "../effects/ZombieDeath";

export default class Zombie extends BaseEnemy {
    constructor(scene, spawn, stats = ENEMY_DATA.zombie) {
        super(scene, spawn, stats);
    }

    onDeath() {
        if (this.killedByExplosion) scatterParts(this);
        else fallDown(this);
        if (!this.killedByArtillery) {
            this.scene.sound.play("meat_hit", { volume: 0.7, detune: -200, rate: 1.5 });
        }
    }
}
