// 전조등의 밝기 분포를 시야 판정과 조명 마스크가 함께 쓴다.
const LENGTH = 310;
const HALF_WIDTH = 110;
export function beamStrength(forward, across) {
    if (forward <= 0 || forward >= LENGTH) return 0;
    const offset = Math.abs(across) / (5 + forward * 0.33);
    if (offset >= 1) return 0;
    const edge = 1 - offset * offset;
    const fade = Math.min(1, (LENGTH - forward) / 132);
    return edge * edge * fade * fade * (3 - 2 * fade);
}

// 원점은 실제 차체에 붙인 두 전조등의 화면 투영 위치다.
export function headlightVisibility(dx, dy, lights) {
    if (Math.abs(dx) > 390 || Math.abs(dy) > 390) return 0;
    let dark = 1;
    for (const origin of lights.front) {
        const x = dx - origin.x, y = dy - origin.y;
        dark *= 1 - beamStrength(x * lights.fx + y * lights.fy, y * lights.fx - x * lights.fy);
    }
    return 1 - dark;
}

export function createBeamStamp() {
    const stamp = document.createElement("canvas");
    stamp.width = LENGTH / 2;
    stamp.height = HALF_WIDTH;
    const ctx = stamp.getContext("2d");
    const pixels = ctx.createImageData(stamp.width, stamp.height);
    for (let j = 0; j < stamp.height; j++) {
        for (let i = 0; i < stamp.width; i++) {
            const index = (j * stamp.width + i) * 4;
            pixels.data[index] = 255;
            pixels.data[index + 1] = 225;
            pixels.data[index + 2] = 143;
            pixels.data[index + 3] = 255 * beamStrength(i * 2 + 1, j * 2 + 1 - HALF_WIDTH);
        }
    }
    ctx.putImageData(pixels, 0, 0);
    return (context, x, y, lights, alpha) => {
        context.save();
        context.globalAlpha = alpha;
        for (const origin of lights.front) {
            context.save();
            context.transform(lights.fx, lights.fy, -lights.fy, lights.fx, x + origin.x, y + origin.y);
            context.drawImage(stamp, 0, -HALF_WIDTH, LENGTH, HALF_WIDTH * 2);
            context.restore();
        }
        context.restore();
    };
}

function lens(scene, armor, name, color, glow, size) {
    const key = "drive-" + name;
    if (!scene.textures.exists(key)) {
        const texture = scene.textures.createCanvas(key, 32, 32);
        const ctx = texture.getContext();
        const halo = ctx.createRadialGradient(16, 16, 0, 16, 16, 16);
        halo.addColorStop(0, glow);
        halo.addColorStop(0.3, glow + "96");
        halo.addColorStop(1, glow + "00");
        ctx.fillStyle = halo;
        ctx.fillRect(0, 0, 32, 32);
        ctx.fillStyle = color;
        ctx.fillRect(16 - size, 14, size * 2, 4);
        texture.refresh();
    }
    const image = scene.make.image({ key, add: false });
    armor.add(image);
    return image;
}

// 발광부는 차체와 같은 깊이에서 회전하며, 포탑 회전과 독립적이다.
export class DriveLights {
    constructor(armor, pitch, deckHeight) {
        this.armor = armor;
        this.pitch = pitch;
        this.deckHeight = deckHeight;
        this.front = [-1, 1].map(side => ({
            side,
            head: lens(armor.scene, armor, "head", "#fffdeb", "#ffc450", 3),
            tail: lens(armor.scene, armor, "tail", "#ff412c", "#ff1a09", 3),
            reverse: lens(armor.scene, armor, "reverse", "#efffff", "#b8ddff", 2)
        }));
    }

    update(rotation, strength, braking, reversing) {
        const { armor, pitch } = this;
        if (this.rotation !== rotation) {
            this.rotation = rotation;
            this.fx = Math.sin(rotation);
            this.fy = -Math.cos(rotation);
            const c = Math.cos(armor.roof.rotation), s = Math.sin(armor.roof.rotation);
            const place = (lamp, x, y) => lamp.setPosition(x * c - y * s, (x * s + y * c) * pitch);
            for (const pair of this.front) {
                place(pair.head, pair.side * 12, -21);
                place(pair.tail, pair.side * 13, 23);
                place(pair.reverse, pair.side * 8, 23);
                pair.x = pair.head.x * armor.scaleX;
                pair.y = pair.head.y * armor.scaleY - this.deckHeight;
            }
        }
        for (const { head, tail, reverse } of this.front) {
            head.setScale(0.55 + strength * 0.28).setAlpha(0.82 + strength * 0.18);
            tail.setScale(braking ? 0.94 : 0.5).setAlpha(braking ? 1 : 0.66);
            reverse.setVisible(reversing).setScale(0.54).setAlpha(0.94);
        }
    }
}
