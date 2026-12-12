import Zombie from "./Zombie";
import { ENEMY_DATA } from "./EnemyData";

export default class ZombieDog extends Zombie {
    constructor(scene, spawn) {
        super(scene, spawn, ENEMY_DATA.dog);
    }

    attack(player) {
        this.showAction(160);
        super.attack(player);
    }
}
