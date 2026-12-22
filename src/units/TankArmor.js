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
const bradleyHull = [[-19,-22],[-15,-26],[15,-26],[19,-22],[19,26],[-19,26]];
const bradleyTurret = [[-12,-6],[-6,-12],[6,-12],[12,-6],[12,11],[9,14],[-9,14],[-12,11]];
const strykerHull = [[-18,-17],[-12,-26],[12,-26],[18,-17],[18,23],[15,26],[-15,26],[-18,23]];
const strykerTurret = [[-10,-6],[-5,-11],[5,-11],[10,-6],[10,12],[7,16],[-7,16],[-10,12]];
const turret = Array.from({ length: 20 }, (_, i) => {
    const angle = i * Math.PI / 10;
    return [14 * Math.cos(angle), 14 * Math.sin(angle)];
});

export class TankArmor extends Phaser.GameObjects.Container {
    constructor(scene, isTurret, model) {
        super(scene);
        this.isTurret = isTurret;
        this.bradley = model === "bradley";
        this.stryker = model === "stryker";
        this.outline = this.bradley ? (isTurret ? bradleyTurret : bradleyHull) : (isTurret ? turret : hull);
        if (this.stryker) this.outline = isTurret ? strykerTurret : strykerHull;
        this.setScale(SCALE);
        this.walls = scene.make.graphics({ add: false });
        const key = this.bradley || this.stryker ? model + (isTurret ? "-turret" : "-hull") : (isTurret ? "turret" : "player");
        this.roof = scene.make.image({ key, add: false });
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
        const outline = this.outline;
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
            if (this.stryker) {
                strip(0, 1, -1, h - (this.isTurret ? 0 : 3), 0x18242a);
                strip(0, 1, 0, h * 0.68, side ? 0x466059 : 0x344841);
                strip(0, 1, 0, 1.4, 0x9bac82);
                if (this.isTurret) {
                    strip(0.1, 0.9, 2, 4, 0x607865);
                } else if (side) {
                    // 4개의 독립된 타이어. 차체 회전에 따라 휠의 옆면이 좁아진다.
                    const w = Math.abs(start.x - end.x) / 4;
                    for (let j = 0; j < 4; j++) {
                        const wheel = point((j + 0.5) / 4, 8);
                        strip(j / 4, (j + 0.96) / 4, 1, 4, j % 2 ? 0x637d68 : 0x405a52);
                        g.fillStyle(0x101820).fillEllipse(wheel.x, wheel.y, w + 1.4, 10);
                        g.fillStyle(0x3a464a).fillEllipse(wheel.x, wheel.y, w * 0.8, 8);
                        g.fillStyle(0x101820).fillEllipse(wheel.x, wheel.y, w * 0.7, 7);
                        g.fillStyle(0x81977e).fillEllipse(wheel.x, wheel.y, w * 0.54, 5);
                        g.fillStyle(0x233535).fillEllipse(wheel.x, wheel.y, w * 0.28, 2.6);
                        const angle = Number(frame) * Math.PI * 2 / 3;
                        g.fillStyle(0xd1ce94).fillRect(wheel.x + w * 0.2 * Math.cos(angle),
                            wheel.y + 1.8 * Math.sin(angle), 1, 1);
                    }
                } else if (ey === y) {
                    for (const left of [0, 0.78]) strip(left, left + 0.22, 6, h, 0x131b22);
                    strip(0.22, 0.78, 2, 7, y < 0 ? 0x758667 : 0x203234);
                    if (y > 0) strip(0.3, 0.7, 4, 5, 0x8c9779);
                }
                continue;
            }
            strip(0, 1, -1, h, 0x20262a);
            strip(0, 1, 0, h * 0.62, this.bradley ? 0x806849 : side ? 0x625f38 : 0x48472e);
            strip(0, 1, 0, 1.3, this.bradley ? 0xd6ad70 : 0x99905b);
            if (this.isTurret) {
                strip(0, 1, 1, 4.5, this.bradley ? 0x95764c : start.x < 0 ? 0x726933 : 0x524c27);
            } else if (side) {
                for (let j = 0; j < 6; j++) {
                    const wheel = point((j + 0.5) / 6, 7.6);
                    const w = Math.abs(start.x - end.x) / 6;
                    g.fillStyle(0x151f24).fillEllipse(wheel.x, wheel.y, w, 8);
                    g.fillStyle(0x746e54).fillEllipse(wheel.x, wheel.y, w * 0.69, 5.5);
                    g.fillStyle(0x323c39).fillEllipse(wheel.x, wheel.y, w * 0.32, 2.8);
                    if (this.bradley) {
                        strip(j / 6, (j + 0.94) / 6, 1, 6, 0xa98a58);
                        strip(j / 6, (j + 0.94) / 6, 5, 6, 0x584c38);
                    }
                }
            } else if (ey === y) {
                for (const left of [0, 0.80]) {
                    strip(left, left + 0.20, 0, h, 0x262c2c);
                    for (let k = Number(frame) % 3; k < h; k += 3) {
                        strip(left, left + 0.20, k, k + 1, 0x837a61);
                    }
                }
                if (this.bradley) {
                    strip(0.2, 0.8, 1, 9, 0x594d39);
                    strip(0.24, 0.76, 2, y < 0 ? 6 : 8, 0x997e55);
                    if (y > 0) strip(0.48, 0.52, 2, 8, 0x393b2a);
                } else if (y < 0) {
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
