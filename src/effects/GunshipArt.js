// 기수는 위쪽, 왼쪽 날개 아래가 사격 방향이다. 동체와 지면 그림자에 같은 실루엣을 쓴다.
const KEY = "gunship-body";
const ENGINES = [22, 44];
const SCALE = 1.9;

function makeTexture(scene) {
    if (scene.textures.exists(KEY)) return;
    const texture = scene.textures.createCanvas(KEY, 144, 134);
    const ctx = texture.getContext();
    ctx.translate(72, 67);
    const rect = (x, y, w, h, color) => {
        ctx.fillStyle = color;
        ctx.fillRect(x, y, w, h);
    };
    const edge = "#0c1823";
    const seam = "#354451";
    const light = "#b6c5c7";
    // 한 픽셀씩 폭을 바꾸며 캔버스 안티앨리어싱 없이 그린다.
    for (const side of [-1, 1]) {
        ctx.save();
        ctx.scale(side, 1);
        for (let x = 7; x < 70; x++) {
            const front = -24 + Math.floor(Math.max(0, x - 27) / 8);
            const h = 21 - Math.floor(Math.max(0, x - 31) / 4);
            rect(x, front, 1, h, edge);
            if (x === 69) continue;
            rect(x, front + 1, 1, h - 3, x % 8 === 0 ? "#5a6971" : "#788791");
            rect(x, front + 1, 1, 2, light);
            rect(x, front + h - 5, 1, 4, seam);
            rect(x, front + h - 4, 1, 2, "#53626a");
            if (x >= 64) rect(x, front + 2, 1, h - 5, x === 64 ? "#e6c377" : seam);
        }
        rect(12, -20, 38, 1, "#4a5e6a");
        rect(54, -16, 5, 1, light);
        rect(56, -18, 1, 5, light);
        for (let x = 4; x <= 28; x++) {
            const y = 38 + Math.floor(x / 3);
            const h = 15 - Math.floor(x / 4);
            rect(x, y, 1, h, edge);
            if (x < 28) {
                rect(x, y + 1, 1, h - 3, x > 24 ? "#41505f" : "#72828e");
                rect(x, y + 1, 1, 1, light);
                rect(x, y + h - 4, 1, 1, seam);
            }
        }
        for (const x of ENGINES) {
            const y = x === 22 ? -32 : -30;
            rect(x - 5, y + 2, 10, 20, edge);
            rect(x - 4, y, 8, 25, edge);
            rect(x - 4, y + 2, 8, 16, "#4b5963");
            rect(x - 3, y + 1, 6, 20, "#81909a");
            rect(x - 2, y + 2, 3, 15, light);
            rect(x - 4, y + 5, 8, 2, seam);
            rect(x - 2, y + 20, 4, 6, "#29333c");
            rect(x - 1, y - 4, 2, 6, "#e7e3c7");
        }
        ctx.restore();
    }
    for (let y = -58; y <= 56; y++) {
        const r = y < -46 ? Math.sqrt(1 - ((y + 46) / 13) ** 2) : 1;
        const w = Math.round(10 * r - Math.max(0, y - 15) * 0.16);
        rect(-w, y, w * 2, 1, edge);
        rect(1 - w, y, 2 * w - 2, 1, "#465661");
        rect(2 - w, y, Math.round(w * 1.35), 1, "#839199");
        rect(3 - w, y, Math.ceil(w * 0.6), 1, "#9fadb0");
    }
    for (const y of [-28, -3, 17, 31]) rect(-8, y, 16, 1, "#5a6974");
    rect(-7, -49, 14, 6, edge);
    rect(-5, -51, 10, 4, "#163142");
    for (const x of [-6, -2, 2, 5]) rect(x, -48, 2, 3, "#96d8e2");
    for (const y of [-36, 3, 11]) {
        rect(5, y, 2, 3, "#223039");
        rect(-7, y, 2, 3, "#223039");
    }
    rect(-4, -23, 8, 14, "#6e7d84");
    rect(-3, -22, 6, 12, "#a8b6b5");
    rect(-2, 33, 5, 29, edge);
    rect(-1, 34, 3, 26, light);
    rect(-1, 53, 3, 5, "#d7724d");
    for (const [y, length] of [[-31, 6], [5, 9], [14, 14]]) {
        rect(-9 - length, y, length + 3, 4, edge);
        rect(-9 - length, y, length + 3, 1, "#c2c7be");
        rect(-10, y - 1, 4, 6, seam);
    }
    texture.refresh();
    const shadow = scene.textures.createCanvas(KEY + "-shadow", 144, 134);
    const s = shadow.getContext();
    s.drawImage(texture.getSourceImage(), 0, 0);
    s.globalCompositeOperation = "source-in";
    s.fillStyle = "#030c18";
    s.fillRect(0, 0, 144, 134);
    shadow.refresh();
}

export class GunshipArt {
    constructor(scene) {
        makeTexture(scene);
        this.shadow = scene.add.image(0, 0, KEY + "-shadow").setDepth(17).setScale(1.65);
        this.body = scene.add.image(0, 0, KEY).setDepth(72).setScale(SCALE);
        this.props = scene.add.graphics().setDepth(73).setScale(SCALE);
    }

    draw({ x, y, angle }, time, opacity) {
        this.shadow.setPosition(x + 56, y + 96).setRotation(angle).setAlpha(0.45 * opacity);
        this.body.setPosition(x, y).setRotation(angle).setAlpha(opacity);
        const g = this.props.clear().setPosition(x, y).setRotation(angle).setAlpha(opacity);
        for (const side of [-1, 1]) {
            for (const dx of ENGINES) {
                const cx = side * dx, cy = dx === 22 ? -34 : -32;
                g.fillStyle(0xc7e4ff, 0.23).fillEllipse(cx, cy, 21, 6);
                const span = 10 * Math.sin(time * 0.042 + dx);
                g.lineStyle(1.6, 0xf5ffe4, 0.68).lineBetween(cx - span, cy - 1, cx + span, cy + 1);
                g.fillStyle(0xf1d694).fillRect(cx - 1, cy - 1, 2, 3);
            }
            const color = side < 0 ? 0xff4333 : 0x39ffc5;
            g.fillStyle(color, 0.25).fillCircle(68 * side, -16, 4);
            g.fillStyle(color).fillCircle(68 * side, -16, 1.7);
        }
        if (time % 850 < 120) {
            g.fillStyle(0xff5136, 0.4).fillCircle(0, 18, 5);
            g.fillStyle(0xffede4).fillCircle(0, 18, 2);
        }
    }

    muzzle({ x, y, angle }, i) {
        const dx = [-15, -18, -23][i] * SCALE, dy = [-30, 6, 15][i] * SCALE;
        return {
            x: x + dx * Math.cos(angle) - dy * Math.sin(angle),
            y: y + dx * Math.sin(angle) + dy * Math.cos(angle)
        };
    }

    destroy() {
        this.body.destroy();
        this.props.destroy();
        this.shadow.destroy();
    }
}
