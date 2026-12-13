export const SLOT_KEYS = "1234567890";

export function slotIndex(event) {
    if (event.repeat || event.ctrlKey || event.altKey || event.metaKey) return -1;
    // 물리 키 기준으로 상단 숫자열만 허용한다. 오른쪽 숫자 패드는 제외한다.
    if (!/^Digit[0-9]$/.test(event.code)) return -1;
    return SLOT_KEYS.indexOf(event.code[5]);
}

export default class ItemSlots {
    constructor() {
        this.items = Array(SLOT_KEYS.length).fill(null);
    }

    get firstEmpty() {
        return this.items.indexOf(null);
    }

    store(item) {
        const index = this.firstEmpty;
        if (index !== -1) this.items[index] = item;
        return index;
    }

    use(index, player, point) {
        const item = this.items[index];
        if (!item || player.m_isDead || !item.apply(player, point)) return false;
        // 사용 후에도 다른 아이템의 단축키는 그대로 유지한다.
        this.items[index] = null;
        return true;
    }
}
