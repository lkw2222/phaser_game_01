// Draw in model pixels, then compress the ground plane and lift the roof.
// The inverse transform keeps each projected heading aligned with its input.
export const PITCH = 0.56;
const SCALE = 1.5;
const HULL_HEIGHT = 12;
const TURRET_HEIGHT = 7;
export const deckHeight = HULL_HEIGHT * SCALE;
export const gunHeight = (HULL_HEIGHT + TURRET_HEIGHT) * SCALE;

export function modelHeading(rotation) {
    return Math.atan2(Math.sin(rotation) * PITCH, Math.cos(rotation));
}

const hull = [[-19,-18],[-12,-26],[12,-26],[19,-18],[19,26],[-19,26]];
const turret = Array.from({ length: 20 }, (_, i) => {
    const angle = i * Math.PI / 10;
    return [14 * Math.cos(angle), 14 * Math.sin(angle)];
});

export class TankArmor extends Phaser.GameObjects.Container {
    constructor(scene, isTurret) {
        super(scene);
        this.isTurret = isTurret;
        this.setScale(SCALE);
        this.walls = scene.make.graphics({ add: false });
        this.roof = scene.make.image({ key: isTurret ? "turret" : "player", add: false });
        this.roof.setOrigin(0.5, isTurret ? 0.69 : 0.5);
        const plane = new Phaser.GameObjects.Container(scene, 0, 0, [this.roof]);
        plane.setScale(1, PITCH);
        this.add([this.walls, plane]);
        scene.add.existing(this);
    }

    draw(rotation, frame) {
        if (rotation === this.lastRotation && frame === this.lastFrame) return;
        this.lastRotation = rotation;
        this.lastFrame = frame;
        const a = modelHeading(rotation);
        const c = Math.cos(a), s = Math.sin(a);
        const project = (x, y, down) => ({
            x: x * c - y * s,
            y: (x * s + y * c) * PITCH + down
        });
        this.roof.setRotation(a).setFrame(frame);
        const g = this.walls.clear();
        const outline = this.isTurret ? turret : hull;
        const h = this.isTurret ? TURRET_HEIGHT : HULL_HEIGHT;
        for (let i = 0; i < outline.length; i++) {
            const [x, y] = outline[i];
            const [ex, ey] = outline[(i + 1) % outline.length];
            const start = project(x, y, 0), end = project(ex, ey, 0);
            if (start.x <= end.x) continue;
            const point = (t, down) => project(x + (ex - x) * t, y + (ey - y) * t, down);
            const strip = (left, right, top, bottom, color) => {
                g.fillStyle(color).fillPoints([point(left, top), point(right, top),
                    point(right, bottom), point(left, bottom)], true);
            };
            const side = ex === x;
            strip(0, 1, -1, h, 0x20262a);
            strip(0, 1, 0, h * 0.62, side ? 0x625f38 : 0x48472e);
            strip(0, 1, 0, 1.3, 0x99905b);
            if (this.isTurret) {
                strip(0, 1, 1, 4.5, start.x < 0 ? 0x726933 : 0x524c27);
            } else if (side) {
                for (let j = 0; j < 6; j++) {
                    const wheel = point((j + 0.5) / 6, 7.6);
                    const w = Math.abs(start.x - end.x) / 6;
                    g.fillStyle(0x151f24).fillEllipse(wheel.x, wheel.y, w, 8);
                    g.fillStyle(0x746e54).fillEllipse(wheel.x, wheel.y, w * 0.69, 5.5);
                    g.fillStyle(0x323c39).fillEllipse(wheel.x, wheel.y, w * 0.32, 2.8);
                }
            } else if (ey === y) {
                for (const left of [0, 0.80]) {
                    strip(left, left + 0.20, 0, h, 0x262c2c);
                    for (let k = Number(frame) % 3; k < h; k += 3) {
                        strip(left, left + 0.20, k, k + 1, 0x837a61);
                    }
                }
                if (y < 0) {
                    strip(0.2, 0.8, 1, 6, 0x878245);
                    strip(0.25, 0.75, 1, 2, 0xc1af66);
                } else {
                    strip(0.22, 0.78, 1, 8, 0x1b211f);
                    for (let k = 2; k <= 6; k += 2) strip(0.26, 0.74, k, k + 1, 0x626044);
                    strip(0.48, 0.52, 1, 8, 0x393b2a);
                }
            }
        }
    }
}
