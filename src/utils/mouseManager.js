
export function bindMouseInput(scene, player) {
    const input = scene.input;
    const cancel = () => player.releaseMouseButtons();
    const blur = () => {
        cancel();
        scene.artillery?.cancel();
    };
    const sync = pointer => player.releaseMouseButtons(pointer.buttons);

    input.on("pointerdown", pointer => {
        if (scene.m_isGameOver || scene.m_isPaused) return;
        if (scene.artillery?.aiming) {
            scene.artillery.select(pointer);
            return;
        }
        sync(pointer);
        player.mouseButtonDown(pointer, scene);
    });
    input.on("pointerup", sync);
    // 버튼을 놓는 이벤트가 누락돼도 다음 이동에서 실제 버튼 상태와 맞춘다.
    input.on("pointermove", sync);
    input.on("pointerupoutside", cancel);
    input.on("gameout", cancel);

    // 게임 전역 이벤트는 씬을 재시작해도 유지되므로 직접 해제한다.
    scene.game.events.on("blur", blur);
    scene.game.events.on("hidden", blur);
    scene.events.once("shutdown", () => {
        scene.game.events.off("blur", blur);
        scene.game.events.off("hidden", blur);
    });
}

/**
 * 마우스 왼쪽 버튼이 눌린 후
 * @param scene 씬
 * @param delayMs 딜레이
 */
export function mouseLeftButtonClicked(scene, sprite, delayMs) {
    sprite.m_leftClick = false;
    scene.time.addEvent({
        delay: delayMs,
        callback: () => {
            sprite.m_leftClick = true;
        },
        loop: false,
    });
}

/**
 * 마우스 오른쪽 버튼이 눌린 후
 * @param scene 씬
 * @param delayMs 딜레이
 */
export function mouseRightButtonClicked(scene, sprite, delayMs) {
    sprite.m_rightClick = false;
    scene.time.addEvent({
        delay: delayMs,
        callback: () => {
            sprite.m_rightClick = true;
        },
        loop: false,
    });
}
