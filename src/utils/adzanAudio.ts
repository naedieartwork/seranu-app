import { AdzanSoundId, PrayerScheduleItem } from '../types/islamic';

const ADZAN_STREAM_URLS: Record<'adzan-makkah' | 'adzan-madinah', string[]> = {
  'adzan-makkah': [
    'https://cdn.aladhan.com/audio/adhans/a1.mp3',
    'https://www.islamcan.com/audio/adhan/azan1.mp3'
  ],
  'adzan-madinah': [
    'https://cdn.aladhan.com/audio/adhans/a2.mp3',
    'https://www.islamcan.com/audio/adhan/azan2.mp3'
  ]
};

export interface AdzanPlaybackState {
  isPlaying: boolean;
  soundId: AdzanSoundId | null;
  prayerLabel: string | null;
  sourceMode: 'stream' | 'offline-synth' | null;
}

type PlaybackListener = (state: AdzanPlaybackState) => void;

let currentAudioEl: HTMLAudioElement | null = null;
let currentAudioCtx: AudioContext | null = null;
let stopTimerId: number | null = null;
let playbackState: AdzanPlaybackState = {
  isPlaying: false,
  soundId: null,
  prayerLabel: null,
  sourceMode: null
};

const listeners = new Set<PlaybackListener>();

function emitState(next: AdzanPlaybackState) {
  playbackState = next;
  listeners.forEach(fn => fn(playbackState));
}

export function getAdzanPlaybackState(): AdzanPlaybackState {
  return playbackState;
}

export function subscribeAdzanPlayback(listener: PlaybackListener): () => void {
  listeners.add(listener);
  listener(playbackState);
  return () => {
    listeners.delete(listener);
  };
}

/**
 * Unlocks Web Audio / HTMLAudio during a user gesture so scheduled Adzan playback
 * succeeds cleanly when prayer time arrives.
 */
export function unlockAdzanAudio(): void {
  try {
    const AudioCtx =
      window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (AudioCtx) {
      const ctx = new AudioCtx();
      if (ctx.state === 'suspended') {
        void ctx.resume();
      }
      // Silent 1-sample buffer unlock
      const buffer = ctx.createBuffer(1, 1, 22050);
      const source = ctx.createBufferSource();
      source.buffer = buffer;
      source.connect(ctx.destination);
      source.start(0);
      setTimeout(() => {
        ctx.close().catch(() => {});
      }, 250);
    }
  } catch {
    // Ignore browser gesture limitations
  }
}

export function stopAdzanSound(): void {
  if (stopTimerId !== null) {
    window.clearTimeout(stopTimerId);
    stopTimerId = null;
  }

  if (currentAudioEl) {
    try {
      currentAudioEl.pause();
      currentAudioEl.currentTime = 0;
      currentAudioEl.src = '';
    } catch {
      // Ignore cleanup errors
    }
    currentAudioEl = null;
  }

  if (currentAudioCtx) {
    try {
      void currentAudioCtx.close();
    } catch {
      // Ignore audio context close errors
    }
    currentAudioCtx = null;
  }

  emitState({
    isPlaying: false,
    soundId: null,
    prayerLabel: null,
    sourceMode: null
  });
}

/**
 * Plays a gentle 3-note harmonic chime (used for Imsak/Dhuha/Terbit or quiet mode).
 */
export function playGentleReminderChime(prayerLabel: string = 'Pengingat'): void {
  stopAdzanSound();
  try {
    const AudioCtx =
      window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    const ctx = new AudioCtx();
    currentAudioCtx = ctx;
    const now = ctx.currentTime;

    emitState({
      isPlaying: true,
      soundId: 'nada-lembut',
      prayerLabel,
      sourceMode: 'offline-synth'
    });

    const notes = [528, 660, 792, 1056];
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + idx * 0.22);

      gain.gain.setValueAtTime(0.001, now + idx * 0.22);
      gain.gain.exponentialRampToValueAtTime(0.15, now + idx * 0.22 + 0.05);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.22 + 1.15);

      osc.connect(gain);
      gain.connect(ctx.destination);

      osc.start(now + idx * 0.22);
      osc.stop(now + idx * 0.22 + 1.2);
    });

    stopTimerId = window.setTimeout(() => {
      stopAdzanSound();
    }, 2400);
  } catch {
    emitState({ isPlaying: false, soundId: null, prayerLabel: null, sourceMode: null });
  }
}

/**
 * Synthesizes a dignified Nusantara Bedug pulse + Maqam Hijaz melodic Adzan call
 * (100% offline-capable via Web Audio API).
 */
function playOfflineTakbirNusantara(soundId: AdzanSoundId, prayerLabel: string): void {
  stopAdzanSound();
  try {
    const AudioCtx =
      window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    const ctx = new AudioCtx();
    currentAudioCtx = ctx;
    const now = ctx.currentTime;

    emitState({
      isPlaying: true,
      soundId,
      prayerLabel,
      sourceMode: 'offline-synth'
    });

    // 1. Warm acoustic Bedug drum strikes (3 dignified low beats)
    const bedugTimes = [0.05, 0.55, 1.05];
    bedugTimes.forEach((t, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(118 - i * 4, now + t);
      osc.frequency.exponentialRampToValueAtTime(48, now + t + 0.36);

      gain.gain.setValueAtTime(0.001, now + t);
      gain.gain.exponentialRampToValueAtTime(0.28, now + t + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + t + 0.45);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + t);
      osc.stop(now + t + 0.48);
    });

    // 2. Serene Maqam Hijaz melodic phrase ("Allahu Akbar, Allahu Akbar")
    // D4 (293.66), Eb4 (311.13), F#4 (369.99), G4 (392.00), A4 (440.00), Bb4 (466.16)
    const hijazPhrase: { freq: number; start: number; dur: number; amp: number }[] = [
      { freq: 293.66, start: 1.55, dur: 0.55, amp: 0.13 },
      { freq: 369.99, start: 2.05, dur: 0.65, amp: 0.15 },
      { freq: 392.0, start: 2.65, dur: 0.7, amp: 0.16 },
      { freq: 440.0, start: 3.3, dur: 1.05, amp: 0.17 },
      { freq: 392.0, start: 4.35, dur: 0.55, amp: 0.14 },
      { freq: 369.99, start: 4.9, dur: 0.65, amp: 0.13 },
      { freq: 311.13, start: 5.5, dur: 0.55, amp: 0.12 },
      { freq: 293.66, start: 6.0, dur: 1.3, amp: 0.14 }
    ];

    hijazPhrase.forEach(note => {
      const oscMain = ctx.createOscillator();
      const oscHarm = ctx.createOscillator();
      const gain = ctx.createGain();

      oscMain.type = 'sine';
      oscHarm.type = 'triangle';
      oscMain.frequency.setValueAtTime(note.freq, now + note.start);
      oscHarm.frequency.setValueAtTime(note.freq * 2, now + note.start);

      const harmGain = ctx.createGain();
      harmGain.gain.setValueAtTime(0.18, now + note.start);

      gain.gain.setValueAtTime(0.0008, now + note.start);
      gain.gain.exponentialRampToValueAtTime(note.amp, now + note.start + 0.08);
      gain.gain.exponentialRampToValueAtTime(note.amp * 0.72, now + note.start + note.dur * 0.7);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + note.start + note.dur);

      oscMain.connect(gain);
      oscHarm.connect(harmGain);
      harmGain.connect(gain);
      gain.connect(ctx.destination);

      oscMain.start(now + note.start);
      oscHarm.start(now + note.start);
      oscMain.stop(now + note.start + note.dur + 0.05);
      oscHarm.stop(now + note.start + note.dur + 0.05);
    });

    stopTimerId = window.setTimeout(() => {
      stopAdzanSound();
    }, 7600);
  } catch {
    emitState({ isPlaying: false, soundId: null, prayerLabel: null, sourceMode: null });
  }
}

/**
 * Plays the configured Adzan sound (streaming Makkah/Madinah Adzan with seamless
 * offline Bedug + Maqam Hijaz fallback if offline or blocked).
 */
export async function playAdzanSound(
  soundId: AdzanSoundId,
  prayerKey: PrayerScheduleItem['key'] = 'Maghrib',
  prayerLabel: string = 'Salat',
  forceFullAdzan: boolean = false
): Promise<'stream' | 'offline-synth'> {
  stopAdzanSound();

  // For non-fardhu reminders (Imsak, Terbit, Dhuha), default to gentle chime unless testing/forced
  const isFardhuPrayer = ['Fajr', 'Dhuhr', 'Asr', 'Maghrib', 'Isha'].includes(prayerKey);
  if (!forceFullAdzan && !isFardhuPrayer) {
    playGentleReminderChime(prayerLabel);
    return 'offline-synth';
  }

  if (soundId === 'nada-lembut') {
    playGentleReminderChime(prayerLabel);
    return 'offline-synth';
  }

  if (soundId === 'takbir-nusantara') {
    playOfflineTakbirNusantara('takbir-nusantara', prayerLabel);
    return 'offline-synth';
  }

  const candidateUrls = ADZAN_STREAM_URLS[soundId] || ADZAN_STREAM_URLS['adzan-makkah'];

  for (const url of candidateUrls) {
    try {
      const audio = new Audio(url);
      audio.preload = 'auto';
      audio.volume = 0.92;
      currentAudioEl = audio;

      emitState({
        isPlaying: true,
        soundId,
        prayerLabel,
        sourceMode: 'stream'
      });

      audio.addEventListener('ended', () => {
        if (currentAudioEl === audio) {
          stopAdzanSound();
        }
      });

      audio.addEventListener('error', () => {
        if (currentAudioEl === audio) {
          playOfflineTakbirNusantara(soundId, prayerLabel);
        }
      });

      await audio.play();
      return 'stream';
    } catch {
      // Try next URL or fall back to offline synthesizer
      if (currentAudioEl) {
        try {
          currentAudioEl.pause();
          currentAudioEl.src = '';
        } catch {
          // ignore
        }
        currentAudioEl = null;
      }
    }
  }

  playOfflineTakbirNusantara(soundId, prayerLabel);
  return 'offline-synth';
}
