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

function mix(a, b, t) {
    return a + (b - a) * t;
}

function color(a, b, t) {
    const channel = shift => Math.round(mix((a >> shift) & 255, (b >> shift) & 255, t))
        .toString(16).padStart(2, "0");
    return `#${channel(16)}${channel(8)}${channel(0)}`;
}

// 웨이브 시각만으로 계산해 배속, 되감기, 재시작에도 같은 장면을 재현한다.
export function dayNightAt(elapsedMs) {
    const ms = Math.max(0, Math.min(elapsedMs, DURATION_MS));
    const minute = ms / 60_000;
    let i = 1;
    while (i < phases.length - 1 && minute > phases[i].minute) i++;
    const a = phases[i - 1];
    const b = phases[i];
    const u = (minute - a.minute) / (b.minute - a.minute);
    const t = u * u * (3 - 2 * u);
    const dark = mix(a.dark, b.dark, t);
    const clock = Math.floor(ms * 360 / DURATION_MS);
    const hh = String(Math.floor(clock / 60)).padStart(2, "0");
    const mm = String(clock % 60).padStart(2, "0");
    const phase = minute >= 15 ? "일출" : minute >= 12 ? "여명" : minute >= 9 ? "새벽" : "한밤중";
    return {
        ms, label: `${phase}  ${hh}:${mm}`,
        radius: BASE_SIGHT * mix(a.sight, b.sight, t),
        fullView: a.minute === 14 ? t : 0,
        dark, shade: color(a.shade, b.shade, t), sky: color(a.sky, b.sky, t),
        lamp: mix(a.lamp, b.lamp, t),
        mist: mix(a.mist, b.mist, t),
        sun: mix(a.sun, b.sun, t),
        blast: dark / phases[0].dark
    };
}
