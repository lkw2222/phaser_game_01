const PAD = 8;
const FLASH_MS = 280;

// 거리는 지붕이나 이미지 중심이 아닌 실제 충돌 영역의 가장 가까운 점을 기준으로 한다.
export function proximity(distance) {
    const t = Math.max(0, Math.min(1, (200 - distance) / 100));
    return t * t * (3 - 2 * t);
}

function silhouette(image) {
    const mask = document.createElement("canvas");
    mask.width = image.displayWidth;
    mask.height = image.displayHeight;
    const ctx = mask.getContext("2d");
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(image.texture.getSourceImage(), 0, 0, mask.width, mask.height);
    // 반투명 잔픽셀이 외곽선을 따라 점처럼 번지지 않도록 한다.
    const pixels = ctx.getImageData(0, 0, mask.width, mask.height);
    for (let i = 3; i < pixels.data.length; i += 4) {
        pixels.data[i] = pixels.data[i] >= 128 ? 255 : 0;
    }
    ctx.putImageData(pixels, 0, 0);
    return mask;
}

function drawFooting(ctx, x, y, width, pole) {
    const shade = ctx.createLinearGradient(0, y - 10, 0, y + 6);
    shade.addColorStop(0, "#23191400");
    shade.addColorStop(0.6, "#231914bd");
    shade.addColorStop(1, "#23191400");
    ctx.fillStyle = shade;
    ctx.fillRect(x - width / 2 - 3, y - 10, width + 6, 16);
    ctx.fillStyle = "#16142188";
    ctx.fillRect(x - width / 2, y - 6, width, 7);
    if (!pole) return;
    // 기둥의 기존 황흑 안전띠 아래에 턱과 반사판을 넣는다.
    ctx.fillStyle = "#26252a";
    ctx.fillRect(x - 10, y - 8, 20, 11);
    ctx.fillStyle = "#74716a";
    ctx.fillRect(x - 9, y - 6, 18, 7);
    ctx.fillStyle = "#c4bc9f";
    ctx.fillRect(x - 9, y - 7, 18, 3);
    ctx.fillStyle = "#f7c348";
    ctx.fillRect(x - 9, y - 3, 3, 3);
    ctx.fillRect(x + 6, y - 3, 3, 3);
}

// 한 종류당 세 장만 만든 뒤 모든 배치와 재시작에서 공유한다. Canvas와 WebGL에 같은 색을 쓴다.
function bake(scene, image, rect, pole, keys, baseOnly) {
    if (scene.textures.exists(keys.base)) return;
    const mask = silhouette(image);
    const x = PAD + image.displayOriginX * image.scaleX;
    const y = PAD + mask.height;
    for (const [mode, key] of Object.entries(keys)) {
        const texture = scene.textures.createCanvas(key, mask.width + 2 * PAD, mask.height + 2 * PAD);
        const ctx = texture.getContext();
        for (const dx of [-2, 0, 2]) {
            for (const dy of [-2, 0, 2]) {
                ctx.drawImage(mask, PAD + dx, PAD + dy);
            }
        }
        ctx.globalCompositeOperation = "destination-out";
        ctx.drawImage(mask, PAD, PAD);
        ctx.globalCompositeOperation = "source-in";
        const edge = ctx.createLinearGradient(0, PAD, 0, y);
        if (mode === "base") {
            edge.addColorStop(0, "#382219bf");
            edge.addColorStop(1, "#1e1614ed");
        } else {
            const hit = mode === "hit";
            edge.addColorStop(0, hit ? "#ff8529d0" : "#ffe698a3");
            edge.addColorStop(0.58, hit ? "#ff792ee0" : "#ffcf6cb8");
            edge.addColorStop(1, hit ? "#ff641c" : "#ffe483");
        }
        ctx.fillStyle = edge;
        ctx.fillRect(0, 0, texture.width, texture.height);
        ctx.globalCompositeOperation = "source-over";
        // 나무와 철탑은 밑동과 기초 주변만 강조한다.
        if (baseOnly) {
            const fade = ctx.createLinearGradient(0, y - rect.height - 54, 0, y - rect.height - 14);
            fade.addColorStop(0, "#0000");
            fade.addColorStop(1, "#000");
            ctx.globalCompositeOperation = "destination-in";
            ctx.fillStyle = fade;
            ctx.fillRect(0, 0, texture.width, texture.height);
            ctx.globalCompositeOperation = "source-over";
        }
        if (mode === "base") {
            drawFooting(ctx, x, y, rect.width, pole);
        } else {
            // 실루엣보다 진한 바닥선과 양쪽 모서리로 통행 경계를 표시한다.
            const half = rect.width / 2;
            ctx.fillStyle = mode === "hit" ? "#ff772b" : "#ffdc74";
            ctx.fillRect(x - half, y - 1, rect.width, 2);
            for (const side of [-1, 1]) {
                const end = x + side * half;
                ctx.fillRect(end - 1, y - 6, 2, 7);
                ctx.fillRect(Math.min(end, end - side * 5), y + 1, 5, 1);
                // 건물이 반투명해질 때만 벽 뒤쪽의 충돌 경계도 드러난다.
                if (!pole) {
                    ctx.fillRect(Math.min(end, end - side * 14), y - rect.height, 14, 3);
                    ctx.fillRect(end - 1, y - rect.height, 3, 12);
                }
            }
        }
        texture.refresh();
    }
}

export default class ObstacleHighlight {
    constructor(scene, image, rect, pole, baseOnly = false) {
        this.image = image;
        this.baseOnly = baseOnly;
        this.rect = rect;
        this.nearest = { x: 0, y: 0 };
        this.flashMs = 0;
        this.touching = false;
        const key = "edge-" + image.texture.key;
        this.keys = { base: key, near: key + "-near", hit: key + "-hit" };
        bake(scene, image, rect, pole, this.keys, baseOnly);
        const left = image.x - image.displayOriginX * image.scaleX - PAD;
        const top = image.y - image.displayHeight - PAD;
        const layer = name => scene.add.image(left, top, name).setOrigin(0).setDepth(image.depth - 0.00001);
        this.base = layer(this.keys.base);
        this.rim = layer(this.keys.near).setVisible(false);
    }

    contact() {
        if (this.touching) return;
        this.touching = true;
        this.flashMs = FLASH_MS;
        this.rim.setTexture(this.keys.hit);
    }

    update(scene, delta) {
        const { image, rect, nearest, rim } = this;
        const player = scene.m_player;
        if (this.touching) {
            const body = player.body;
            if (body.right < rect.x - 2 || body.x > rect.right + 2 ||
                body.bottom < rect.y - 2 || body.y > rect.bottom + 2) this.touching = false;
        }
        if (this.flashMs > 0) {
            this.flashMs = Math.max(0, this.flashMs - delta);
            if (!this.flashMs) rim.setTexture(this.keys.near);
        }

        const view = scene.cameras.main.worldView;
        if (this.base.x > view.right + 32 || this.base.x + this.base.width < view.left - 32 ||
            this.base.y > view.bottom + 32 || this.base.y + this.base.height < view.top - 32) return;

        const behind = player.x > this.base.x + PAD - 34 && player.x < this.base.x + PAD + image.displayWidth + 34
            && player.y < image.y && player.y > image.y - image.displayHeight - 28;
        // 나무와 철탑은 숲에서 전차와 적을 함께 고려해 투명도를 보간한다.
        if (!this.baseOnly) image.setAlpha(behind ? 0.4 : 1);
        nearest.x = Math.max(rect.x, Math.min(rect.right, player.x));
        nearest.y = Math.max(rect.y, Math.min(rect.bottom, player.y));
        const visibility = scene.nightLighting.visibilityAt(nearest);
        this.base.setAlpha(image.alpha * visibility);
        const amount = proximity(Math.hypot(player.x - nearest.x, player.y - nearest.y));
        rim.setVisible(visibility > 0 && amount > 0);
        if (!rim.visible) return;
        const pulse = this.flashMs ? 0.72 + 0.28 * Math.cos(this.flashMs / FLASH_MS * Math.PI * 3) : 0.92;
        rim.setAlpha(visibility * amount * pulse * (behind ? 0.65 : 1));
    }
}
