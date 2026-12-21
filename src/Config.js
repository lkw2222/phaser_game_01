//  Find out more information about the Game Config at:
//  https://newdocs.phaser.io/docs/3.70.0/Phaser.Types.Core.GameConfig
import {AUTO, Scale} from "phaser";
import {PreloadScene} from "./scenes/PreloadScene";
import {StageSelectScene} from "./scenes/StageSelectScene";
import {VehicleSelectScene} from "./scenes/VehicleSelectScene";
import {PlayingScene} from "./scenes/PlayingScene";

const config = {
    type: AUTO,
    width: 1024,
    height: 768,
    parent: 'game-container',
    backgroundColor: '#ffffff',
    pixelArt: true,
    scale: {
        mode: Scale.FIT,
        autoCenter: Scale.CENTER_BOTH
    },
    scene: [PreloadScene, StageSelectScene, VehicleSelectScene, PlayingScene],
    physics: {
        default: "arcade",
        arcade: {
            debug: false,
        },
    },
};

export default config;
