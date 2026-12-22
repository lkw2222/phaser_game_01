export const DECOY_MS = 12000;

export function canPlaceDecoy(scene, point) {
    const { width, height } = scene.physics.world.bounds;
    const routes = scene.village.routes;
    return point.x >= 20 && point.y >= 20 && point.x <= width - 20 && point.y <= height - 20
        && routes.clear(point, point, routes.padded);
}

export const DECOY_ITEM = {
    key: "decoy", name: "유인기", price: 350, color: "#ff7587", targeted: true,
    description: `${DECOY_MS / 1000}초간 모든 일반 적을 유인`,
    apply(player, point) {
        if (!point || !canPlaceDecoy(player.scene, point)) return false;
        player.scene.decoy.deploy(point);
        return true;
    }
};
