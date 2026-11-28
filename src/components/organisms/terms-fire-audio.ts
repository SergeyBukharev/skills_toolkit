export function createFireAudio() {
  if (typeof AudioContext === "undefined") return;
  let context: AudioContext | undefined;
  try {
    const audio = context = new AudioContext();
    const noise = audio.createBuffer(1, 2 * audio.sampleRate, audio.sampleRate);
    const samples = noise.getChannelData(0);
    let previous = 0;
    for (let i = 0; i < samples.length; i += 1) {
      previous = previous * 0.76 + (Math.random() * 2 - 1) * 0.24;
      samples[i] = previous * 1.6;
    }

    const output = audio.createGain();
    output.gain.value = 0.46;
    output.connect(audio.destination);

    function layer(frequency: number, offset: number) {
      const source = audio.createBufferSource();
      const filter = audio.createBiquadFilter();
      const gain = audio.createGain();
      source.buffer = noise;
      source.loop = true;
      filter.type = "bandpass";
      filter.frequency.value = frequency;
      filter.Q.value = 0.65;
      gain.gain.value = 0;
      source.connect(filter).connect(gain).connect(output);
      source.start(0, offset);
      return { gain, filter };
    }

    const jet = layer(460, 0);
    const paper = layer(320, 0.83);
    let nextCrackle = 0;
    let nextUpdate = 0;
    let sleep = 0;

    function pop(volume: number, frequency: number, duration: number) {
      const time = audio.currentTime;
      const source = audio.createBufferSource();
      const filter = audio.createBiquadFilter();
      const gain = audio.createGain();
      source.buffer = noise;
      filter.type = "bandpass";
      filter.frequency.value = frequency;
      filter.Q.value = 0.75;
      gain.gain.setValueAtTime(0, time);
      gain.gain.linearRampToValueAtTime(volume, time + 0.006);
      gain.gain.exponentialRampToValueAtTime(0.001, time + duration);
      source.connect(filter).connect(gain).connect(output);
      source.onended = () => { source.disconnect(); filter.disconnect(); gain.disconnect(); };
      source.start(time, Math.random(), duration + 0.01);
    }

    function wake() {
      window.clearTimeout(sleep);
      if (audio.state === "suspended") void audio.resume().catch(() => {});
    }

    return {
      strike() {
        wake();
        pop(0.26, 1780, 0.052);
      },
      release() {
        jet.gain.gain.setTargetAtTime(0, audio.currentTime, 0.045);
        if (audio.state === "running") pop(0.11, 1250, 0.045);
      },
      update(intensity: number, heat: number) {
        const time = audio.currentTime;
        if (time < nextUpdate) return;
        nextUpdate = time + 0.048;
        jet.gain.gain.setTargetAtTime(intensity > 0 ? 0.07 + intensity * 0.20 : 0, time, 0.08);
        jet.filter.frequency.setTargetAtTime(360 + intensity * 830, time, 0.12);
        paper.gain.gain.setTargetAtTime(heat * 0.095, time, 0.16);
        if (heat > 0.06 && time >= nextCrackle) {
          pop(0.033 + Math.random() * heat * 0.14, 740 + Math.random() * 1840, 0.022 + Math.random() * 0.047);
          nextCrackle = time + 0.105 + Math.random() * (0.43 - heat * 0.17);
        }
      },
      wake,
      silence() {
        const time = audio.currentTime;
        jet.gain.gain.setTargetAtTime(0, time, 0.048);
        paper.gain.gain.setTargetAtTime(0, time, 0.062);
        window.clearTimeout(sleep);
        sleep = window.setTimeout(() => {
          if (audio.state === "running") void audio.suspend().catch(() => {});
        }, 380);
      },
      dispose() {
        window.clearTimeout(sleep);
        void audio.close().catch(() => {});
      },
    };
  } catch {
    if (context) void context.close().catch(() => {});
    return undefined;
  }
}
