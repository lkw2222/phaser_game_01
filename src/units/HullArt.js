// 기존 궤도 애니메이션을 따라 40×54 크기의 차체 프레임을 한 번만 만든다.
export function createHullFrames(textures) {
    if (textures.exists("player")) return;
    const tracks = textures.get("hull-base");
    const names = tracks.getFrameNames();
    const sheet = textures.createCanvas("player", names.length * 40, 54);
    const ctx = sheet.getContext();
    ctx.imageSmoothingEnabled = false;
    names.forEach((name, i) => {
        const frame = tracks.get(name);
        ctx.save();
        ctx.translate(i * 40, 0);
        // 앞쪽 모서리만 깎고 뒤쪽은 직선으로 끝낸다.
        ctx.beginPath();
        ctx.moveTo(0, 9);
        ctx.lineTo(8, 1);
        ctx.lineTo(32, 1);
        ctx.lineTo(40, 9);
        ctx.lineTo(40, 54);
        ctx.lineTo(0, 54);
        ctx.closePath();
        ctx.clip();
        ctx.drawImage(frame.source.image, frame.cutX, frame.cutY, 40, 54, 0, 0, 40, 54);
        paintDeck(ctx);
        ctx.restore();
        sheet.add(i, 0, i * 40, 0, 40, 54);
    });
    sheet.refresh();
}

function paintDeck(ctx) {
    const rect = (x, y, w, h, color) => {
        ctx.fillStyle = color;
        ctx.fillRect(x, y, w, h);
    };
    const ink = "#22241e";
    // 밝은 전면 판과 양쪽으로 이어지는 도색.
    rect(8, 1, 24, 10, ink);
    rect(9, 2, 22, 8, "#95944c");
    rect(9, 2, 22, 1, "#d1bd70");
    rect(9, 8, 22, 3, "#686835");
    for (let i = 0; i < 5; i++) {
        for (const x of [18 - 2 * i, 20 + 2 * i]) {
            rect(x, 4 + i, 2, 4, "#4d4a24");
            rect(x, 3 + i, 2, 3, "#fff0ad");
        }
    }
    for (const x of [5, 29]) {
        rect(x, 4, 6, 6, ink);
        rect(x, 4, 6, 1, "#bcab64");
        rect(x + 1, 5, 4, 3, "#ffe7a2");
        rect(x + 1, 10, 4, 1, "#ada261");
    }

    // 후면 격자, 가죽 끈으로 묶은 짐과 상자.
    rect(5, 41, 30, 12, ink);
    rect(7, 42, 26, 10, "#464732");
    rect(14, 42, 12, 9, "#191f1e");
    for (let y = 43; y < 51; y += 2) rect(15, y, 10, 1, "#64664b");
    rect(19, 42, 2, 9, "#343a2c");
    rect(5, 39, 9, 9, ink);
    rect(6, 40, 7, 7, "#9e693b");
    rect(6, 40, 7, 2, "#cc9956");
    for (const x of [7, 11]) rect(x, 40, 1, 7, "#463c29");
    rect(26, 40, 10, 8, ink);
    rect(27, 41, 8, 6, "#71673d");
    rect(27, 41, 8, 1, "#bca768");
    rect(27, 44, 8, 1, "#403922");
    rect(30, 41, 2, 6, "#958957");
    for (const x of [4, 30]) {
        rect(x, 48, 6, 5, "#15191a");
        rect(x + 1, 49, 4, 3, "#c43a23");
    }
}
