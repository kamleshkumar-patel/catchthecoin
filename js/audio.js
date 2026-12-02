/**
 * CATCH THE COIN 🪙 - Web Audio Synthesizer
 * Zero-dependency procedural sound generator.
 * Works completely offline without external audio files.
 */

class SoundEngine {
    constructor() {
        this.ctx = null;
        this.masterGain = null;
        this.isMuted = false;
        try {
            this.isMuted = localStorage.getItem('catch_coin_muted') === 'true';
        } catch (e) {
            this.isMuted = false;
        }
        this.initialized = false;

        // Pentatonic scale frequencies for combo multiplier notes
        this.comboFrequencies = [
            523.25, // C5
            587.33, // D5
            659.25, // E5
            783.99, // G5
            880.00, // A5
            1046.50, // C6
            1174.66, // D6
            1318.51, // E6
            1567.98, // G6
            1760.00  // A6
        ];
    }

    init() {
        if (this.initialized && this.ctx) return;
        try {
            const AudioContextClass = window.AudioContext || window.webkitAudioContext;
            if (!AudioContextClass) return;

            this.ctx = new AudioContextClass();
            this.masterGain = this.ctx.createGain();
            this.masterGain.gain.setValueAtTime(this.isMuted ? 0 : 0.4, this.ctx.currentTime);
            this.masterGain.connect(this.ctx.destination);
            this.initialized = true;
        } catch (e) {
            console.warn('Web Audio API not supported or blocked:', e);
        }
    }

    resume() {
        try {
            this.init();
            if (this.ctx && this.ctx.state === 'suspended') {
                this.ctx.resume().catch(() => {});
            }
        } catch (e) {}
    }

    toggleMute() {
        this.isMuted = !this.isMuted;
        try {
            localStorage.setItem('catch_coin_muted', this.isMuted);
        } catch (e) {}

        if (this.masterGain && this.ctx) {
            try {
                this.masterGain.gain.setValueAtTime(this.isMuted ? 0 : 0.4, this.ctx.currentTime);
            } catch (e) {}
        }
        return this.isMuted;
    }

    playCoin(combo = 1) {
        if (this.isMuted) return;
        this.resume();
        if (!this.ctx) return;

        try {
            const now = this.ctx.currentTime;
            const noteIndex = Math.min((combo - 1) % this.comboFrequencies.length, this.comboFrequencies.length - 1);
            const baseFreq = this.comboFrequencies[noteIndex];

            const osc1 = this.ctx.createOscillator();
            const osc2 = this.ctx.createOscillator();
            const gainNode = this.ctx.createGain();

            osc1.type = 'sine';
            osc1.frequency.setValueAtTime(baseFreq, now);
            osc1.frequency.exponentialRampToValueAtTime(baseFreq * 1.5, now + 0.12);

            osc2.type = 'triangle';
            osc2.frequency.setValueAtTime(baseFreq * 2.0, now);
            osc2.frequency.exponentialRampToValueAtTime(baseFreq * 2.5, now + 0.08);

            gainNode.gain.setValueAtTime(0.001, now);
            gainNode.gain.linearRampToValueAtTime(0.35, now + 0.015);
            gainNode.gain.exponentialRampToValueAtTime(0.001, now + 0.25);

            osc1.connect(gainNode);
            osc2.connect(gainNode);
            gainNode.connect(this.masterGain);

            osc1.start(now);
            osc2.start(now);
            osc1.stop(now + 0.26);
            osc2.stop(now + 0.26);
        } catch (e) {}
    }

    playSpecialCoin() {
        if (this.isMuted) return;
        this.resume();
        if (!this.ctx) return;

        try {
            const now = this.ctx.currentTime;
            const notes = [659.25, 783.99, 1046.50, 1318.51];

            notes.forEach((freq, idx) => {
                const osc = this.ctx.createOscillator();
                const gain = this.ctx.createGain();
                const startTime = now + idx * 0.04;

                osc.type = 'sine';
                osc.frequency.setValueAtTime(freq, startTime);

                gain.gain.setValueAtTime(0.001, startTime);
                gain.gain.linearRampToValueAtTime(0.3, startTime + 0.01);
                gain.gain.exponentialRampToValueAtTime(0.001, startTime + 0.2);

                osc.connect(gain);
                gain.connect(this.masterGain);

                osc.start(startTime);
                osc.stop(startTime + 0.22);
            });
        } catch (e) {}
    }

    playTick(isUrgent = false) {
        if (this.isMuted) return;
        this.resume();
        if (!this.ctx) return;

        try {
            const now = this.ctx.currentTime;
            const osc = this.ctx.createOscillator();
            const gain = this.ctx.createGain();

            osc.type = isUrgent ? 'square' : 'sine';
            osc.frequency.setValueAtTime(isUrgent ? 880 : 440, now);
            osc.frequency.exponentialRampToValueAtTime(isUrgent ? 1200 : 300, now + 0.05);

            gain.gain.setValueAtTime(0.12, now);
            gain.gain.exponentialRampToValueAtTime(0.001, now + 0.06);

            osc.connect(gain);
            gain.connect(this.masterGain);

            osc.start(now);
            osc.stop(now + 0.07);
        } catch (e) {}
    }

    playGameStart() {
        if (this.isMuted) return;
        this.resume();
        if (!this.ctx) return;

        try {
            const now = this.ctx.currentTime;
            const chords = [523.25, 659.25, 783.99, 1046.50];

            chords.forEach((freq, idx) => {
                const osc = this.ctx.createOscillator();
                const gain = this.ctx.createGain();
                const startTime = now + idx * 0.07;

                osc.type = 'triangle';
                osc.frequency.setValueAtTime(freq, startTime);

                gain.gain.setValueAtTime(0.001, startTime);
                gain.gain.linearRampToValueAtTime(0.25, startTime + 0.02);
                gain.gain.exponentialRampToValueAtTime(0.001, startTime + 0.3);

                osc.connect(gain);
                gain.connect(this.masterGain);

                osc.start(startTime);
                osc.stop(startTime + 0.32);
            });
        } catch (e) {}
    }

    playGameOver(isNewHigh = false) {
        if (this.isMuted) return;
        this.resume();
        if (!this.ctx) return;

        try {
            const now = this.ctx.currentTime;
            const notes = isNewHigh
                ? [523.25, 659.25, 783.99, 1046.50, 1318.51]
                : [587.33, 523.25, 440.00, 392.00];

            notes.forEach((freq, idx) => {
                const osc = this.ctx.createOscillator();
                const gain = this.ctx.createGain();
                const startTime = now + idx * 0.12;
                const duration = (idx === notes.length - 1) ? 0.6 : 0.2;

                osc.type = isNewHigh ? 'triangle' : 'sine';
                osc.frequency.setValueAtTime(freq, startTime);

                gain.gain.setValueAtTime(0.001, startTime);
                gain.gain.linearRampToValueAtTime(0.3, startTime + 0.02);
                gain.gain.exponentialRampToValueAtTime(0.001, startTime + duration);

                osc.connect(gain);
                gain.connect(this.masterGain);

                osc.start(startTime);
                osc.stop(startTime + duration + 0.05);
            });
        } catch (e) {}
    }

    playClick() {
        if (this.isMuted) return;
        this.resume();
        if (!this.ctx) return;

        try {
            const now = this.ctx.currentTime;
            const osc = this.ctx.createOscillator();
            const gain = this.ctx.createGain();

            osc.type = 'sine';
            osc.frequency.setValueAtTime(600, now);
            osc.frequency.exponentialRampToValueAtTime(300, now + 0.04);

            gain.gain.setValueAtTime(0.15, now);
            gain.gain.exponentialRampToValueAtTime(0.001, now + 0.05);

            osc.connect(gain);
            gain.connect(this.masterGain);

            osc.start(now);
            osc.stop(now + 0.06);
        } catch (e) {}
    }
}

window.soundEngine = new SoundEngine();
