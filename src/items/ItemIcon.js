// 작은 픽셀 상자와 후광을 종류별로 한 번만 그려 공유한다.
function supplyIcon(scene, { key: type, color }) {
    const key = "supply-" + type;
    if (scene.textures.exists(key)) return key;
    const texture = scene.textures.createCanvas(key, 64, 64);
    const ctx = texture.getContext();
    const medical = type === "hp";
    const glow = ctx.createRadialGradient(32, 32, 4, 32, 32, 32);
    glow.addColorStop(0, color + "eb");
    glow.addColorStop(0.48, color + "65");
    glow.addColorStop(1, color + "00");
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, 64, 64);

    ctx.scale(2, 2);
    const rect = (x, y, w, h, fill) => {
        ctx.fillStyle = fill;
        ctx.fillRect(x, y, w, h);
    };
    const edge = "#101c25";
    rect(12, 8, 8, 4, edge);
    rect(13, 9, 6, 2, color);
    rect(14, 10, 4, 1, edge);
    rect(8, 11, 16, 12, edge);
    rect(9, 12, 14, 10, medical ? "#164842" : "#624124");
    rect(9, 12, 14, 2, color);
    rect(9, 12, 14, 1, medical ? "#cefff0" : "#fff0b9");
    rect(9, 14, 14, 1, edge);
    rect(9, 21, 14, 1, medical ? "#289173" : "#ba7b2e");
    for (const x of [10, 21]) {
        rect(x, 13, 1, 8, edge);
        rect(x, 15, 1, 2, color);
    }
    if (medical) {
        rect(15, 14, 2, 7, "#f1fff4");
        rect(13, 16, 6, 2, "#f1fff4");
    } else {
        for (const x of [12, 15, 18]) {
            rect(x, 16, 2, 4, color);
            rect(x, 15, 1, 1, "#fff6ce");
            rect(x, 19, 2, 1, "#fff6ce");
        }
    }
    texture.refresh();
    return key;
}

// 색이 비슷한 연막도 작은 슬롯에서 문양으로 구분한다.
const symbols = {
    veil:    ["0000000","0111110","0000000","1111111","0000000","0111110","0000000"],
    fire:    ["0001000","0001100","0101110","0111010","1110111","1100011","0110110"]
};

export function itemIcon(scene, item) {
    if (!item.smoke && !item.targeted) return supplyIcon(scene, item);
    if (scene.textures.exists(item.key)) return item.key;
    const texture = scene.textures.createCanvas(item.key, 64, 64);
    const ctx = texture.getContext();
    ctx.scale(2, 2);
    const color = item.color;
    const glow = ctx.createRadialGradient(16, 16, 3, 16, 16, 16);
    glow.addColorStop(0, color + "ad");
    glow.addColorStop(1, color + "00");
    const rect = (x, y, w, h, fill) => {
        ctx.fillStyle = fill;
        ctx.fillRect(x, y, w, h);
    };
    rect(0, 0, 32, 32, glow);
    const ink = "#09141d";
    if (item.key === "decoy") {
        rect(9, 16, 14, 10, ink);
        rect(10, 17, 12, 2, "#ced6ce");
        rect(11, 21, 4, 3, color);
        rect(17, 21, 4, 1, "#97aca8");
        rect(17, 23, 4, 1, "#97aca8");
        rect(15, 10, 2, 7, ink);
        rect(14, 9, 4, 4, "#fff1d9");
        for (const side of [-1, 1]) {
            for (const radius of [6, 10]) {
                for (let i = -radius + 3; i <= radius - 3; i++) {
                    const dx = Math.round(Math.sqrt(radius * radius - i * i));
                    rect(15 + dx * side, 11 + i, 2, 1, color);
                }
            }
        }
        texture.refresh();
        return item.key;
    }
    if (item.key === "napalm") {
        rect(4, 21, 24, 4, ink);
        rect(5, 22, 22, 2, color);
        for (const [x, height] of [[9, 10], [16, 16], [23, 9]]) {
            for (let i = 0; i < height; i++) {
                const r = Math.floor(4 * Math.sin((1 - i / height) * 2.6));
                const dx = Math.round(1.5 * Math.sin(i * 0.6));
                rect(x - r + dx, 20 - i, 1 + 2 * r, 1, i < height * 0.6 ? "#ff9227" : "#ff4726");
                if (i < height * 0.55) rect(x - 1 + dx, 20 - i, 3, 1, "#fff3a3");
            }
        }
        texture.refresh();
        return item.key;
    }
    if (item.key === "gunship") {
        rect(13, 5, 6, 22, ink);
        rect(4, 11, 24, 7, ink);
        rect(9, 22, 14, 5, ink);
        rect(5, 12, 22, 4, "#cd8830");
        rect(5, 12, 22, 2, color);
        for (const x of [7, 11, 19, 23]) rect(x, 10, 2, 6, "#fff2bd");
        rect(10, 23, 12, 3, color);
        rect(14, 6, 4, 20, color);
        rect(15, 5, 2, 18, "#fff9dc");
        rect(15, 8, 2, 2, ink);
        texture.refresh();
        return item.key;
    }
    if (item.key === "artillery") {
        rect(7, 7, 18, 18, ink);
        for (const p of [8, 20]) {
            for (const q of [8, 20]) {
                rect(p, q === 8 ? 8 : 23, 4, 1, color);
                rect(p === 8 ? 8 : 23, q, 1, 4, color);
            }
        }
        for (let i = 0; i < 5; i++) {
            rect(12 + i, 16 - i, 2, 2, "#ff7e38");
            rect(15 + i, 19 - i, 2, 2, "#fff4ba");
            rect(18 + i, 20 - i, 1, 1, color);
        }
        texture.refresh();
        return item.key;
    }
    rect(11, 4, 7, 2, color + "97");
    rect(16, 3, 6, 2, color + "65");
    rect(14, 6, 3, 2, color);
    rect(11, 8, 9, 3, ink);
    rect(12, 9, 7, 1, "#ced6ce");
    rect(9, 10, 13, 15, ink);
    rect(10, 11, 11, 13, color);
    rect(10, 11, 2, 13, "#ffffff60");
    rect(19, 11, 2, 13, "#0a14275c");
    rect(10, 13, 11, 9, ink);
    symbols[item.smoke].forEach((row, y) => {
        for (let x = 0; x < row.length; x++) {
            if (row[x] === "1") rect(12 + x, 14 + y, 1, 1, color);
        }
    });
    texture.refresh();
    return item.key;
}
