import React, { useEffect, useMemo, useState } from 'react';
import { QariKey } from '../types/islamic';
import { TajwidArabicText } from './TajwidArabicText';

interface WordTimingWindow {
  word: string;
  startRatio: number;
  endRatio: number;
  weight: number;
}

// Memory cache for optional Quran.com word-level timestamp segments
// Key format: `${qariKey}:${surahNomor}:${ayatNomor}` -> array of [startRatio, endRatio]
const apiWordSegmentsCache = new Map<string, { startRatio: number; endRatio: number }[]>();

const QARI_TO_QURANCOM_RECITATION_ID: Partial<Record<QariKey, number>> = {
  '05': 7, // Mishary Rashid Alafasy
  '03': 3, // Abdur-Rahman as-Sudais
  '02': 2, // AbdulBaset / Qasim fallback
};

// Calculate phonetic recitation weight of an Arabic word based on letters & Tajwid marks
function computeArabicWordPhoneticWeight(word: string, isLastWord: boolean): number {
  let baseLetters = 0;
  let madBonus = 0;
  let ghunnahBonus = 0;
  let shaddahBonus = 0;
  let tanwinBonus = 0;

  const chars = Array.from(word);
  for (let i = 0; i < chars.length; i++) {
    const ch = chars[i];
    const code = ch.codePointAt(0) || 0;

    // Superscript Alef (Fathah berdiri ٰ), Maddah (ٓ), Alef Mamdudah (آ)
    if (code === 0x0670 || code === 0x0653 || ch === 'آ') {
      madBonus += 1.5;
      continue;
    }

    // Shaddah (ّ)
    if (code === 0x0651) {
      const prevChar = i > 0 ? chars[i - 1] : '';
      if (prevChar === 'ن' || prevChar === 'م') {
        ghunnahBonus += 1.4; // Ghunnah 2 harakat
      } else {
        shaddahBonus += 0.55;
      }
      continue;
    }

    // Tanwin (ً ٍ ٌ)
    if (code === 0x064b || code === 0x064c || code === 0x064d) {
      tanwinBonus += 0.8;
      continue;
    }

    // Skip other combining harakat/marks
    if (
      (code >= 0x064b && code <= 0x065f) ||
      (code >= 0x06d6 && code <= 0x06ed) ||
      (code >= 0x08d3 && code <= 0x08ff)
    ) {
      continue;
    }

    // Base Arabic letters
    if (code >= 0x0621 && code <= 0x064a) {
      baseLetters += 1;
      // Long vowel letters (ا و ي ى) in medial/final positions
      if (i > 0 && (ch === 'ا' || ch === 'و' || ch === 'ي' || ch === 'ى')) {
        madBonus += 0.85;
      }
    }
  }

  // Minimum weight so short particles (وَ, فِي, مِنْ) still get a visible highlight window
  const rawWeight = Math.max(1.5, baseLetters * 1.0 + madBonus + ghunnahBonus + shaddahBonus + tanwinBonus);

  // Qaris naturally elongate the final word before Waqf (Mad Aridh Lissukun)
  return isLastWord ? rawWeight + 1.6 : rawWeight;
}

// Compute normalized [startRatio, endRatio] windows for each word in [0, 1]
function buildWeightedWordWindows(
  words: string[],
  computeWeight: (word: string, isLast: boolean) => number
): WordTimingWindow[] {
  if (words.length === 0) return [];
  if (words.length === 1) {
    return [{ word: words[0], startRatio: 0, endRatio: 1, weight: 1 }];
  }

  const weights = words.map((w, idx) => computeWeight(w, idx === words.length - 1));
  const totalWeight = weights.reduce((acc, val) => acc + val, 0) || 1;

  // Small lead-in (1.5%) and tail (1.5%) buffer for natural audio onset/release
  const leadIn = 0.015;
  const usableSpan = 0.97;

  let accumulated = 0;
  return words.map((word, idx) => {
    const w = weights[idx];
    const startRatio = idx === 0 ? 0 : leadIn + (accumulated / totalWeight) * usableSpan;
    accumulated += w;
    const endRatio =
      idx === words.length - 1 ? 1 : leadIn + (accumulated / totalWeight) * usableSpan;
    return {
      word,
      startRatio,
      endRatio,
      weight: w,
    };
  });
}

// Split Latin transliteration into word tokens, breaking long multi-word hyphenated compounds
// (e.g., "Bismillāhir-raḥmānir-raḥīm(i)." -> ["Bismillāhir-", "raḥmānir-", "raḥīm(i)."])
// while keeping short article prefixes like "Al-", "Ar-", "As-", "An-", "At-" attached to their noun.
export interface LatinWordToken {
  text: string;
  trailingSpace: boolean;
}

function tokenizeLatinTransliteration(latinText: string, targetArabicWordCount: number): LatinWordToken[] {
  const rawSpaceWords = latinText
    .trim()
    .split(/\s+/)
    .filter(Boolean);

  if (rawSpaceWords.length === 0) return [];

  // If space-separated word count is already close to Arabic word count, keep space-separated tokens
  if (rawSpaceWords.length >= targetArabicWordCount) {
    return rawSpaceWords.map((w, idx) => ({
      text: w,
      trailingSpace: idx < rawSpaceWords.length - 1,
    }));
  }

  // Otherwise, split long hyphenated compounds where the part before hyphen is >= 4 chars
  // (e.g. "Bismillāhir-raḥmānir-raḥīm(i)" or "rabbil-‘ālamīn(a)") so each word highlights distinctly
  const tokens: LatinWordToken[] = [];
  rawSpaceWords.forEach((spaceWord, sIdx) => {
    const isLastSpaceWord = sIdx === rawSpaceWords.length - 1;
    if (!spaceWord.includes('-')) {
      tokens.push({ text: spaceWord, trailingSpace: !isLastSpaceWord });
      return;
    }

    const parts = spaceWord.split('-');
    let buffer = '';
    for (let i = 0; i < parts.length; i++) {
      const part = parts[i];
      const isLastPart = i === parts.length - 1;
      const currentCandidate = buffer ? `${buffer}-${part}` : part;
      // Strip diacritics/punctuation to check stem length
      const cleanLen = currentCandidate.replace(/[^a-zA-ZāīūĀĪŪḥṣḍṭẓ‘’]/g, '').length;

      if (!isLastPart && cleanLen >= 4) {
        tokens.push({
          text: `${currentCandidate}-`,
          trailingSpace: false,
        });
        buffer = '';
      } else {
        buffer = currentCandidate;
      }
    }
    if (buffer) {
      tokens.push({
        text: buffer,
        trailingSpace: !isLastSpaceWord,
      });
    }
  });

  return tokens;
}

function computeLatinTokenWeight(token: string, isLast: boolean): number {
  const clean = token.replace(/[^a-zA-ZāīūĀĪŪḥṣḍṭẓ]/g, '');
  const longVowels = (token.match(/[āīūĀĪŪ]/g) || []).length;
  const base = Math.max(2, clean.length + longVowels * 1.8);
  return isLast ? base + 2.2 : base;
}

interface MurottalKaraokeVerseProps {
  surahNomor: number;
  ayatNomor: number;
  teksArab: string;
  teksLatin: string;
  showLatin: boolean;
  showTranslation: boolean;
  showTajwidColors: boolean;
  arabicFontClass: string;
  isPlayingThisAyat: boolean;
  audioProgress: number; // 0 to 1
  audioCurrentTime: number;
  audioDuration: number;
  selectedQariKey: QariKey;
}

export const MurottalKaraokeVerse: React.FC<MurottalKaraokeVerseProps> = ({
  surahNomor,
  ayatNomor,
  teksArab,
  teksLatin,
  showLatin,
  showTranslation,
  showTajwidColors,
  arabicFontClass,
  isPlayingThisAyat,
  audioProgress,
  audioCurrentTime,
  audioDuration,
  selectedQariKey,
}) => {
  // Split Arabic verse into individual words
  const arabicWords = useMemo(() => {
    return teksArab
      .trim()
      .split(/\s+/)
      .filter(Boolean);
  }, [teksArab]);

  // Tokenize Latin transliteration into aligned word segments
  const latinTokens = useMemo(() => {
    return tokenizeLatinTransliteration(teksLatin, arabicWords.length);
  }, [teksLatin, arabicWords.length]);

  // Weighted phonetic windows for Arabic words
  const weightedArabicWindows = useMemo(() => {
    return buildWeightedWordWindows(arabicWords, computeArabicWordPhoneticWeight);
  }, [arabicWords]);

  // Weighted phonetic windows for Latin tokens
  const weightedLatinWindows = useMemo(() => {
    return buildWeightedWordWindows(
      latinTokens.map(t => t.text),
      computeLatinTokenWeight
    );
  }, [latinTokens]);

  // Optional API word timestamp segments (normalized to [0, 1]) if available from Quran.com v4
  const cacheKey = `${selectedQariKey}:${surahNomor}:${ayatNomor}`;
  const [apiNormalizedWindows, setApiNormalizedWindows] = useState<
    { startRatio: number; endRatio: number }[] | null
  >(() => apiWordSegmentsCache.get(cacheKey) || null);

  useEffect(() => {
    if (!isPlayingThisAyat) return;
    const cached = apiWordSegmentsCache.get(cacheKey);
    if (cached) {
      setApiNormalizedWindows(cached);
      return;
    }

    const recitationId = QARI_TO_QURANCOM_RECITATION_ID[selectedQariKey];
    if (!recitationId) return;

    let isCancelled = false;
    fetch(
      `https://api.quran.com/api/v4/recitations/${recitationId}/by_ayah/${surahNomor}:${ayatNomor}`
    )
      .then(res => (res.ok ? res.json() : null))
      .then(data => {
        if (isCancelled || !data) return;
        const segments: unknown = data?.audio_files?.[0]?.segments;
        if (!Array.isArray(segments) || segments.length === 0) return;

        // Quran.com segments format: [wordIndex1Based, startMs, endMs]
        const validSegs = segments.filter(
          (s): s is [number, number, number] =>
            Array.isArray(s) &&
            s.length >= 3 &&
            typeof s[0] === 'number' &&
            typeof s[1] === 'number' &&
            typeof s[2] === 'number'
        );

        if (validSegs.length !== arabicWords.length) return;

        const maxEndMs = Math.max(...validSegs.map(s => s[2]));
        if (maxEndMs <= 0) return;

        const normalized = validSegs.map(s => ({
          startRatio: Math.max(0, Math.min(1, s[1] / maxEndMs)),
          endRatio: Math.max(0, Math.min(1, s[2] / maxEndMs)),
        }));

        apiWordSegmentsCache.set(cacheKey, normalized);
        setApiNormalizedWindows(normalized);
      })
      .catch(() => {
        // Fallback silently to weighted phonetic calculation
      });

    return () => {
      isCancelled = true;
    };
  }, [isPlayingThisAyat, cacheKey, selectedQariKey, surahNomor, ayatNomor, arabicWords.length]);

  // Compute current effective progress in [0, 1]
  const currentRatio = useMemo(() => {
    if (!isPlayingThisAyat) return -1;
    if (audioDuration > 0 && audioCurrentTime >= 0) {
      return Math.max(0, Math.min(0.9999, audioCurrentTime / audioDuration));
    }
    return Math.max(0, Math.min(0.9999, audioProgress));
  }, [isPlayingThisAyat, audioCurrentTime, audioDuration, audioProgress]);

  // Determine active Arabic word index
  const activeArabicIdx = useMemo(() => {
    if (!isPlayingThisAyat || currentRatio < 0 || arabicWords.length === 0) {
      return -1;
    }

    const windows =
      apiNormalizedWindows && apiNormalizedWindows.length === arabicWords.length
        ? apiNormalizedWindows
        : weightedArabicWindows;

    for (let i = 0; i < windows.length; i++) {
      if (currentRatio >= windows[i].startRatio && currentRatio <= windows[i].endRatio) {
        return i;
      }
    }

    // Fallback to nearest window if between micro-gaps
    let closestIdx = 0;
    let minDiff = Infinity;
    for (let i = 0; i < windows.length; i++) {
      const mid = (windows[i].startRatio + windows[i].endRatio) / 2;
      const diff = Math.abs(currentRatio - mid);
      if (diff < minDiff) {
        minDiff = diff;
        closestIdx = i;
      }
    }
    return closestIdx;
  }, [isPlayingThisAyat, currentRatio, arabicWords.length, apiNormalizedWindows, weightedArabicWindows]);

  // Determine active Latin word index synchronized with the active Arabic word
  const activeLatinIdx = useMemo(() => {
    if (!isPlayingThisAyat || activeArabicIdx < 0 || latinTokens.length === 0) {
      return -1;
    }

    // Direct 1:1 index match when word counts match
    if (latinTokens.length === arabicWords.length) {
      return activeArabicIdx;
    }

    // Otherwise align using the active Arabic word's phonetic progress center
    const activeArabicWindow = weightedArabicWindows[activeArabicIdx];
    const targetMidRatio = activeArabicWindow
      ? (activeArabicWindow.startRatio + activeArabicWindow.endRatio) / 2
      : currentRatio;

    for (let i = 0; i < weightedLatinWindows.length; i++) {
      if (
        targetMidRatio >= weightedLatinWindows[i].startRatio &&
        targetMidRatio <= weightedLatinWindows[i].endRatio
      ) {
        return i;
      }
    }

    return Math.min(
      latinTokens.length - 1,
      Math.floor((activeArabicIdx / Math.max(1, arabicWords.length)) * latinTokens.length)
    );
  }, [
    isPlayingThisAyat,
    activeArabicIdx,
    latinTokens.length,
    arabicWords.length,
    weightedArabicWindows,
    weightedLatinWindows,
    currentRatio,
  ]);

  return (
    <>
      {/* Arabic Text with 3-Stage Pure Text Karaoke Color Flow when Playing */}
      <p
        dir="rtl"
        lang="ar"
        className={`font-arabic text-[#F7F4EB] text-right select-text ${arabicFontClass} ${
          showLatin || showTranslation ? 'mb-5' : ''
        }`}
      >
        {!isPlayingThisAyat ? (
          <TajwidArabicText text={teksArab} enabled={showTajwidColors} />
        ) : (
          arabicWords.map((word, idx) => {
            const isActive = idx === activeArabicIdx;
            const isPassed = idx < activeArabicIdx;

            return (
              <React.Fragment key={idx}>
                <span
                  data-karaoke-arabic-word={idx}
                  data-karaoke-state={isActive ? 'active' : isPassed ? 'passed' : 'unread'}
                  className={`transition-[color,text-shadow] duration-[250ms] ease-in-out ${
                    isActive
                      ? 'text-[#FFE57F] [text-shadow:0_0_12px_rgba(255,229,127,0.45)]'
                      : isPassed
                      ? 'text-[#D4AF37]/80 [text-shadow:none]'
                      : 'text-[#F7F4EB] [text-shadow:none]'
                  }`}
                >
                  <TajwidArabicText
                    text={word}
                    enabled={showTajwidColors && !isActive && !isPassed}
                  />
                </span>
                {idx < arabicWords.length - 1 ? ' ' : ''}
              </React.Fragment>
            );
          })
        )}
      </p>

      {/* Latin Transliteration with Simultaneous 3-Stage Pure Text Karaoke Color Flow */}
      {showLatin && (
        <p
          className={`text-sm italic leading-relaxed transition-colors duration-[250ms] ease-in-out ${
            showTranslation ? 'mb-2.5' : ''
          } ${isPlayingThisAyat ? 'text-[#B7C4BC]' : 'text-[#D4AF37]/95'}`}
        >
          {!isPlayingThisAyat ? (
            teksLatin
          ) : (
            latinTokens.map((token, idx) => {
              const isActive = idx === activeLatinIdx;
              const isPassed = idx < activeLatinIdx;

              return (
                <React.Fragment key={idx}>
                  <span
                    data-karaoke-latin-word={idx}
                    data-karaoke-state={isActive ? 'active' : isPassed ? 'passed' : 'unread'}
                    className={`transition-[color,text-shadow] duration-[250ms] ease-in-out ${
                      isActive
                        ? 'text-[#FFE57F] font-semibold [text-shadow:0_0_10px_rgba(255,229,127,0.38)]'
                        : isPassed
                        ? 'text-[#D4AF37]/80 [text-shadow:none]'
                        : 'text-[#B7C4BC] [text-shadow:none]'
                    }`}
                  >
                    {token.text}
                  </span>
                  {token.trailingSpace ? ' ' : ''}
                </React.Fragment>
              );
            })
          )}
        </p>
      )}
    </>
  );
};
