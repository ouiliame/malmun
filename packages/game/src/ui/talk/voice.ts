import type { Lang, Person, Sim } from '../../core';

interface Recognition { lang: string; interimResults: boolean; continuous: boolean; start(): void; stop(): void; abort(): void; onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal: boolean }> }) => void) | null; onend: (() => void) | null; onerror: (() => void) | null }
const TAG: Record<Lang, string> = { ko: 'ko-KR', fr: 'fr-FR' };

/** Speaking and listening, when the browser can. Each person keeps one voice. */
export function makeVoice(sim: Sim) {
  const synth = 'speechSynthesis' in window ? window.speechSynthesis : null, Rec = ((window as unknown as Record<string, unknown>).SpeechRecognition ?? (window as unknown as Record<string, unknown>).webkitSpeechRecognition) as (new () => Recognition) | undefined;
  const lang = sim.plan.lang, voices = () => (synth?.getVoices() ?? []).filter(v => v.lang.replace('_', '-').toLowerCase().startsWith(lang) && !/CA|BE|CH/.test(v.lang.slice(2))); synth?.getVoices(); let rec: Recognition | null = null;
  return {
    canSpeak: () => voices().length > 0, canListen: !!Rec,
    speak(text: string, by: Person | null, slow = false): void {
      const all = voices(); if (!synth || !all.length || !sim.settings.voice) return; const u = new SpeechSynthesisUtterance(text.replace(/[“”«»]/g, '')); u.lang = TAG[lang]; const seed = by?.look ?? 1, age = by ? sim.service('family').age(by.id) : 30; u.voice = all[seed % all.length];
      u.pitch = Math.max(0.5, Math.min(1.7, (by?.sex === 'm' ? 0.82 : 1.1) + (age < 13 ? 0.45 : age > 65 ? -0.1 : 0) + ((seed >> 4) % 20) / 100 - 0.1)); u.rate = (slow ? 0.68 : 0.96) * (age > 70 ? 0.9 : 1); synth.speak(u);
    },
    hush(): void { synth?.cancel(); },
    listening: () => !!rec,
    listen(hear: (text: string, final: boolean) => void, ended: () => void): void {
      if (!Rec) return; if (rec) { rec.stop(); return; } synth?.cancel(); rec = new Rec(); rec.lang = TAG[lang]; rec.interimResults = true; rec.continuous = false;
      rec.onresult = e => { const r = Array.from(e.results); hear(r.map(x => x[0].transcript).join(' ').trim(), r.every(x => x.isFinal)); }; rec.onend = rec.onerror = () => { rec = null; ended(); }; try { rec.start(); } catch { rec = null; ended(); }
    },
    stop(): void { rec?.abort(); rec = null; },
  };
}
