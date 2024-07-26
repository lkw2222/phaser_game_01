
/**
 * 마우스 왼쪽 버튼이 눌린 후
 * @param scene 씬
 * @param delayMs 딜레이
 */
export function mouseLeftButtonClicked(scene, delayMs) {
    scene.m_leftClick = false;
    scene.time.addEvent({
        delay: delayMs,
        callback: () => {
            scene.m_leftClick = true;
        },
        loop: false,
    });
}

/**
 * 마우스 오른쪽 버튼이 눌린 후
 * @param scene 씬
 * @param delayMs 딜레이
 */
export function mouseRightButtonClicked(scene, delayMs) {
    scene.m_rightClick = false;
    scene.time.addEvent({
        delay: delayMs,
        callback: () => {
            scene.m_rightClick = true;
        },
        loop: false,
    });
}