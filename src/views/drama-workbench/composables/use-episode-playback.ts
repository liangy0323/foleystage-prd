import type { Ref } from 'vue';
import { audioPlayer } from '@/composables';
import { auditionRanges } from '@/engine/episode-production';
import type { AuditionMode, EpisodeWorkbenchState } from '@/types';

/**
 * 根据单集画本推进播放头，区分整集播放与定点试听的停止位置。
 */
export const useEpisodePlayback = (wbState: Ref<EpisodeWorkbenchState | null>) => {
  const voiceLevel = ref(1);
  const speech = typeof window === 'undefined' ? undefined : window.speechSynthesis;
  const localVoice = shallowRef<SpeechSynthesisVoice>();
  const updateVoices = () => {
    localVoice.value = speech?.getVoices().find((voice) => voice.localService && /^zh[-_](CN|Hans)/i.test(voice.lang));
  };
  let reading: SpeechSynthesisUtterance | undefined;
  let deadline = 0;
  const cancelReading = () => {
    if (!reading) return;
    reading = undefined;
    speech?.cancel();
  };
  // 只使用系统本机中文语音，禁止回落到联网朗读。
  const readRange = (id: string) => {
    cancelReading();
    const line = wbState.value?.lines.find((item) => item.id === id);
    if (!speech || !localVoice.value || !line?.text.trim() || !voiceLevel.value) return;
    const utterance = new SpeechSynthesisUtterance(line.text);
    utterance.lang = localVoice.value.lang;
    utterance.voice = localVoice.value;
    utterance.rate = Math.min(4, playbackRate.value * line.speed);
    utterance.volume = Math.min(1, voiceLevel.value * (line.volume ?? 1));
    utterance.onend = utterance.onerror = () => {
      if (reading === utterance) reading = undefined;
    };
    reading = utterance;
    deadline = performance.now() + Math.max(4000, (line.durationSec * 2100) / playbackRate.value);
    speech.speak(utterance);
  };
  onMounted(() => {
    updateVoices();
    speech?.addEventListener('voiceschanged', updateVoices);
  });
  onBeforeUnmount(() => speech?.removeEventListener('voiceschanged', updateVoices));
  watch(voiceLevel, (level) => {
    if (!level) cancelReading();
  });
  const auditionId = ref('');
  const auditionMode = ref<AuditionMode>('single');
  const loopAudition = ref(false);
  let ranges: ReturnType<typeof auditionRanges> = [];
  let cursor = 0;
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
    cancelReading();
    auditionId.value = '';
    ranges = [];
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
      if (ranges.length) {
        if (reading && now < deadline) return;
        cursor++;
        if (cursor === ranges.length && loopAudition.value) cursor = 0;
        const next = ranges[cursor];
        if (next) {
          playheadSec.value = next.start;
          playStopAtSec.value = next.end;
          readRange(next.id);
          return;
        }
      }
      playheadSec.value = playStopAtSec.value !== null ? limit : 0;
      stopPlayback();
      return;
    }

    playheadSec.value = nextSec;
  };

  const startPlayback = (fromSec?: number, stopAt?: number | null): void => {
    if (!wbState.value?.isParsed || totalDurationSec.value <= 0) return;
    stopPlayback();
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

  const audition = (id: string, mode: AuditionMode): boolean => {
    const sequence = auditionRanges(wbState.value?.lines ?? [], id, mode);
    if (!sequence.length) return false;
    startPlayback(sequence[0].start, sequence[0].end);
    auditionId.value = id;
    ranges = sequence;
    readRange(sequence[0].id);
    cursor = 0;
    return true;
  };

  const handleTogglePlay = (): void => {
    if (isPlaying.value) {
      stopPlayback();
      return;
    }
    startPlayback(undefined, null);
  };

  const handleSeek = (seconds: number): void => {
    cancelReading();
    ranges = [];
    auditionId.value = '';
    playheadSec.value = Math.min(totalDurationSec.value, Math.max(0, seconds));
    playStopAtSec.value = null;
  };

  const handleCyclePlaybackRate = (): void => {
    const steps = [1, 1.5, 2, 4];
    const idx = steps.indexOf(playbackRate.value);
    playbackRate.value = steps[(idx + 1) % steps.length] ?? 1;
  };

  // 调速、切换 Take 或删除末句后，不能继续指向已经不存在的时间。
  watch(totalDurationSec, (duration) => {
    if (playheadSec.value > duration) {
      stopPlayback();
      playheadSec.value = duration;
    } else if (playStopAtSec.value !== null) {
      playStopAtSec.value = Math.min(playStopAtSec.value, duration);
    }
  });

  watch([auditionMode, totalDurationSec], () => {
    if (auditionId.value) stopPlayback();
  });

  onBeforeUnmount(stopPlayback);
  return {
    localVoice,
    voiceLevel,
    auditionId,
    auditionMode,
    loopAudition,
    audition,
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
