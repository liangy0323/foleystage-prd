<template>
  <section class="timeline-dock" aria-label="三轨可视化时间轴">
    <!-- 播控与混音控制条 -->
    <div class="timeline-dock__transport">
      <div class="timeline-dock__transport-left">
        <base-button
          variant="icon"
          size="sm"
          title="回到开头"
          aria-label="回到开头"
          :disabled="!props.isParsed"
          @click="emits('seek', 0)"
        >
          <base-icon icon="SkipBack" :size="15" aria-hidden="true" />
        </base-button>

        <button
          type="button"
          class="timeline-dock__play-btn"
          :disabled="!props.isParsed || props.totalDurationSec <= 0"
          :title="props.isPlaying ? '暂停 (Space)' : '从播放头试听 (Space)'"
          :aria-label="props.isPlaying ? '暂停' : '播放'"
          @click="emits('togglePlay')"
        >
          <base-icon :icon="props.isPlaying ? 'Pause' : 'Play'" :size="16" aria-hidden="true" />
        </button>

        <div class="timeline-dock__clock u-tabular">
          <span class="timeline-dock__clock-cur">{{ formatClockPrecise(props.playheadSec) }}</span>
          <span class="timeline-dock__clock-sep">/</span>
          <span class="timeline-dock__clock-total">{{ formatClockPrecise(props.totalDurationSec) }}</span>
        </div>

        <button
          type="button"
          class="timeline-dock__speed-btn u-tabular"
          :disabled="!props.isParsed"
          title="点击切换预览倍速"
          @click="emits('cyclePlaybackRate')"
        >
          {{ playbackRateLabel }}
        </button>

        <span v-if="activeCursorLine" class="timeline-dock__now-line">
          第 {{ activeCursorLine.order }} 句 · {{ getChar(activeCursorLine.speakerId)?.name ?? '角色' }} ·
          {{ activeCursorLine.emotion }}
        </span>
      </div>

      <div class="timeline-dock__transport-right">
        <label class="timeline-dock__duck-toggle">
          <base-icon icon="AudioLines" :size="14" class="timeline-dock__duck-icon" aria-hidden="true" />
          <span>BGM 闪避包络</span>
          <base-switch
            :model-value="props.showDuckingEnvelope"
            aria-label="切换 BGM 闪避包络"
            @update:model-value="emits('update:showDuckingEnvelope', $event)"
          />
        </label>

        <div class="timeline-dock__zoom">
          <base-button
            variant="icon"
            size="xs"
            title="缩小时间轴"
            aria-label="缩小时间轴"
            :disabled="zoom <= 1"
            @click="zoom = Math.max(1, Number((zoom - 0.5).toFixed(1)))"
          >
            <base-icon icon="ZoomOut" :size="14" aria-hidden="true" />
          </base-button>
          <div class="timeline-dock__zoom-slider">
            <base-slider v-model="zoom" :min="1" :max="3" :step="0.25" aria-label="时间轴缩放倍率" />
          </div>
          <base-button
            variant="icon"
            size="xs"
            title="放大时间轴"
            aria-label="放大时间轴"
            :disabled="zoom >= 3"
            @click="zoom = Math.min(3, Number((zoom + 0.5).toFixed(1)))"
          >
            <base-icon icon="ZoomIn" :size="14" aria-hidden="true" />
          </base-button>
        </div>
      </div>
    </div>

    <!-- 轨道主体 -->
    <div v-if="props.isParsed && props.lines.length > 0" class="timeline-dock__body">
      <!-- 左侧固定轨道头 -->
      <div class="timeline-dock__headers">
        <div class="timeline-dock__th timeline-dock__th--ruler">时间轴</div>

        <div
          class="timeline-dock__th timeline-dock__th--voice"
          :class="{ 'timeline-dock__th--muted': mutedTracks.voice }"
        >
          <base-icon icon="Mic" :size="14" aria-hidden="true" />
          <span>人声</span>
          <button
            type="button"
            class="timeline-dock__mute-btn"
            :title="mutedTracks.voice ? '取消人声静音' : '静音人声轨'"
            @click="handleToggleTrackMute('voice')"
          >
            <base-icon :icon="mutedTracks.voice ? 'VolumeX' : 'Volume2'" :size="13" aria-hidden="true" />
          </button>
        </div>

        <div class="timeline-dock__th timeline-dock__th--sfx" :class="{ 'timeline-dock__th--muted': mutedTracks.sfx }">
          <base-icon icon="AudioWaveform" :size="14" aria-hidden="true" />
          <span>音效</span>
          <button
            type="button"
            class="timeline-dock__mute-btn"
            :title="mutedTracks.sfx ? '取消音效静音' : '静音音效轨'"
            @click="handleToggleTrackMute('sfx')"
          >
            <base-icon :icon="mutedTracks.sfx ? 'VolumeX' : 'Volume2'" :size="13" aria-hidden="true" />
          </button>
        </div>

        <div class="timeline-dock__th timeline-dock__th--bgm" :class="{ 'timeline-dock__th--muted': mutedTracks.bgm }">
          <base-icon icon="Music" :size="14" aria-hidden="true" />
          <span>BGM</span>
          <button
            type="button"
            class="timeline-dock__mute-btn"
            :title="mutedTracks.bgm ? '取消 BGM 静音' : '静音 BGM 轨'"
            @click="handleToggleTrackMute('bgm')"
          >
            <base-icon :icon="mutedTracks.bgm ? 'VolumeX' : 'Volume2'" :size="13" aria-hidden="true" />
          </button>
        </div>
      </div>

      <!-- 右侧可缩放、可拖拽播放头的画布 -->
      <div ref="viewportRef" class="timeline-dock__viewport">
        <div
          ref="canvasRef"
          class="timeline-dock__canvas"
          :style="{ width: `${canvasWidthPx}px` }"
          @pointerdown="handleCanvasPointerDown"
        >
          <!-- 标尺轨 -->
          <div class="timeline-dock__lane timeline-dock__lane--ruler">
            <span
              v-for="tick in rulerTicks"
              :key="tick.sec"
              class="timeline-dock__tick u-tabular"
              :style="{ left: `${tick.leftPx}px` }"
            >
              {{ tick.label }}
            </span>
          </div>

          <!-- 人声轨 -->
          <div
            class="timeline-dock__lane timeline-dock__lane--voice"
            :class="{ 'timeline-dock__lane--muted': mutedTracks.voice }"
          >
            <button
              v-for="clip in voiceClips"
              :key="clip.line.id"
              type="button"
              class="timeline-dock__vclip"
              :class="{
                'timeline-dock__vclip--selected': props.selectedLineId === clip.line.id,
                'timeline-dock__vclip--flagged': clip.line.confidence !== undefined,
              }"
              :style="clip.style"
              :title="`第 ${clip.line.order} 句 · ${clip.charName} · ${clip.line.emotion} · ${clip.line.durationSec.toFixed(1)}s`"
              @pointerdown.stop
              @click.stop="emits('selectLineFromTimeline', clip.line.id)"
            >
              <span class="timeline-dock__vclip-wave" aria-hidden="true" />
              <span class="timeline-dock__vclip-label u-tabular">
                {{ clip.widthPx >= 76 ? `${clip.line.order} · ${clip.charName}` : clip.line.order }}
              </span>
            </button>
          </div>

          <!-- 音效与环境底噪轨 -->
          <div
            class="timeline-dock__lane timeline-dock__lane--sfx"
            :class="{ 'timeline-dock__lane--muted': mutedTracks.sfx }"
          >
            <button
              type="button"
              class="timeline-dock__ambient"
              :class="{ 'timeline-dock__ambient--off': !props.ambient.enabled }"
              :style="{ width: `${Math.max(120, canvasWidthPx - 8)}px` }"
              @pointerdown.stop
              @click.stop="emits('toggleAmbient')"
            >
              <base-icon :icon="props.ambient.icon" :size="13" aria-hidden="true" />
              <span>{{ props.ambient.name }}</span>
              <span class="timeline-dock__ambient-state">{{ props.ambient.enabled ? '已开启' : '已关闭' }}</span>
            </button>

            <button
              v-for="item in sfxClipPins"
              :key="item.pin.id"
              type="button"
              class="timeline-dock__sfx-chip"
              :style="{ left: `${item.leftPx}px` }"
              :title="`${item.pin.name} · 锚定第 ${item.lineOrder} 句 +${item.pin.offsetSec.toFixed(1)}s`"
              @pointerdown.stop
              @click.stop="emits('auditionSfx', item.lineId, item.pin.id)"
            >
              <base-icon :icon="item.pin.icon" :size="12" aria-hidden="true" />
              <span>{{ item.pin.name }}</span>
            </button>
          </div>

          <!-- BGM 与闪避包络轨 -->
          <div
            class="timeline-dock__lane timeline-dock__lane--bgm"
            :class="{ 'timeline-dock__lane--muted': mutedTracks.bgm }"
          >
            <div v-for="seg in bgmRenderSegments" :key="seg.id" class="timeline-dock__bgm-seg" :style="seg.style">
              <base-icon icon="Music" :size="13" aria-hidden="true" />
              <span>{{ seg.name }}</span>
            </div>

            <svg
              v-if="props.showDuckingEnvelope"
              class="timeline-dock__duck-svg"
              :viewBox="`0 0 ${canvasWidthPx} 24`"
              preserveAspectRatio="none"
              aria-hidden="true"
            >
              <path :d="duckingAreaPath" fill="var(--bg-ducking)" />
              <path :d="duckingStrokePath" fill="none" stroke="var(--color-warning)" stroke-width="1.6" />
            </svg>
          </div>

          <!-- 播放头游标 -->
          <div class="timeline-dock__playhead" :style="{ left: `${playheadLeftPx}px` }">
            <span class="timeline-dock__playhead-cap" aria-hidden="true" />
          </div>
        </div>
      </div>
    </div>

    <!-- 未拆本时的时间轴占位条 -->
    <div v-else class="timeline-dock__cold">
      <base-icon icon="AudioLines" :size="16" aria-hidden="true" />
      <span>完成上方「AI 一键拆解画本」后，人声波形、音效锚点与 BGM 自动闪避轨道将在此实时生成。</span>
    </div>
  </section>
</template>

<script setup lang="ts">
import { formatClock, formatClockPrecise } from '../../mock-episode-script';
import type { DramaCharacter, EpisodeAmbientTrack, EpisodeBgmSegment, ScriptLine, ScriptSfxPin } from '@/types';

/**
 * 父组件传入的展示与交互参数
 */
interface Props {
  /**
   * 正文是否已拆解为画本
   */
  isParsed: boolean;
  /**
   * 当前作品可用的角色列表
   */
  characters: readonly DramaCharacter[];
  /**
   * 按时间顺序排列的台词
   */
  lines: readonly ScriptLine[];
  /**
   * 整集共享的环境底噪
   */
  ambient: EpisodeAmbientTrack;
  /**
   * 随画本对齐的配乐分段
   */
  bgmSegments: readonly EpisodeBgmSegment[];
  /**
   * 当前选中的台词标识
   */
  selectedLineId: string;
  /**
   * 完整时间轴的秒数
   */
  totalDurationSec: number;
  /**
   * 播放头所在的秒数
   */
  playheadSec: number;
  /**
   * 是否正在播放
   */
  isPlaying: boolean;
  /**
   * 回放倍速
   */
  playbackRate: number;
  /**
   * 是否绘制配乐自动闪避包络
   */
  showDuckingEnvelope: boolean;
}

const props = defineProps<Props>();

/**
 * 对外通知的事件及参数顺序
 */
interface Emits {
  /**
   * 切换播放状态
   */
  togglePlay: [];
  /**
   * 跳转至指定秒数
   */
  seek: [seconds: number];
  /**
   * 轮换播放倍速
   */
  cyclePlaybackRate: [];
  /**
   * 向上同步是否绘制配乐自动闪避包络
   */
  'update:showDuckingEnvelope': [value: boolean];
  /**
   * 从音轨定位台词
   */
  selectLineFromTimeline: [lineId: string];
  /**
   * 试听音效
   */
  auditionSfx: [lineId: string, sfxId: string];
  /**
   * 切换环境声
   */
  toggleAmbient: [];
}

const emits = defineEmits<Emits>();

const viewportRef = useTemplateRef<HTMLDivElement>('viewportRef');
const canvasRef = useTemplateRef<HTMLDivElement>('canvasRef');

const viewportWidth = ref(960);
const zoom = ref(1);
const mutedTracks = reactive({
  voice: false,
  sfx: false,
  bgm: false,
});

let resizeObserver: ResizeObserver | undefined;
let isDraggingPlayhead = false;

const playbackRateLabel = computed(() =>
  props.playbackRate >= 4 ? `${props.playbackRate}× 速览` : `${props.playbackRate.toFixed(1)}×`
);

const characterMap = computed(() => {
  const map = new Map<string, DramaCharacter>();
  props.characters.forEach((char) => {
    map.set(char.id, char);
  });
  return map;
});

const activeCursorLine = computed(() => {
  if (!props.isParsed || props.lines.length === 0) return undefined;
  return (
    props.lines.find(
      (line) =>
        props.playheadSec >= line.startSec && props.playheadSec <= line.startSec + line.durationSec + line.gapSec
    ) ?? props.lines.find((line) => line.id === props.selectedLineId)
  );
});

const safeTotalSec = computed(() => Math.max(10, props.totalDurationSec));
const canvasWidthPx = computed(() => Math.max(600, Math.round(viewportWidth.value * zoom.value)));
const pxPerSec = computed(() => canvasWidthPx.value / safeTotalSec.value);
const playheadLeftPx = computed(() =>
  Math.min(canvasWidthPx.value - 2, Math.max(0, props.playheadSec * pxPerSec.value))
);

const rulerTicks = computed(() => {
  const stepSec = pxPerSec.value >= 16 ? 5 : pxPerSec.value >= 9 ? 10 : 20;
  const ticks: {
    /**
     * 该刻度距离音轨起点的秒数
     */
    sec: number;

    /**
     * 按当前缩放换算的水平像素偏移
     */
    leftPx: number;
    /**
     * 界面显示的短标签
     */
    label: string;
  }[] = [];
  for (let sec = 0; sec <= safeTotalSec.value; sec += stepSec) {
    ticks.push({
      sec,
      leftPx: sec * pxPerSec.value,
      label: formatClock(sec),
    });
  }
  return ticks;
});

const voiceClips = computed(() =>
  props.lines.map((line) => {
    const char = getChar(line.speakerId);
    const color = char?.color ?? 'var(--color-primary)';
    const widthPx = Math.max(20, line.durationSec * pxPerSec.value);
    return {
      line,
      charName: char?.name ?? '角色',
      widthPx,
      style: {
        left: `${line.startSec * pxPerSec.value}px`,
        width: `${widthPx}px`,
        backgroundColor: tint(color, 0.2),
        borderColor: tint(color, 0.72),
        color,
      },
    };
  })
);

const sfxClipPins = computed(() => {
  const result: {
    /**
     * 音效锚点绑定的台词标识
     */
    lineId: string;
    /**
     * 修改目标的台词序号
     */
    lineOrder: number;

    /**
     * 负责试听与定位的音效锚点
     */
    pin: ScriptSfxPin;

    /**
     * 按当前缩放换算的水平像素偏移
     */
    leftPx: number;
  }[] = [];
  props.lines.forEach((line) => {
    line.sfxPins.forEach((pin) => {
      const clampedSec = Math.min(safeTotalSec.value - 1, Math.max(0, line.startSec + pin.offsetSec));
      result.push({
        lineId: line.id,
        lineOrder: line.order,
        pin,
        leftPx: clampedSec * pxPerSec.value,
      });
    });
  });
  return result;
});

const bgmRenderSegments = computed(() => {
  return props.bgmSegments.map((seg) => {
    const startLine = props.lines.find((item) => item.order === seg.fromLineOrder) ?? props.lines[0];
    const endLine = seg.toLineOrder ? props.lines.find((item) => item.order === seg.toLineOrder) : undefined;
    const fromSec = startLine ? startLine.startSec : 0;
    const toSec = endLine ? endLine.startSec + endLine.durationSec + endLine.gapSec : safeTotalSec.value;
    const leftPx = fromSec * pxPerSec.value;
    const widthPx = Math.max(48, (toSec - fromSec) * pxPerSec.value - 4);
    return {
      id: seg.id,
      name: seg.name,
      style: {
        left: `${leftPx}px`,
        width: `${widthPx}px`,
        backgroundColor: tint(seg.color, 0.14),
        borderColor: tint(seg.color, 0.45),
        color: seg.color,
      },
    };
  });
});

const duckingGeometry = computed(() => {
  const width = canvasWidthPx.value;
  const upY = 4;
  const downY = 20;
  const intervals = props.lines
    .map((line) => [
      Math.max(0, line.startSec - 0.2),
      Math.min(safeTotalSec.value, line.startSec + line.durationSec + 0.25),
    ])
    .sort((a, b) => (a[0] ?? 0) - (b[0] ?? 0));

  const merged: [number, number][] = [];
  intervals.forEach(([start, end]) => {
    if (start === undefined || end === undefined) return;
    const prev = merged[merged.length - 1];
    if (prev && start <= prev[1]) {
      prev[1] = Math.max(prev[1], end);
    } else {
      merged.push([start, end]);
    }
  });

  let stroke = `M0,${upY}`;
  merged.forEach(([start, end]) => {
    const x1 = (start * pxPerSec.value).toFixed(1);
    const x2 = (Math.min(end, start + 0.2) * pxPerSec.value).toFixed(1);
    const x3 = (Math.max(start, end - 0.2) * pxPerSec.value).toFixed(1);
    const x4 = (end * pxPerSec.value).toFixed(1);
    stroke += ` L${x1},${upY} L${x2},${downY} L${x3},${downY} L${x4},${upY}`;
  });
  stroke += ` L${width},${upY}`;

  return {
    stroke,
    area: `${stroke} L${width},24 L0,24 Z`,
  };
});

const duckingStrokePath = computed(() => duckingGeometry.value.stroke);
const duckingAreaPath = computed(() => duckingGeometry.value.area);

const handleToggleTrackMute = (track: 'voice' | 'sfx' | 'bgm'): void => {
  mutedTracks[track] = !mutedTracks[track];
};

const getChar = (id: string): DramaCharacter | undefined => characterMap.value.get(id);

const tint = (color: string, alpha: number): string => `color-mix(in srgb, ${color} ${alpha * 100}%, transparent)`;

const seekFromClientX = (clientX: number): void => {
  const el = canvasRef.value;
  if (!el || !props.isParsed) return;
  const rect = el.getBoundingClientRect();
  const ratio = Math.min(1, Math.max(0, (clientX - rect.left) / rect.width));
  emits('seek', Number((ratio * safeTotalSec.value).toFixed(2)));
};

const handleWindowPointerMove = (event: PointerEvent): void => {
  if (!isDraggingPlayhead) return;
  seekFromClientX(event.clientX);
};

const handleWindowPointerUp = (): void => {
  if (!isDraggingPlayhead) return;
  isDraggingPlayhead = false;
  window.removeEventListener('pointermove', handleWindowPointerMove);
  window.removeEventListener('pointerup', handleWindowPointerUp);
};

const handleCanvasPointerDown = (event: PointerEvent): void => {
  if (!props.isParsed) return;
  isDraggingPlayhead = true;
  seekFromClientX(event.clientX);
  window.addEventListener('pointermove', handleWindowPointerMove);
  window.addEventListener('pointerup', handleWindowPointerUp);
};

const measureViewport = (): void => {
  if (viewportRef.value) {
    viewportWidth.value = Math.max(560, viewportRef.value.clientWidth - 2);
  }
};

watch(
  () => props.isParsed,
  () => {
    void nextTick(measureViewport);
  }
);

onMounted(() => {
  measureViewport();
  if (typeof ResizeObserver !== 'undefined' && viewportRef.value) {
    resizeObserver = new ResizeObserver(measureViewport);
    resizeObserver.observe(viewportRef.value);
  }
});

onBeforeUnmount(() => {
  resizeObserver?.disconnect();
  window.removeEventListener('pointermove', handleWindowPointerMove);
  window.removeEventListener('pointerup', handleWindowPointerUp);
});
</script>

<style lang="scss" src="./index.scss" scoped></style>
