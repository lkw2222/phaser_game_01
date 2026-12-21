import Zombie from "../enemies/Zombie";
import ZombieDog from "../enemies/ZombieDog";
import GiantZombie from "../enemies/GiantZombie";
import ExploderZombie from "../enemies/ExploderZombie";
import ScreamerZombie from "../enemies/ScreamerZombie";
import BossZombie from "../enemies/BossZombie";
import IronLeech from "../enemies/IronLeech";
import SawWorker from "../enemies/SawWorker";
import { Maggot, BirdZombie, SoldierZombie } from "../enemies/ForestEnemies";
import { ENEMY_DATA } from "../enemies/EnemyData";

const ENEMY_TYPES = {
    zombie: Zombie, dog: ZombieDog, giant: GiantZombie,
    exploder: ExploderZombie, screamer: ScreamerZombie,
    maggot: Maggot, bird: BirdZombie, soldier: SoldierZombie
};

export function spawnEnemy(scene, type) {
    // 성체 한 마리마다 분열 시 늘어나는 한 자리를 남겨 둔다.
    const wave = scene.waves.current;
    if (wave && (wave.weights.maggot || wave.soldierLimit != null)) {
        let free = wave.limit - scene.regularEnemyCount;
        let soldiers = 0;
        for (const enemy of scene.m_enemies.getChildren()) {
            if (enemy instanceof Maggot) free--;
            if (enemy instanceof SoldierZombie) soldiers++;
        }
        if (free <= 0) return false;
        if ((type === "maggot" && free === 1) ||
            (type === "soldier" && soldiers >= wave.soldierLimit)) type = "zombie";
    }
    const routes = scene.village.routes.forBody(ENEMY_DATA[type] ?? ENEMY_DATA.zombie);
    const point = routes.spawn(scene.cameras.main.worldView, scene.m_player);
    if (!point) return false;
    const Enemy = ENEMY_TYPES[type] ?? Zombie;
    scene.m_enemies.add(new Enemy(scene, point, ENEMY_DATA[type]));
    return true;
}

export function spawnBoss(scene, stats) {
    const routes = scene.village.routes.forBody(stats);
    const point = routes.spawn(scene.cameras.main.worldView, scene.m_player);
    if (!point) return null;
    const Boss = stats.patterns.includes("sweep") ? SawWorker : stats.burrowDamage ? IronLeech : BossZombie;
    const boss = new Boss(scene, point, stats);
    scene.m_enemies.add(boss);
    return boss;
}
