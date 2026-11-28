import type { Theme } from "./preferences.ts";

let context: AudioContext | undefined;

export function playThemeSound(theme: Theme) {
  if (typeof AudioContext === "undefined") return;
  try {
    const audio = (context ??= new AudioContext());
    if (audio.state === "suspended") void audio.resume().catch(() => {});
    const notes = theme === "dark" ? [554.37, 415.30] : [440, 587.33];
    const start = audio.currentTime + 0.012;
    for (const [index, note] of notes.entries()) {
      const at = start + index * 0.079;
      const voice = audio.createOscillator();
      const envelope = audio.createGain();
      voice.type = "sine";
      voice.frequency.setValueAtTime(note * 1.06, at);
      voice.frequency.exponentialRampToValueAtTime(note, at + 0.065);
      envelope.gain.setValueAtTime(0.001, at);
      envelope.gain.exponentialRampToValueAtTime(0.055, at + 0.026);
      envelope.gain.exponentialRampToValueAtTime(0.001, at + 0.21);
      voice.connect(envelope).connect(audio.destination);
      voice.addEventListener("ended", () => {
        voice.disconnect();
        envelope.disconnect();
      });
      voice.start(at);
      voice.stop(at + 0.22);
    }
  } catch {
    // Theme switching remains available when audio is blocked.
  }
}
