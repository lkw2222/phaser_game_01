export function forestMix(light, gust, distance, inBattle) {
    const volume = inBattle ? 0.42 : 1;
    const dawn = Math.min(1, Math.sqrt(light.sun) * 1.6);
    return {
        wind: volume * (0.09 + gust * 0.12),
        crickets: volume * 0.41 * light.lamp * (1 - dawn),
        birds: volume * 0.28 * dawn,
        hum: volume * 0.19 * Math.max(0, 1 - distance / 475) ** 2
    };
}

export default class ForestAmbience {
    constructor(scene, towers) {
        this.scene = scene;
        this.towers = towers;
        this.nextCall = 0;
        this.loops = ["wind", "crickets", "hum"];
        this.sounds = {};
        for (const name of [...this.loops, "birds", "alert"]) {
            const loop = this.loops.includes(name);
            const sound = scene.sound.add("forest-" + name, { loop, volume: 0 });
            this.sounds[name] = sound;
            if (loop) sound.play();
        }
        scene.events.once("shutdown", () => {
            for (const sound of Object.values(this.sounds)) sound.destroy();
        });
    }

    update(delta, wind) {
        const { scene, sounds } = this;
        if (scene.m_isGameOver) {
            if (!this.stopped) {
                for (const sound of Object.values(sounds)) sound.stop();
                this.stopped = true;
            }
            return;
        }
        if (this.paused !== scene.m_isPaused) {
            this.paused = scene.m_isPaused;
            for (const sound of Object.values(sounds)) {
                if (this.paused && sound.isPlaying) sound.pause();
                if (!this.paused && sound.isPaused) sound.resume();
            }
        }
        if (this.paused) return;

        const player = scene.m_player;
        let nearest = Infinity, pan = 0;
        for (const tower of this.towers) {
            const dx = tower.x - player.x;
            const distance = Math.hypot(dx, tower.y - player.y);
            if (distance < nearest) {
                nearest = distance;
                pan = Math.max(-0.8, Math.min(0.8, dx / 350));
            }
        }
        const mix = forestMix(scene.dayNight, wind.gust, nearest, scene.bosses.size > 0);
        const blend = 1 - Math.exp(-delta / 320);
        for (const key of this.loops) {
            const sound = sounds[key];
            sound.setVolume(sound.volume + (mix[key] - sound.volume) * blend);
        }
        sounds.hum.setPan(pan);
        sounds.birds.setVolume(mix.birds);
        this.nextCall -= delta;
        if (mix.birds > 0.025 && this.nextCall <= 0) {
            sounds.birds.play({
                rate: 0.93 + 0.19 * Math.sin(wind.t), pan: Math.sin(wind.t * 0.56) * 0.72,
                volume: mix.birds
            });
            this.nextCall = 7800 + 3250 * Math.cos(wind.t * 0.7);
        }
    }
}
