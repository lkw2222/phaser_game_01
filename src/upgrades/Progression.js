// 초반에는 기존 성장 속도를 유지하고, 8레벨부터 필요 경험치 증가량을 고정한다.
export function requiredExp(level) {
    if (level <= 8) return Math.floor(10 * 1.5 ** (level - 1));
    return 170 + (level - 8) * 60;
}
