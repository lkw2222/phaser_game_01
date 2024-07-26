import HumanEnemy from "../enemies/HumanEnemy";

export function addEnemiesEvent(scene, repeatGap, enemyType, enemyName) {
    let timer = scene.time.addEvent({
        delay : repeatGap,
        callback : () => {
            //enemy object
            if(enemyType === "human") {
                scene.m_enemies.add(new HumanEnemy(scene, enemyName));
            }
        },
        loop : true
    });

    scene.m_addEnemiesEvents.push(timer);
}

export function removeOldestEnemiesEvent(scene) {
    scene.m_addEnemiesEvents[0].remove();
    scene.m_addEnemiesEvents.shift();
}

export function addEnemy(scene, enemyObj) {
    scene.m_enemies.add(enemyObj);
}