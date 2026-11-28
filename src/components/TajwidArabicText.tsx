import React, { useMemo } from 'react';

export type TajwidRuleKey = 'ghunnah' | 'mad' | 'ikhfa' | 'idgham' | 'qalqalah';

export interface TajwidRuleMeta {
  key: TajwidRuleKey;
  label: string;
  colorName: string;
  shortDesc: string;
  example: string;
  textColorClass: string;
  dotColorClass: string;
  badgeBgClass: string;
}

export const TAJWID_RULES: Record<TajwidRuleKey, TajwidRuleMeta> = {
  ghunnah: {
    key: 'ghunnah',
    label: 'Ghunnah',
    colorName: 'Hijau',
    shortDesc: 'Dengung Nun/Mim bertasydid (نّ / مّ)',
    example: 'إِنَّ',
    textColorClass: 'text-[#4ADE80]',
    dotColorClass: 'bg-[#4ADE80]',
    badgeBgClass: 'bg-[#4ADE80]/12 border-[#4ADE80]/35 text-[#6EE7A0]',
  },
  mad: {
    key: 'mad',
    label: 'Mad',
    colorName: 'Merah',
    shortDesc: 'Bacaan panjang (2–6 harakat)',
    example: 'الرَّحْمٰنِ',
    textColorClass: 'text-[#F87171]',
    dotColorClass: 'bg-[#F87171]',
    badgeBgClass: 'bg-[#F87171]/12 border-[#F87171]/35 text-[#FCA5A5]',
  },
  ikhfa: {
    key: 'ikhfa',
    label: 'Ikhfa',
    colorName: 'Kuning Oranye',
    shortDesc: 'Samar & berdengung (Nun/Tanwin/Mim)',
    example: 'مِنْ قَبْلِكُمْ',
    textColorClass: 'text-[#FBBF24]',
    dotColorClass: 'bg-[#FBBF24]',
    badgeBgClass: 'bg-[#FBBF24]/15 border-[#FBBF24]/40 text-[#FCD34D]',
  },
  idgham: {
    key: 'idgham',
    label: 'Idgham',
    colorName: 'Biru',
    shortDesc: 'Melebur ke huruf berikutnya (ي ن م و ل ر)',
    example: 'مَنْ يَّعْمَلْ',
    textColorClass: 'text-[#38BDF8]',
    dotColorClass: 'bg-[#38BDF8]',
    badgeBgClass: 'bg-[#38BDF8]/12 border-[#38BDF8]/35 text-[#7DD3FC]',
  },
  qalqalah: {
    key: 'qalqalah',
    label: 'Qalqalah',
    colorName: 'Ungu',
    shortDesc: 'Pantulan huruf sukun (ق ط ب ج د)',
    example: 'يَجْعَلْ',
    textColorClass: 'text-[#C084FC]',
    dotColorClass: 'bg-[#C084FC]',
    badgeBgClass: 'bg-[#C084FC]/12 border-[#C084FC]/35 text-[#D8B4FE]',
  },
};

interface GraphemeCluster {
  raw: string;
  base: string;
  marks: string;
  isWhitespace: boolean;
}

// Combining marks in Arabic Unicode blocks
const isCombiningMark = (code: number): boolean => {
  return (
    (code >= 0x064b && code <= 0x065f) ||
    code === 0x0670 ||
    (code >= 0x06d6 && code <= 0x06ed) ||
    (code >= 0x08d3 && code <= 0x08ff)
  );
};

// Segment Arabic string into base character + all attached harakat/diacritics
function segmentArabicClusters(text: string): GraphemeCluster[] {
  const clusters: GraphemeCluster[] = [];
  for (const ch of text) {
    const code = ch.codePointAt(0) || 0;
    if (isCombiningMark(code) && clusters.length > 0 && !clusters[clusters.length - 1].isWhitespace) {
      const last = clusters[clusters.length - 1];
      last.raw += ch;
      last.marks += ch;
    } else {
      const isWs = /\s/.test(ch);
      clusters.push({
        raw: ch,
        base: ch,
        marks: '',
        isWhitespace: isWs,
      });
    }
  }
  return clusters;
}

const FATHAH = '\u064E';
const DAMMAH = '\u064F';
const KASRAH = '\u0650';
const SUKUN = '\u0652';
const SMALL_HIGH_DOTLESS_HEAD_OF_KHAH = '\u06E1'; // Quranic sukun in Uthmani script
const SHADDAH = '\u0651';
const FATHATAN = '\u064B';
const DAMMATAN = '\u064C';
const KASRATAN = '\u064D';
const SUPERSCRIPT_ALEF = '\u0670'; // ٰ
const MADDAH_ABOVE = '\u0653'; // ٓ
const SUBSCRIPT_ALEF = '\u0656'; // ٖ
const INVERTED_DAMMA = '\u0657'; // ٗ
const SMALL_WAW = '\u06E5'; // ۥ
const SMALL_YEH = '\u06E6'; // ۦ

const QALQALAH_LETTERS = new Set(['ق', 'ط', 'ب', 'ج', 'د']);
const IKHFA_LETTERS = new Set([
  'ت', 'ث', 'ج', 'د', 'ذ', 'ز', 'س', 'ش', 'ص', 'ض', 'ط', 'ظ', 'ف', 'ق', 'ك',
]);
const IDGHAM_LETTERS = new Set(['ي', 'ن', 'م', 'و', 'ل', 'ر']);

const hasSukun = (marks: string): boolean =>
  marks.includes(SUKUN) || marks.includes(SMALL_HIGH_DOTLESS_HEAD_OF_KHAH);

const hasTanwin = (marks: string): boolean =>
  marks.includes(FATHATAN) || marks.includes(DAMMATAN) || marks.includes(KASRATAN);

const hasShaddah = (marks: string): boolean => marks.includes(SHADDAH);

const hasAnyVowelOrSukun = (marks: string): boolean =>
  marks.includes(FATHAH) ||
  marks.includes(DAMMAH) ||
  marks.includes(KASRAH) ||
  hasSukun(marks) ||
  hasTanwin(marks) ||
  hasShaddah(marks);

// Find the next non-whitespace Arabic letter cluster index
function findNextLetterCluster(clusters: GraphemeCluster[], fromIdx: number): number {
  for (let i = fromIdx + 1; i < clusters.length; i++) {
    if (!clusters[i].isWhitespace) {
      const b = clusters[i].base;
      // Skip standalone waqf / Rub el Hizb / decorative symbols
      if (/[\u0610-\u061A\u06D6-\u06ED\u06DD\u06DE]/.test(b)) {
        continue;
      }
      // Skip silent Alef after Fathatan (e.g., عَمَلًا صَالِحًا where Alef carries no vowel)
      if (
        (b === 'ا' || b === 'ى') &&
        clusters[i].marks.length === 0 &&
        i === fromIdx + 1 &&
        hasTanwin(clusters[fromIdx].marks)
      ) {
        continue;
      }
      return i;
    }
  }
  return -1;
}

export interface TajwidSegment {
  text: string;
  rule: TajwidRuleKey | null;
}

export function parseTajwidSegments(text: string): TajwidSegment[] {
  if (!text) return [];
  const clusters = segmentArabicClusters(text);
  const rules: (TajwidRuleKey | null)[] = new Array(clusters.length).fill(null);

  for (let i = 0; i < clusters.length; i++) {
    const c = clusters[i];
    if (c.isWhitespace) continue;

    // 1. Check Nun Sukun (نْ / ن بدون حركة) or Tanwin (ً ٍ ٌ) -> Ikhfa or Idgham
    const isNunSukun =
      c.base === 'ن' && (hasSukun(c.marks) || c.marks.length === 0);
    const isTanwinCluster = hasTanwin(c.marks);

    if (isNunSukun || isTanwinCluster) {
      const nextIdx = findNextLetterCluster(clusters, i);
      if (nextIdx !== -1) {
        const nextBase = clusters[nextIdx].base;
        if (IKHFA_LETTERS.has(nextBase)) {
          rules[i] = 'ikhfa';
          if (
            isTanwinCluster &&
            i + 1 < clusters.length &&
            (clusters[i + 1].base === 'ا' || clusters[i + 1].base === 'ى') &&
            clusters[i + 1].marks.length === 0
          ) {
            rules[i + 1] = 'ikhfa';
          }
          continue;
        } else if (IDGHAM_LETTERS.has(nextBase)) {
          rules[i] = 'idgham';
          if (
            isTanwinCluster &&
            i + 1 < clusters.length &&
            (clusters[i + 1].base === 'ا' || clusters[i + 1].base === 'ى') &&
            clusters[i + 1].marks.length === 0
          ) {
            rules[i + 1] = 'idgham';
          }
          rules[nextIdx] = 'idgham';
          continue;
        }
      }
    }

    // 2. Check Mim Sukun (مْ) -> Ikhfa Syafawi (before ب) or Idgham Mimi (before م)
    const isMimSukun =
      c.base === 'م' && (hasSukun(c.marks) || c.marks.length === 0);
    if (isMimSukun) {
      const nextIdx = findNextLetterCluster(clusters, i);
      if (nextIdx !== -1) {
        const nextBase = clusters[nextIdx].base;
        if (nextBase === 'ب') {
          rules[i] = 'ikhfa';
          continue;
        } else if (nextBase === 'م') {
          rules[i] = 'idgham';
          rules[nextIdx] = 'idgham';
          continue;
        }
      }
    }

    // 3. Check Ghunnah (Nun Tasydid نّ or Mim Tasydid مّ)
    if ((c.base === 'ن' || c.base === 'م') && hasShaddah(c.marks)) {
      if (!rules[i]) {
        rules[i] = 'ghunnah';
      }
      continue;
    }

    // 4. Check Qalqalah (ق ط ب ج د with Sukun)
    if (QALQALAH_LETTERS.has(c.base) && hasSukun(c.marks)) {
      rules[i] = 'qalqalah';
      continue;
    }

    // 5. Check Mad:
    // - Letter carries Superscript Alef (ٰ), Maddah (ٓ), Subscript Alef (ٖ), Inverted Damma (ٗ), Small Waw/Yeh, or is Alef Mamdudah (آ)
    if (
      c.base === 'آ' ||
      c.base === SMALL_WAW ||
      c.base === SMALL_YEH ||
      c.marks.includes(SUPERSCRIPT_ALEF) ||
      c.marks.includes(MADDAH_ABOVE) ||
      c.marks.includes(SUBSCRIPT_ALEF) ||
      c.marks.includes(INVERTED_DAMMA)
    ) {
      if (!rules[i]) {
        rules[i] = 'mad';
      }
      continue;
    }

    // - Long vowel letters (Mad Thabi'i / Mad Far'i):
    //   a) Alef (ا / ى) with no vowel/sukun preceded by a cluster with Fathah
    //   b) Waw (و) with no vowel (or sukun) preceded by a cluster with Dammah
    //   c) Ya (ي / ى) with no vowel (or sukun) preceded by a cluster with Kasrah
    const prev = i > 0 ? clusters[i - 1] : null;
    if (prev && !prev.isWhitespace) {
      const isSilentAlef =
        (c.base === 'ا' || c.base === 'ى') &&
        !hasAnyVowelOrSukun(c.marks) &&
        prev.marks.includes(FATHAH) &&
        !hasTanwin(prev.marks);

      const isMadWaw =
        c.base === 'و' &&
        (!hasAnyVowelOrSukun(c.marks) || hasSukun(c.marks) || c.marks.includes(MADDAH_ABOVE)) &&
        !hasShaddah(c.marks) &&
        prev.marks.includes(DAMMAH);

      const isMadYa =
        (c.base === 'ي' || c.base === 'ى') &&
        (!hasAnyVowelOrSukun(c.marks) || hasSukun(c.marks) || c.marks.includes(MADDAH_ABOVE)) &&
        !hasShaddah(c.marks) &&
        prev.marks.includes(KASRAH);

      if (isSilentAlef || isMadWaw || isMadYa) {
        if (!rules[i]) {
          rules[i] = 'mad';
        }
        // Highlight the preceding vowel-carrying letter if it isn't already assigned to another rule
        if (!rules[i - 1]) {
          rules[i - 1] = 'mad';
        }
      }
    }
  }

  // Merge adjacent clusters with the same rule to minimize DOM nodes and keep Arabic cursive shaping intact
  const merged: TajwidSegment[] = [];
  for (let i = 0; i < clusters.length; i++) {
    const rule = rules[i];
    const raw = clusters[i].raw;
    if (merged.length > 0 && merged[merged.length - 1].rule === rule) {
      merged[merged.length - 1].text += raw;
    } else {
      merged.push({ text: raw, rule });
    }
  }

  return merged;
}

interface TajwidArabicTextProps {
  text: string;
  enabled: boolean;
}

export const TajwidArabicText: React.FC<TajwidArabicTextProps> = React.memo(({ text, enabled }) => {
  const segments = useMemo(() => {
    if (!enabled) return null;
    return parseTajwidSegments(text);
  }, [text, enabled]);

  if (!enabled || !segments) {
    return <>{text}</>;
  }

  return (
    <>
      {segments.map((seg, idx) => {
        if (!seg.rule) {
          return <React.Fragment key={idx}>{seg.text}</React.Fragment>;
        }
        const meta = TAJWID_RULES[seg.rule];
        return (
          <span
            key={idx}
            data-tajwid-rule={seg.rule}
            className={`${meta.textColorClass} transition-colors duration-200`}
            title={`${meta.label} (${meta.colorName}): ${meta.shortDesc}`}
          >
            {seg.text}
          </span>
        );
      })}
    </>
  );
});

TajwidArabicText.displayName = 'TajwidArabicText';

interface TajwidLegendProps {
  compact?: boolean;
  className?: string;
}

export const TajwidLegend: React.FC<TajwidLegendProps> = ({ compact = false, className = '' }) => {
  const rulesList = Object.values(TAJWID_RULES);

  if (compact) {
    return (
      <div
        className={`flex flex-wrap items-center gap-1.5 ${className}`}
        aria-label="Petunjuk Kode Warna Tajwid"
      >
        {rulesList.map((rule) => (
          <span
            key={rule.key}
            title={`${rule.label} (${rule.colorName}): ${rule.shortDesc}`}
            className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-lg border text-[10px] font-semibold tracking-wide ${rule.badgeBgClass}`}
          >
            <span className={`w-2 h-2 rounded-full shrink-0 ${rule.dotColorClass}`} />
            <span>{rule.label}</span>
          </span>
        ))}
      </div>
    );
  }

  return (
    <div
      className={`rounded-xl bg-[#04120E]/80 border border-[#D4AF37]/20 p-3 space-y-2 ${className}`}
      aria-label="Panduan Kode Warna Tajwid"
    >
      <div className="flex items-center justify-between">
        <span className="text-[11px] font-bold uppercase tracking-wider text-[#D4AF37]">
          Panduan Kode Warna Tajwid
        </span>
        <span className="text-[10px] text-[#9BB5AC]">Arahkan/sentuh teks berwarna pada ayat</span>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
        {rulesList.map((rule) => (
          <div
            key={rule.key}
            className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-[#061A14]/90 border border-emerald-800/30"
          >
            <div className="flex items-center gap-2 min-w-0">
              <span className={`w-2.5 h-2.5 rounded-full shrink-0 ${rule.dotColorClass}`} />
              <div className="min-w-0">
                <p className={`text-xs font-bold leading-tight ${rule.textColorClass}`}>
                  {rule.label} <span className="text-[10px] font-normal opacity-80">({rule.colorName})</span>
                </p>
                <p className="text-[10px] text-[#9BB5AC] truncate">{rule.shortDesc}</p>
              </div>
            </div>
            <span
              dir="rtl"
              className={`font-arabic text-sm shrink-0 ${rule.textColorClass}`}
            >
              {rule.example}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
};
