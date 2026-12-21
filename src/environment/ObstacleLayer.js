import ObstacleHighlight from "../effects/ObstacleHighlight";

// 스프라이트의 밑변 중앙을 기준으로 물리 충돌, 탄도·경로 검사, 강조선의 경계를 맞춘다.
export function createObstacleLayer(scene) {
    const obstacles = scene.physics.add.staticGroup();
    const footprints = [];
    const highlights = [];
    function add(image, width, height, { pole = false, trunk = false, tower = false } = {}) {
        const { x, y } = image;
        const zone = scene.add.zone(x, y - height / 2, width, height);
        zone.isPost = pole || trunk;
        obstacles.add(zone);
        const rect = new Phaser.Geom.Rectangle(x - width / 2, y - height, width, height);
        footprints.push(rect);
        zone.highlight = new ObstacleHighlight(scene, image, rect, pole, trunk || tower);
        highlights.push(zone.highlight);
    }

    const update = (time, delta) => {
        if (scene.m_isPaused || scene.m_isGameOver) return;
        for (const highlight of highlights) highlight.update(scene, delta);
    };
    scene.events.on("postupdate", update);
    scene.events.once("shutdown", () => scene.events.off("postupdate", update));
    return { obstacles, footprints, add };
}
