import Zombie from "../enemies/Zombie";
import ZombieDog from "../enemies/ZombieDog";
import GiantZombie from "../enemies/GiantZombie";
import ExploderZombie from "../enemies/ExploderZombie";
import ScreamerZombie from "../enemies/ScreamerZombie";
import BossZombie from "../enemies/BossZombie";
import { ENEMY_DATA } from "../enemies/EnemyData";

const ENEMY_TYPES = {
    zombie: Zombie, dog: ZombieDog, giant: GiantZombie,
    exploder: ExploderZombie, screamer: ScreamerZombie
};

export function spawnEnemy(scene, type) {
    const routes = scene.village.routes.forBody(ENEMY_DATA[type] ?? ENEMY_DATA.zombie);
    const point = routes.spawn(scene.cameras.main.worldView, scene.m_player);
    if (!point) return false;
    const Enemy = ENEMY_TYPES[type] ?? Zombie;
    scene.m_enemies.add(new Enemy(scene, point));
    return true;
}

export function spawnBoss(scene, stats) {
    const routes = scene.village.routes.forBody(stats);
    const point = routes.spawn(scene.cameras.main.worldView, scene.m_player);
    if (!point) return null;
    const boss = new BossZombie(scene, point, stats);
    scene.m_enemies.add(boss);
    return boss;
}
