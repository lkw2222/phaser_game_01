import { DURATION_MS } from "../waves/WaveData.js";

const BASE_SIGHT = 248;

// 생존 시간(분), 시야 배율, 주변 어둠, 그림자 색, 하늘빛, 가로등, 물안개, 햇살
const phases = [
    { minute: 0,  sight: 1,    dark: 0.91, shade: 0x040c21, sky: 0x75abef, lamp: 1,    mist: 0,    sun: 0 },
    { minute: 3,  sight: 1,    dark: 0.91, shade: 0x040c21, sky: 0x75abef, lamp: 1,    mist: 0,    sun: 0 },
    { minute: 6,  sight: 1.05, dark: 0.85, shade: 0x081735, sky: 0x709cf3, lamp: 1,    mist: 0.12, sun: 0 },
    { minute: 9,  sight: 1.15, dark: 0.76, shade: 0x152546, sky: 0x7da6fc, lamp: 0.94, mist: 0.46, sun: 0 },
    { minute: 11, sight: 1.35, dark: 0.65, shade: 0x202e55, sky: 0x8cbcff, lamp: 0.82, mist: 0.9,  sun: 0 },
    { minute: 12, sight: 1.6,  dark: 0.55, shade: 0x392e5c, sky: 0xd3a1ff, lamp: 0.68, mist: 1,    sun: 0.1 },
    { minute: 13, sight: 2,    dark: 0.44, shade: 0x512540, sky: 0xff796e, lamp: 0.46, mist: 0.88, sun: 0.4 },
    { minute: 14, sight: 3,    dark: 0.23, shade: 0x4c3246, sky: 0xffaa58, lamp: 0.2,  mist: 0.62, sun: 0.75 },
    { minute: 15, sight: 6,    dark: 0,    shade: 0x45314a, sky: 0xffd584, lamp: 0,    mist: 0,    sun: 1 }
];

// 숲은 한밤중부터 골짜기에 안개가 고인다. 전투 시야와 시계는 공통 시간표를 따른다.
const forest = [
    { shade: 0x031121, sky: 0x82c5ec, fog: 0x6097ba, mist: 0.68 },
    { shade: 0x031121, sky: 0x82c5ec, fog: 0x6097ba, mist: 0.74 },
    { shade: 0x051a2e, sky: 0x79c1e5, fog: 0x75abca, mist: 0.9 },
    { shade: 0x102440, sky: 0x93c4ff, fog: 0x9fbfdc, mist: 1 },
    { shade: 0x233251, sky: 0xb4c8fc, fog: 0xbbcbe9, mist: 0.88 },
    { shade: 0x373254, sky: 0xe7adbc, fog: 0xf0d6d7, mist: 0.73 },
    { shade: 0x483241, sky: 0xff986e, fog: 0xffdaad, mist: 0.5 },
    { shade: 0x463643, sky: 0xffbd6c, fog: 0xffe2a3, mist: 0.22 },
    { shade: 0x45314a, sky: 0xffdb8a, fog: 0xffedb5, mist: 0 }
];

function mix(a, b, t) {
    return a + (b - a) * t;
}

function color(a, b, t) {
    const channel = shift => Math.round(mix((a >> shift) & 255, (b >> shift) & 255, t))
        .toString(16).padStart(2, "0");
    return `#${channel(16)}${channel(8)}${channel(0)}`;
}

// 웨이브 시각만으로 계산해 배속, 되감기, 재시작에도 같은 장면을 재현한다.
export function dayNightAt(elapsedMs, terrain = "village") {
    const ms = Math.max(0, Math.min(elapsedMs, DURATION_MS));
    const minute = ms / 60_000;
    let i = 1;
    while (i < phases.length - 1 && minute > phases[i].minute) i++;
    const a = phases[i - 1];
    const b = phases[i];
    const u = (minute - a.minute) / (b.minute - a.minute);
    const t = u * u * (3 - 2 * u);
    const palette = terrain === "forest" ? forest : phases;
    const start = palette[i - 1], end = palette[i];
    const dark = mix(a.dark, b.dark, t);
    const clock = Math.floor(ms * 360 / DURATION_MS);
    const hh = String(Math.floor(clock / 60)).padStart(2, "0");
    const mm = String(clock % 60).padStart(2, "0");
    const phase = minute >= 15 ? "일출" : minute >= 12 ? "여명" : minute >= 9 ? "새벽" : "한밤중";
    return {
        ms, label: `${phase}  ${hh}:${mm}`,
        radius: BASE_SIGHT * mix(a.sight, b.sight, t),
        fullView: a.minute === 14 ? t : 0,
        dark, shade: color(start.shade, end.shade, t), sky: color(start.sky, end.sky, t),
        fog: terrain === "forest" ? color(start.fog, end.fog, t) : null,
        lamp: mix(a.lamp, b.lamp, t),
        mist: mix(start.mist, end.mist, t),
        sun: mix(a.sun, b.sun, t),
        blast: dark / phases[0].dark
    };
}
