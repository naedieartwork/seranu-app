import React from 'react';
import { Play, Pause, X, Volume2, Loader2 } from 'lucide-react';
import { AudioPlayerState } from '../types/islamic';

interface MiniAudioPlayerProps {
  audioState: AudioPlayerState;
  onTogglePlayPause: () => void;
  onSeek: (ratio: number) => void;
  onClose: () => void;
}

function formatSeconds(sec: number): string {
  if (!sec || !isFinite(sec) || sec < 0) return '00:00';
  const mins = Math.floor(sec / 60);
  const secs = Math.floor(sec % 60);
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export const MiniAudioPlayer: React.FC<MiniAudioPlayerProps> = ({
  audioState,
  onTogglePlayPause,
  onSeek,
  onClose
}) => {
  if (!audioState.audioUrl) return null;

  return (
    <div className="fixed bottom-16 left-0 right-0 z-[45] px-3 sm:px-6 pointer-events-none">
      <div className="max-w-4xl mx-auto rounded-2xl bg-[#0D3226]/95 backdrop-blur-md border border-[#D4AF37]/45 shadow-2xl p-3 sm:p-3.5 pointer-events-auto">
        {/* Progress Slider Bar */}
        <div className="flex items-center gap-3 mb-2">
          <span className="text-[11px] font-mono-tabular text-[#B7C4BC] w-10">
            {formatSeconds(audioState.currentTime)}
          </span>
          <input
            type="range"
            min={0}
            max={100}
            value={Math.round(audioState.progress * 100) || 0}
            onChange={e => onSeek(Number(e.target.value) / 100)}
            aria-label="Geser posisi waktu murottal"
            className="flex-1 h-1.5 rounded-lg accent-[#D4AF37] bg-[#061A14] cursor-pointer"
          />
          <span className="text-[11px] font-mono-tabular text-[#B7C4BC] w-10 text-right">
            {formatSeconds(audioState.duration)}
          </span>
        </div>

        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-[#10362A] border border-[#D4AF37]/35 flex items-center justify-center text-[#D4AF37] shrink-0">
              <Volume2 className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="text-sm font-bold text-[#F7F4EB] truncate">
                  {audioState.surahNameLatin}
                  {audioState.ayatNomor ? ` · Ayat ${audioState.ayatNomor}` : ' · Full Surah'}
                </span>
                <span className="font-arabic text-base text-[#D4AF37] hidden sm:inline">
                  {audioState.surahNameArab}
                </span>
              </div>
              <div className="text-xs text-[#B7C4BC] truncate">
                {audioState.error ? (
                  <span className="text-amber-300">{audioState.error}</span>
                ) : (
                  <span>Streaming Murottal · {audioState.qariName}</span>
                )}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onTogglePlayPause}
              className="min-h-[42px] min-w-[42px] px-3.5 py-2 rounded-xl bg-[#D4AF37] text-[#061A14] font-semibold text-xs flex items-center justify-center gap-1.5 hover:bg-[#E5C76B] transition-colors cursor-pointer"
              title={audioState.isPlaying ? 'Jeda Audio' : 'Putar Audio'}
            >
              {audioState.isLoading ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : audioState.isPlaying ? (
                <>
                  <Pause className="w-4 h-4 fill-current" />
                  <span className="hidden sm:inline">Jeda</span>
                </>
              ) : (
                <>
                  <Play className="w-4 h-4 fill-current" />
                  <span className="hidden sm:inline">Putar</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={onClose}
              className="min-h-[42px] min-w-[42px] p-2 rounded-xl bg-[#10362A] border border-[#1B4A39] hover:border-[#D4AF37] text-[#EAE3D2] flex items-center justify-center transition-colors cursor-pointer"
              title="Tutup Pemutar Audio"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
