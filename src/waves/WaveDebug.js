import { WAVES, DURATION_MS } from "./WaveData.js";

// 개발 서버에서 ?waves로 실행할 때만 사용한다. 물리, 공격, 애니메이션은 원래 속도를 유지한다.
export function enableWaveDebug(scene) {
    const { waves } = scene;
    const { width, height } = scene.cameras.main;
    const label = scene.add.text(width / 2, height - 12, "", {
        fontFamily: "sans-serif", fontSize: "14px", align: "center",
        backgroundColor: "#101b2e", color: "#ffda8c", padding: { x: 10, y: 6 },
        lineSpacing: 4
    }).setOrigin(0.5, 1).setScrollFactor(0).setDepth(100);

    // Phaser 키보드 큐가 같은 프레임의 이벤트를 다시 전달해도 입력은 한 번만 처리한다.
    const handled = new WeakSet();
    scene.input.keyboard.on("keydown", event => {
        if (handled.has(event)) return;
        handled.add(event);
        if (event.repeat || scene.m_isPaused || scene.m_isGameOver) return;
        const step = event.shiftKey ? 1000 : 10_000;
        switch (event.code) {
            case "KeyT": waves.speed = waves.speed === 8 ? 1 : waves.speed * 2; break;
            case "ArrowLeft": waves.seek(waves.elapsedMs - step); break;
            case "ArrowRight": waves.seek(waves.elapsedMs + step); break;
            case "ArrowUp": waves.seek(WAVES[waves.index + 1]?.startMs ?? DURATION_MS); break;
            case "ArrowDown": waves.seek(WAVES[Math.max(0, waves.index - 1)].startMs); break;
            default: return;
        }
        event.preventDefault();
    });

    const refresh = () => {
        const wave = waves.current;
        const status = wave ? `${wave.intervalMs}ms   일반 적 ${scene.regularEnemyCount} / ${wave.limit}` : "일반 적 생성 종료";
        label.setText(`테스트   시간 ×${waves.speed}   ${status}\nT 배속   ↑↓ 웨이브   ←→ 10초   Shift + ←→ 1초`);
    };
    scene.events.on("postupdate", refresh);
    scene.events.once("shutdown", () => scene.events.off("postupdate", refresh));
}
