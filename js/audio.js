export const zimmerAudio = (function () {
    let ctx = null, master = null, reverb = null, running = false, muted = false, step = 0;
    const chords = [
        [55, 110, 220, 261.63, 329.63],
        [43.65, 87.31, 174.61, 220, 261.63],
        [65.41, 130.81, 196, 261.63, 329.63],
        [49, 98, 196, 246.94, 293.66]
    ];
    const arp = [
        659.25, 440, 659.25, 440, 659.25, 493.88, 659.25, 493.88,
        659.25, 523.25, 659.25, 523.25, 659.25, 587.33, 659.25, 493.88
    ];

    function init() {
        if (!ctx) {
            ctx = new (window.AudioContext || window.webkitAudioContext)();
            master = ctx.createGain();
            master.gain.value = 0.22;
            const delay = ctx.createDelay();
            delay.delayTime.value = 0.36;
            const fb = ctx.createGain();
            fb.gain.value = 0.42;
            const lp = ctx.createBiquadFilter();
            lp.type = 'lowpass';
            lp.frequency.value = 1150;
            delay.connect(lp);
            lp.connect(fb);
            fb.connect(delay);
            lp.connect(master);
            reverb = delay;
            master.connect(ctx.destination);
        }
        if (ctx.state === 'suspended') ctx.resume();
    }

    function note(freq, dur, vol, detune, isPad) {
        if (!ctx || muted) return;
        const now = ctx.currentTime;
        const o1 = ctx.createOscillator();
        const o2 = ctx.createOscillator();
        const flt = ctx.createBiquadFilter();
        const env = ctx.createGain();
        o1.type = 'triangle';
        o2.type = isPad ? 'sine' : 'sawtooth';
        o1.frequency.setValueAtTime(freq, now);
        o2.frequency.setValueAtTime(freq * (isPad ? 2 : 1), now);
        o2.detune.setValueAtTime(detune, now);
        flt.type = 'lowpass';
        flt.frequency.setValueAtTime(isPad ? 600 : 880, now);
        flt.frequency.exponentialRampToValueAtTime(isPad ? 1150 : 1450, now + dur * 0.45);
        flt.frequency.exponentialRampToValueAtTime(450, now + dur);
        env.gain.setValueAtTime(0.0001, now);
        env.gain.linearRampToValueAtTime(vol, now + (isPad ? 0.42 : 0.10));
        env.gain.setValueAtTime(vol * 0.85, now + dur * 0.65);
        env.gain.exponentialRampToValueAtTime(0.0001, now + dur);
        o1.connect(flt);
        o2.connect(flt);
        flt.connect(env);
        env.connect(master);
        env.connect(reverb);
        o1.start(now);
        o2.start(now);
        o1.stop(now + dur + 0.08);
        o2.stop(now + dur + 0.08);
    }

    function tick() {
        if (!ctx || muted) return;
        const now = ctx.currentTime;
        const o = ctx.createOscillator();
        const g = ctx.createGain();
        o.type = 'sine';
        o.frequency.setValueAtTime(1180, now);
        o.frequency.exponentialRampToValueAtTime(220, now + 0.032);
        g.gain.setValueAtTime(0.042, now);
        g.gain.exponentialRampToValueAtTime(0.0001, now + 0.038);
        o.connect(g);
        g.connect(master);
        o.start(now);
        o.stop(now + 0.045);
    }

    function loop() {
        if (!running) return;
        if (step % 4 === 0) tick();
        if (step % 16 === 0) {
            chords[Math.floor(step / 16) % chords.length].forEach((f, i) => {
                note(f, 4.3, i === 0 ? 0.24 : 0.11, i % 2 ? -4 : 4, true);
            });
        }
        note(arp[step % arp.length], 0.42, 0.07, 3, false);
        step++;
    }

    function start() {
        init();
        if (running) return;
        running = true;
        loop();
        setInterval(loop, 250);
    }

    function toggle() {
        init();
        if (!running) {
            muted = false;
            start();
            return true;
        }
        muted = !muted;
        master.gain.setTargetAtTime(muted ? 0 : 0.22, ctx.currentTime, 0.08);
        return !muted;
    }

    window.addEventListener('pointerdown', function unlock() {
        if (!running && !muted) start();
        window.removeEventListener('pointerdown', unlock);
    });

    return { toggle };
})();