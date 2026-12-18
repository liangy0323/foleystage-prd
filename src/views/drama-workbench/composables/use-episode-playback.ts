import type { Ref } from 'vue';
import { audioPlayer } from '@/composables';
import type { EpisodeWorkbenchState } from '@/types';

/**
 * 根据单集画本推进播放头，区分整集播放与定点试听的停止位置。
 */
export const useEpisodePlayback = (wbState: Ref<EpisodeWorkbenchState | null>) => {
  const playheadSec = ref(0);
  const isPlaying = ref(false);
  const playbackRate = ref(1);
  const playStopAtSec = ref<number | null>(null);

  // 只按读数刷新频率同步播放位置，避免逐帧更新整个画本。
  let playbackTimer: ReturnType<typeof setInterval> | undefined;
  let lastFrameTs = 0;
  const totalDurationSec = computed(() => {
    const lines = wbState.value?.lines ?? [];
    if (lines.length === 0) return 0;
    const last = lines[lines.length - 1];
    return last ? Number((last.startSec + last.durationSec + last.gapSec).toFixed(2)) : 0;
  });

  const playingLineId = computed(() => {
    if (!isPlaying.value || !wbState.value?.isParsed) return '';
    const hit = wbState.value.lines.find(
      (line) => playheadSec.value >= line.startSec && playheadSec.value < line.startSec + line.durationSec
    );
    return hit?.id ?? '';
  });

  const stopPlayback = (): void => {
    isPlaying.value = false;
    playStopAtSec.value = null;
    clearInterval(playbackTimer);
    playbackTimer = undefined;
  };

  const tickPlayback = (now: number): void => {
    if (!isPlaying.value) return;
    if (lastFrameTs === 0) lastFrameTs = now;
    const deltaSec = Math.min(0.1, (now - lastFrameTs) / 1000);
    lastFrameTs = now;

    const limit = playStopAtSec.value ?? totalDurationSec.value;
    const nextSec = playheadSec.value + deltaSec * playbackRate.value;

    if (nextSec >= limit) {
      playheadSec.value = playStopAtSec.value !== null ? limit : 0;
      stopPlayback();
      return;
    }

    playheadSec.value = nextSec;
  };

  const startPlayback = (fromSec?: number, stopAt?: number | null): void => {
    if (!wbState.value?.isParsed || totalDurationSec.value <= 0) return;
    audioPlayer.pause();
    if (fromSec !== undefined) {
      playheadSec.value = Math.min(totalDurationSec.value, Math.max(0, fromSec));
    } else if (playheadSec.value >= totalDurationSec.value - 0.1) {
      playheadSec.value = 0;
    }
    playStopAtSec.value = stopAt ?? null;
    isPlaying.value = true;
    lastFrameTs = performance.now();
    clearInterval(playbackTimer);
    playbackTimer = setInterval(() => tickPlayback(performance.now()), 80);
  };

  const handleTogglePlay = (): void => {
    if (isPlaying.value) {
      stopPlayback();
      return;
    }
    startPlayback(undefined, null);
  };

  const handleSeek = (seconds: number): void => {
    playheadSec.value = Math.min(totalDurationSec.value, Math.max(0, seconds));
    playStopAtSec.value = null;
  };

  const handleCyclePlaybackRate = (): void => {
    const steps = [1, 1.5, 2, 4];
    const idx = steps.indexOf(playbackRate.value);
    playbackRate.value = steps[(idx + 1) % steps.length] ?? 1;
  };

  onBeforeUnmount(stopPlayback);
  return {
    playheadSec,
    isPlaying,
    playbackRate,
    totalDurationSec,
    playingLineId,
    stopPlayback,
    startPlayback,
    handleTogglePlay,
    handleSeek,
    handleCyclePlaybackRate,
  };
};
