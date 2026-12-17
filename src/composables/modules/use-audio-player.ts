import type { AudioPlayerTrack } from '@/types';

const currentTrack = shallowRef<AudioPlayerTrack | null>(null);
const isPlaying = ref(false);
const currentTime = ref(0);
const duration = ref(0);
const volume = ref(0.85);
const isMuted = ref(false);

let audioEl: HTMLAudioElement | null = null;
let audioCtx: AudioContext | null = null;
let analyser: AnalyserNode | null = null;
let mediaSource: MediaElementAudioSourceNode | null = null;
let mockTimer: ReturnType<typeof setInterval> | undefined;

const clearMockTimer = (): void => {
  if (mockTimer !== undefined) {
    clearInterval(mockTimer);
    mockTimer = undefined;
  }
};

const disposeAudioGraph = (): void => {
  try {
    mediaSource?.disconnect();
    analyser?.disconnect();
  } catch {
    // 节点已断开时安全忽略
  }
  mediaSource = null;
  analyser = null;
  if (audioEl) {
    audioEl.pause();
    audioEl.src = '';
    audioEl = null;
  }
};

const ensureAudioAnalyser = (el: HTMLAudioElement): void => {
  if (typeof window === 'undefined' || typeof window.AudioContext === 'undefined') return;
  if (!audioCtx) {
    audioCtx = new window.AudioContext();
  }
  if (audioCtx.state === 'suspended') {
    void audioCtx.resume();
  }
  analyser = audioCtx.createAnalyser();
  analyser.fftSize = 64;
  analyser.smoothingTimeConstant = 0.78;
  mediaSource = audioCtx.createMediaElementSource(el);
  mediaSource.connect(analyser);
  analyser.connect(audioCtx.destination);
};

const startMockTicker = (): void => {
  clearMockTimer();
  mockTimer = setInterval(() => {
    if (!isPlaying.value || !currentTrack.value) return;
    const next = Number((currentTime.value + 0.05).toFixed(2));
    if (next >= duration.value) {
      currentTime.value = duration.value;
      isPlaying.value = false;
      clearMockTimer();
      return;
    }
    currentTime.value = next;
  }, 50);
};

const syncVolume = (): void => {
  if (!audioEl) return;
  audioEl.muted = isMuted.value;
  audioEl.volume = Math.min(1, Math.max(0, volume.value));
};

const playTrack = (track: AudioPlayerTrack): void => {
  if (currentTrack.value?.id === track.id) {
    if (isPlaying.value) {
      pause();
      return;
    }
    if (currentTime.value >= duration.value) {
      currentTime.value = 0;
    }
    resume();
    return;
  }

  clearMockTimer();
  disposeAudioGraph();

  currentTrack.value = { ...track };
  currentTime.value = 0;
  duration.value = Math.max(1, track.duration || 12);
  isPlaying.value = true;

  if (track.audioUrl && typeof Audio !== 'undefined') {
    const el = new Audio(track.audioUrl);
    el.crossOrigin = 'anonymous';
    audioEl = el;
    syncVolume();
    ensureAudioAnalyser(el);

    el.addEventListener('loadedmetadata', () => {
      if (Number.isFinite(el.duration) && el.duration > 0) {
        duration.value = el.duration;
      }
    });
    el.addEventListener('timeupdate', () => {
      currentTime.value = el.currentTime;
    });
    el.addEventListener('ended', () => {
      isPlaying.value = false;
      currentTime.value = duration.value;
    });
    void el.play().catch(() => {
      isPlaying.value = false;
    });
    return;
  }

  startMockTicker();
};

const resume = (): void => {
  if (!currentTrack.value) return;
  isPlaying.value = true;
  if (audioEl) {
    if (audioCtx?.state === 'suspended') {
      void audioCtx.resume();
    }
    if (currentTime.value >= duration.value) {
      audioEl.currentTime = 0;
      currentTime.value = 0;
    }
    void audioEl.play().catch(() => {
      isPlaying.value = false;
    });
    return;
  }
  startMockTicker();
};

const pause = (): void => {
  isPlaying.value = false;
  clearMockTimer();
  audioEl?.pause();
};

const togglePlay = (): void => {
  if (!currentTrack.value) return;
  if (isPlaying.value) {
    pause();
    return;
  }
  if (currentTime.value >= duration.value) {
    currentTime.value = 0;
  }
  resume();
};

const seek = (seconds: number): void => {
  if (!currentTrack.value) return;
  const clamped = Math.min(duration.value, Math.max(0, seconds));
  currentTime.value = clamped;
  if (audioEl) {
    audioEl.currentTime = clamped;
  }
};

const setVolume = (nextVolume: number): void => {
  volume.value = Math.min(1, Math.max(0, nextVolume));
  if (volume.value > 0 && isMuted.value) {
    isMuted.value = false;
  }
  syncVolume();
};

const toggleMute = (): void => {
  isMuted.value = !isMuted.value;
  syncVolume();
};

const closePlayer = (): void => {
  pause();
  disposeAudioGraph();
  currentTrack.value = null;
  currentTime.value = 0;
  duration.value = 0;
};

/**
 * 读取实时音频频谱数据（真实音频模式返回 true；原型预览无音频文件时返回 false 以便渲染平滑语音模拟频谱）
 */
const readFrequencyData = (target: Uint8Array<ArrayBuffer>): boolean => {
  if (!analyser || !audioEl) return false;
  analyser.getByteFrequencyData(target);
  return true;
};

/**
 * 全局音频播放器控制器（供音色试听、台词预览、全集回放复用）
 */
export const audioPlayer = {
  playTrack,
  togglePlay,
  pause,
  seek,
  setVolume,
  toggleMute,
  closePlayer,
  readFrequencyData,
  isTrackActive: (id: string): boolean => currentTrack.value?.id === id,
  isTrackPlaying: (id: string): boolean => currentTrack.value?.id === id && isPlaying.value,
};

export const useAudioPlayer = () => ({
  currentTrack: readonly(currentTrack),
  isPlaying: readonly(isPlaying),
  currentTime: readonly(currentTime),
  duration: readonly(duration),
  volume: readonly(volume),
  isMuted: readonly(isMuted),
  ...audioPlayer,
});
