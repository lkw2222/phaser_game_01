const CORPSE_DURATION = 2000;

export function fallDown(zombie) {
    const { scene, x, y, flipX, depth, stats } = zombie;
    const facing = flipX ? -1 : 1;
    const original = stats.texture === "zombie";
    const groundY = y + stats.footOffset;
    const shadow = scene.add.ellipse(x, groundY, stats.shadowWidth, stats.shadowHeight, 0x07141b, 0.54).setDepth(1.5);
    const body = original
        ? scene.add.image(x + facing * 8, groundY + 2, "zombie-fall", 0).setOrigin(0.5, 1)
        : scene.add.image(x, y, stats.texture, 5);
    body.setFlipX(flipX).setDepth(depth);

    // Use scene time for both the fall and the two seconds on the ground.
    let frame = original ? 0 : 5;
    const last = original ? 3 : 7;
    scene.time.addEvent({
        delay: 100,
        repeat: last - frame - 1,
        callback: () => {
            body.setFrame(++frame);
            const width = original ? 22 + frame * 9
                : Phaser.Math.Linear(stats.shadowWidth, stats.frameWidth * 0.83, (frame - 5) / 2);
            shadow.setDisplaySize(width, stats.shadowHeight);
            if (original) shadow.setX(x + facing * frame * 4);
            if (frame === last) {
                body.setDepth(1.6);
                scene.time.delayedCall(CORPSE_DURATION, () => {
                    body.destroy();
                    shadow.destroy();
                });
            }
        }
    });
}

// Sheet order: head, torso, arms, legs. Give each piece its own flight arc.
const angles = [-90, 90, -30, -150, 150, 30];

export function scatterParts(zombie) {
    const { scene, x, y, flipX, stats } = zombie;
    const parts = angles.map((angle, frame) => {
        const direction = Phaser.Math.DegToRad(angle + Phaser.Math.Between(-17, 17));
        const distance = Phaser.Math.Between(65, 100);
        return {
            image: scene.add.image(x, y, `${stats.texture}-parts`, frame).setDepth(23).setFlipX(flipX),
            dx: Math.cos(direction) * distance,
            dy: Math.sin(direction) * distance * 0.72,
            height: Phaser.Math.Between(25, 55),
            spin: Phaser.Math.FloatBetween(4, 9) * (frame % 2 ? -1 : 1)
        };
    });
    scene.tweens.addCounter({
        from: 0, to: 1, duration: 680,
        onUpdate: tween => {
            const t = tween.getValue();
            const travel = 1 - (1 - t) ** 2;
            const lift = 4 * t * (1 - t);
            for (const part of parts) {
                part.image.setPosition(x + part.dx * travel, y + stats.footOffset * t + part.dy * travel - part.height * lift);
                part.image.setRotation(part.spin * t);
                part.image.setAlpha(Math.min(1, (1 - t) * 4));
            }
        },
        onComplete: () => {
            for (const part of parts) part.image.destroy();
        }
    });
}
