// 웨이브 시각으로부터 바람을 계산한다. 일출 이후에도 잎과 햇살은 계속 움직인다.
export function forestWind(ms) {
    const t = ms * 0.001;
    const gust = (0.5 + 0.5 * Math.sin(t * 0.57)) ** 3;
    // 돌풍 세기에 비례한 이동량을 적분해 시간 이동 시에도 안개가 튀지 않게 한다.
    const phase = t * 0.57;
    const drift = (5 * phase + 7.5 * (1 - Math.cos(phase)) - 1.5 * Math.sin(2 * phase)
        + (Math.cos(3 * phase) - 1) / 6) / (16 * 0.57);
    return { t, gust, drift };
}

export function createForestWind(scene, trees) {
    const rng = new Phaser.Math.RandomDataGenerator(["forest-breeze"]);
    const leaves = scene.add.graphics().setDepth(27.5);
    const canopy = trees.map(tree => ({
        tree, phase: rng.frac() * 2 * Math.PI, period: rng.realInRange(5, 9),
        hue: rng.pick([0xc5a452, 0xaab252, 0xe58532, 0xbb6c39])
    }));
    const pollen = scene.add.graphics().setDepth(19);
    let lastTick;

    return ({ t, gust, drift }, light) => {
        // 지면과 적은 매 프레임 갱신하고 장식용 입자만 초당 30회 다시 그린다.
        const tick = Math.floor(t * 30);
        if (tick === lastTick) return;
        lastTick = tick;
        const view = scene.cameras.main.worldView;
        leaves.clear();
        pollen.clear();
        for (const { tree, phase, period, hue } of canopy) {
            const { x, y, height } = tree;
            if (x < view.left - 530 || x > view.right + 130 ||
                y < view.top - 120 || y > view.bottom + height) continue;
            const sway = Math.sin(t * 1.84 - x * 0.005 + phase);
            tree.setRotation((0.004 + gust * 0.013) * (1.35 + sway));

            const life = ((t + drift * 0.85) / period + phase) % 1;
            const flutter = t * 3.8 + phase;
            const u = x + life * period * 41 + 16 * sway;
            const v = y - height * 0.68 + life * 165 + 18 * Math.sin(flutter * 0.64);
            const alpha = Math.sin(life * Math.PI) * (0.39 + light.sun * 0.45 + gust * 0.14);
            const dx = Math.cos(flutter) * 4, dy = Math.sin(flutter) * 2.8;
            leaves.fillStyle(hue, alpha).fillTriangle(u - dx, v - dy, u + dx, v + dy, u - dy, v + dx);
            leaves.lineStyle(1, 0xffde84, alpha).lineBetween(u - dx, v - dy, u + dx, v + dy);

            if (!light.sun) continue;
            for (let i = 0; i < 3; i++) {
                const p = phase + 2 * i;
                const travel = ((t * 6 + drift * 18 + p * 74) % 240) / 240;
                const px = x + travel * 240 - 120;
                const py = y + Math.cos(p * 3) * 76 - 25 * Math.sin(t * 0.77 + p);
                const sparkle = Math.sqrt(light.sun) * Math.sin(travel * Math.PI) * (0.5 + 0.5 * Math.sin(t * 1.63 + p));
                pollen.fillStyle(0xffd264, 0.16 * sparkle).fillCircle(px, py, 4);
                pollen.fillStyle(0xfff6bf, 0.86 * sparkle).fillRect(px, py, 2, 2);
            }
        }
    };
}
