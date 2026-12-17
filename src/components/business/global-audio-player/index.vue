<template>
  <teleport to="body">
    <transition name="player-slide">
      <aside
        v-if="currentTrack"
        class="global-audio-player"
        :class="{ 'is-playing': isPlaying }"
        role="region"
        aria-label="全局音频试听播放器"
        @click.stop
      >
        <canvas ref="canvasRef" class="global-audio-player__visualizer" aria-hidden="true" />

        <div class="global-audio-player__content">
          <button
            type="button"
            class="audio-disc"
            :class="{ 'is-playing': isPlaying }"
            :aria-label="isPlaying ? '暂停播放' : '继续播放'"
            :title="isPlaying ? '暂停' : '播放'"
            @click="togglePlay"
          >
            <img
              v-if="currentTrack.coverUrl && !coverFailed"
              :src="currentTrack.coverUrl"
              alt=""
              class="audio-disc__img"
              draggable="false"
              @error="coverFailed = true"
            />
            <svg v-else class="audio-disc__vinyl" viewBox="0 0 64 64" fill="none" aria-hidden="true">
              <circle cx="32" cy="32" r="31" fill="#141414" />
              <circle cx="32" cy="32" r="26" stroke="rgb(255 255 255 / 7%)" stroke-width="1" />
              <circle cx="32" cy="32" r="21" stroke="rgb(255 255 255 / 6%)" stroke-width="1" />
              <circle cx="32" cy="32" r="16" stroke="rgb(255 255 255 / 5%)" stroke-width="1" />
              <path
                d="M12 22A22 22 0 0 1 25 11"
                stroke="rgb(255 255 255 / 18%)"
                stroke-width="2"
                stroke-linecap="round"
              />
              <path
                d="M52 42A22 22 0 0 1 39 53"
                stroke="rgb(255 255 255 / 14%)"
                stroke-width="2"
                stroke-linecap="round"
              />
              <circle cx="32" cy="32" r="10" fill="#232323" stroke="rgb(45 212 191 / 45%)" stroke-width="1.4" />
              <circle cx="32" cy="32" r="3.4" fill="#2dd4bf" />
            </svg>

            <span class="audio-disc__mask" aria-hidden="true">
              <base-icon :icon="isPlaying ? 'Pause' : 'Play'" :size="18" />
            </span>
          </button>

          <div class="audio-meta">
            <div class="audio-meta__head">
              <strong class="audio-meta__title" :title="currentTrack.title">{{ currentTrack.title }}</strong>
              <span class="audio-meta__time u-tabular">{{ formatTime(currentTime) }} / {{ formatTime(duration) }}</span>
            </div>

            <div
              ref="progressTrackRef"
              class="audio-progress"
              role="slider"
              tabindex="0"
              aria-label="播放进度"
              :aria-valuemin="0"
              :aria-valuemax="Math.round(duration)"
              :aria-valuenow="Math.round(currentTime)"
              @pointerdown="handleProgressPointerDown"
              @keydown="handleProgressKeydown"
            >
              <div class="audio-progress__rail">
                <div class="audio-progress__fill" :style="{ width: `${progressPercent}%` }" />
              </div>
              <span class="audio-progress__thumb" :style="{ left: `${progressPercent}%` }" />
            </div>

            <div v-if="currentTrack.subtitle || currentTrack.badge" class="audio-meta__sub">
              <span v-if="currentTrack.badge" class="audio-meta__badge">{{ currentTrack.badge }}</span>
              <span v-if="currentTrack.subtitle" class="audio-meta__desc" :title="currentTrack.subtitle">
                {{ currentTrack.subtitle }}
              </span>
            </div>
          </div>

          <div class="audio-actions">
            <base-button
              variant="icon"
              size="xs"
              :aria-label="isMuted ? '取消静音' : '静音'"
              :title="isMuted ? '取消静音' : '静音'"
              @click="toggleMute"
            >
              <base-icon :icon="isMuted ? 'VolumeX' : 'Volume2'" :size="14" aria-hidden="true" />
            </base-button>
            <base-button variant="icon" size="xs" aria-label="关闭播放器" title="关闭播放器" @click="closePlayer">
              <base-icon icon="X" :size="15" aria-hidden="true" />
            </base-button>
          </div>
        </div>
      </aside>
    </transition>
  </teleport>
</template>

<script setup lang="ts">
import { useAudioPlayer } from '@/composables';

const {
  currentTrack,
  isPlaying,
  currentTime,
  duration,
  isMuted,
  togglePlay,
  seek,
  toggleMute,
  closePlayer,
  readFrequencyData,
} = useAudioPlayer();

const canvasRef = useTemplateRef<HTMLCanvasElement>('canvasRef');
const progressTrackRef = useTemplateRef<HTMLDivElement>('progressTrackRef');
const coverFailed = ref(false);

const BAR_COUNT = 28;
const realFreqBuffer = new Uint8Array(new ArrayBuffer(32));
const smoothLevels = new Float32Array(BAR_COUNT);
let rafId = 0;
let isSeeking = false;

const progressPercent = computed(() => {
  if (duration.value <= 0) return 0;
  return Math.min(100, Math.max(0, (currentTime.value / duration.value) * 100));
});

const formatTime = (seconds: number): string => {
  const total = Math.max(0, Math.floor(seconds));
  const mins = Math.floor(total / 60);
  const secs = total % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
};

const seekByClientX = (clientX: number): void => {
  const track = progressTrackRef.value;
  if (!track || duration.value <= 0) return;
  const rect = track.getBoundingClientRect();
  if (rect.width <= 0) return;
  const ratio = Math.min(1, Math.max(0, (clientX - rect.left) / rect.width));
  seek(ratio * duration.value);
};

const handleDocumentPointerMove = (event: PointerEvent): void => {
  if (!isSeeking) return;
  seekByClientX(event.clientX);
};

const handleDocumentPointerUp = (): void => {
  if (!isSeeking) return;
  isSeeking = false;
  window.removeEventListener('pointermove', handleDocumentPointerMove);
  window.removeEventListener('pointerup', handleDocumentPointerUp);
};

const handleProgressPointerDown = (event: PointerEvent): void => {
  isSeeking = true;
  seekByClientX(event.clientX);
  window.addEventListener('pointermove', handleDocumentPointerMove);
  window.addEventListener('pointerup', handleDocumentPointerUp);
};

const handleProgressKeydown = (event: KeyboardEvent): void => {
  if (event.key === 'ArrowRight') {
    event.preventDefault();
    seek(currentTime.value + 2);
  } else if (event.key === 'ArrowLeft') {
    event.preventDefault();
    seek(currentTime.value - 2);
  }
};

const drawVisualizer = (timestamp: number): void => {
  const canvas = canvasRef.value;
  if (!canvas || !currentTrack.value) {
    rafId = 0;
    return;
  }

  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const targetWidth = Math.max(1, Math.round(canvas.clientWidth * dpr));
  const targetHeight = Math.max(1, Math.round(canvas.clientHeight * dpr));
  if (canvas.width !== targetWidth || canvas.height !== targetHeight) {
    canvas.width = targetWidth;
    canvas.height = targetHeight;
  }

  const ctx = canvas.getContext('2d');
  if (!ctx) {
    rafId = 0;
    return;
  }

  ctx.clearRect(0, 0, canvas.width, canvas.height);

  const hasRealAudio = isPlaying.value && readFrequencyData(realFreqBuffer);
  const phase = timestamp * 0.0042;
  const speechEnvelope = 0.55 + 0.45 * Math.sin(phase * 0.7) * Math.cos(phase * 0.31);
  let energy = 0;

  const gap = 3 * dpr;
  const barWidth = Math.max(2 * dpr, (canvas.width - gap * (BAR_COUNT - 1)) / BAR_COUNT);
  const radius = Math.min(barWidth / 2, 2.5 * dpr);

  for (let i = 0; i < BAR_COUNT; i += 1) {
    let target = 0;
    if (isPlaying.value) {
      if (hasRealAudio) {
        const bin = Math.min(realFreqBuffer.length - 1, Math.floor((i / BAR_COUNT) * realFreqBuffer.length));
        target = realFreqBuffer[bin] / 255;
      } else {
        const centerWeight = 1 - Math.abs((i / (BAR_COUNT - 1)) * 2 - 1) * 0.45;
        const harmonic =
          0.42 + 0.32 * Math.sin(phase * 1.4 + i * 0.55) + 0.26 * Math.cos(phase * 2.15 - i * 0.92) * speechEnvelope;
        target = Math.min(0.95, Math.max(0.08, harmonic * centerWeight));
      }
    }

    const lerpRate = target > smoothLevels[i] ? 0.28 : 0.14;
    smoothLevels[i] += (target - smoothLevels[i]) * lerpRate;
    const level = smoothLevels[i];
    energy += level;

    if (level > 0.015) {
      const h = Math.max(2 * dpr, level * canvas.height * 0.86);
      const x = i * (barWidth + gap);
      const y = canvas.height - h;
      const alpha = (0.14 + level * 0.34).toFixed(2);
      ctx.fillStyle = `rgb(45 212 191 / ${alpha})`;
      ctx.beginPath();
      ctx.roundRect(x, y, barWidth, h, [radius, radius, 0, 0]);
      ctx.fill();
    }
  }

  if (isPlaying.value || energy > 0.08) {
    rafId = requestAnimationFrame(drawVisualizer);
  } else {
    rafId = 0;
  }
};

const ensureVisualizerRunning = (): void => {
  if (rafId === 0 && currentTrack.value) {
    rafId = requestAnimationFrame(drawVisualizer);
  }
};

watch(
  () => currentTrack.value?.id,
  () => {
    coverFailed.value = false;
    void nextTick(ensureVisualizerRunning);
  }
);

watch(isPlaying, (playing) => {
  if (playing) {
    void nextTick(ensureVisualizerRunning);
  }
});

onBeforeUnmount(() => {
  cancelAnimationFrame(rafId);
  rafId = 0;
  handleDocumentPointerUp();
});
</script>

<style lang="scss" src="./index.scss" scoped></style>
