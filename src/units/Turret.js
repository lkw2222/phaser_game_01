import { TankArmor, deckHeight, gunHeight, modelHeading } from "./TankArmor.js";

export default class Turret extends TankArmor {
    constructor(player) {
        super(player.scene, true, player.vehicle.id);
        this.player = player;
        this.recoil = 0;
        // 스트라이커는 한 포신에서 서로 다른 탄을 쏜다.
        if (!this.stryker) {
            this.secondaryShadow = new Phaser.GameObjects.Ellipse(player.scene, 0, 0, 11, 16, 0x101520, 0.65);
            this.secondary = new Phaser.GameObjects.Sprite(player.scene, 0, 0, this.bradley ? "bradley-launcher" : "secondary");
            this.secondary.setOrigin(0.5, this.bradley ? 0.5 : 0.74);
            this.roof.parentContainer.add([this.secondaryShadow, this.secondary]);
        }
        player.m_followers.add(this);
        this.syncMount();
        this.draw(0, 0);
    }

    draw(rotation, frame) {
        super.draw(rotation, frame);
        // Rotate the mount in the roof plane, then raise the sprite above its shadow.
        const heading = this.roof.rotation;
        if (this.stryker) {
            this.roof.setPosition(-Math.sin(heading) * this.recoil, Math.cos(heading) * this.recoil);
            return;
        }
        const offset = this.bradley ? -14 : -9;
        const x = offset * Math.cos(heading);
        const y = offset * Math.sin(heading);
        this.secondaryShadow.setPosition(x, y).setRotation(heading);
        this.secondary.setPosition(x, y - 3).setRotation(heading);
    }

    syncMount() {
        const hull = this.player.armor;
        this.setPosition(hull.x, hull.y - (gunHeight - deckHeight));
        this.setDepth(hull.depth + 0.0001);
    }

    aimAt(pointer) {
        this.syncMount();
        this.bearing = Math.atan2(pointer.worldY - this.y, pointer.worldX - this.x);
        this.draw(this.bearing + Math.PI / 2, 0);
    }

    muzzle() {
        const heading = modelHeading(this.bearing + Math.PI / 2);
        const barrel = (this.roof.height * this.roof.originY - this.recoil) * this.scaleX;
        return {
            x: this.x + Math.sin(heading) * barrel,
            y: this.y - Math.cos(heading) * barrel * this.roof.parentContainer.scaleY
        };
    }

    secondaryMuzzle() {
        return this.secondary.getWorldTransformMatrix().transformPoint(0, -this.secondary.displayOriginY);
    }
}
