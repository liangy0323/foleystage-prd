<template>
  <section
    ref="dock"
    class="timeline-dock"
    :class="{ 'timeline-dock--compact': collapsed || !props.isParsed }"
    :style="{ '--dock-height': dockHeight + 'px' }"
    aria-label="三轨可视化时间轴"
  >
    <div
      v-if="props.isParsed && !collapsed"
      class="timeline-dock__resize"
      role="separator"
      aria-orientation="horizontal"
      tabindex="0"
      aria-label="调整时间轴高度"
      title="上下拖动调整时间轴高度，双击恢复"
      :aria-valuenow="dockHeight"
      :aria-valuemin="minimumHeight"
      :aria-valuemax="maxHeight"
      @pointerdown="handleResizeStart"
      @pointermove="handleResizeMove"
      @dblclick="preferredHeight = 264"
      @keydown.up.prevent="preferredHeight = Math.min(maxHeight, dockHeight + 12)"
      @keydown.down.prevent="preferredHeight = Math.max(minimumHeight, dockHeight - 12)"
    />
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
        <label class="timeline-dock__duck-toggle" title="BGM 闪避包络">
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
        <base-button
          v-if="props.isParsed"
          variant="icon"
          size="xs"
          :title="collapsed ? '展开时间轴' : '收起时间轴'"
          :aria-label="collapsed ? '展开时间轴' : '收起时间轴'"
          :aria-expanded="!collapsed"
          @click="collapsed = !collapsed"
        >
          <base-icon icon="ChevronDown" :size="16" :class="{ 'timeline-dock__expand': collapsed }" />
        </base-button>
      </div>
    </div>

    <div v-if="props.isParsed && props.lines.length" v-show="!collapsed" class="timeline-dock__body">
      <div class="timeline-dock__headers">
        <div class="timeline-dock__th timeline-dock__th--ruler">音轨</div>
        <div
          v-for="track in tracks"
          :key="track.key"
          class="timeline-dock__th"
          :class="{ 'timeline-dock__th--muted': isMuted(track.key) }"
          :data-track="track.key"
        >
          <div class="timeline-dock__channel">
            <base-icon :icon="track.icon" :size="14" aria-hidden="true" />
            <span>{{ track.name }}</span>
            <button
              type="button"
              class="timeline-dock__solo"
              :aria-pressed="solo === track.key"
              :title="'独奏' + track.name"
              :aria-label="'独奏' + track.name"
              @click="handleSolo(track.key)"
            >
              S
            </button>
            <button
              type="button"
              class="timeline-dock__mute-btn"
              :aria-label="'静音' + track.name + '轨'"
              :aria-pressed="isMuted(track.key)"
              :title="(isMuted(track.key) ? '取消静音' : '静音') + track.name + '轨'"
              @click="handleMute(track.key)"
            >
              <base-icon :icon="isMuted(track.key) ? 'VolumeX' : 'Volume2'" :size="14" aria-hidden="true" />
            </button>
          </div>
          <div class="timeline-dock__level" :title="track.name + '音量 ' + levels[track.key] + '%'">
            <input
              v-model.number="levels[track.key]"
              type="range"
              min="0"
              max="100"
              :aria-label="track.name + '轨音量'"
            />
            <span class="u-tabular">{{ levels[track.key] }}%</span>
          </div>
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
          <div
            class="timeline-dock__lane timeline-dock__lane--ruler"
            :style="{ '--tick-step': (rulerStep * pxPerSec) / 5 + 'px' }"
            role="slider"
            tabindex="0"
            aria-label="播放位置"
            aria-valuemin="0"
            :aria-valuemax="props.totalDurationSec"
            :aria-valuenow="Number(props.playheadSec.toFixed(2))"
            @keydown.left.prevent="emits('seek', props.playheadSec - 0.1)"
            @keydown.right.prevent="emits('seek', props.playheadSec + 0.1)"
            @keydown.home.prevent="emits('seek', 0)"
            @keydown.end.prevent="emits('seek', props.totalDurationSec)"
          >
            <span
              v-for="tick in rulerTicks"
              :key="tick.sec"
              class="timeline-dock__tick u-tabular"
              :style="{ left: tick.leftPx + 'px' }"
              >{{ tick.label }}</span
            >
            <span class="timeline-dock__end u-tabular">{{ formatClockPrecise(props.totalDurationSec) }}</span>
          </div>

          <!-- 人声轨 -->
          <div
            class="timeline-dock__lane timeline-dock__lane--voice"
            :class="{ 'timeline-dock__lane--muted': isMuted('voice') }"
            :style="{ '--wave-level': levels.voice / 100 }"
          >
            <button
              v-for="clip in voiceClips"
              :key="clip.line.id"
              type="button"
              class="timeline-dock__vclip"
              :aria-label="'第 ' + clip.line.order + ' 句 · ' + clip.charName"
              :aria-pressed="props.selectedLineId === clip.line.id"
              :class="{
                'timeline-dock__vclip--selected': props.selectedLineId === clip.line.id,
                'timeline-dock__vclip--flagged': clip.line.confidence !== undefined,
              }"
              :style="clip.style"
              :title="`第 ${clip.line.order} 句 · ${clip.charName} · ${clip.line.emotion} · ${clip.line.durationSec.toFixed(1)}s`"
              @pointerdown.stop
              @click.stop="emits('selectLineFromTimeline', clip.line.id)"
            >
              <clip-wave
                kind="voice"
                class="timeline-dock__vclip-wave"
                :seed="clip.line.text"
                :duration="clip.line.baseDurationSec"
                :width="clip.widthPx"
                :style="{ '--wave-level': (levels.voice / 100) * (clip.line.volume ?? 1) }"
              />
              <span
                v-if="clip.widthPx >= 17"
                class="timeline-dock__vclip-label u-tabular"
                :class="{ 'timeline-dock__vclip-label--short': clip.widthPx < 38 }"
              >
                {{ clip.widthPx >= 84 ? `${clip.line.order} · ${clip.charName}` : clip.line.order }}
              </span>
            </button>
          </div>

          <!-- 音效与环境底噪轨 -->
          <div
            class="timeline-dock__lane timeline-dock__lane--sfx"
            :class="{ 'timeline-dock__lane--muted': isMuted('sfx') }"
            :style="{ '--wave-level': levels.sfx / 100 }"
          >
            <button
              type="button"
              class="timeline-dock__ambient"
              :class="{ 'timeline-dock__ambient--off': !props.ambient.enabled }"
              :title="props.ambient.name + (props.ambient.enabled ? ' · 点击关闭' : ' · 点击开启')"
              @pointerdown.stop
              @click.stop="emits('toggleAmbient')"
            >
              <clip-wave kind="sfx" :width="canvasWidthPx" :duration="safeTotalSec" :seed="props.ambient.id" />
              <span class="timeline-dock__ambient-state"
                ><base-icon :icon="props.ambient.icon" :size="13" aria-hidden="true" /> {{ props.ambient.name }} ·
                {{ props.ambient.enabled ? '已开启' : '已关闭' }}</span
              >
            </button>

            <button
              v-for="item in sfxClipPins"
              :key="item.pin.id"
              type="button"
              class="timeline-dock__sfx-chip"
              :aria-label="item.pin.name"
              :style="{ left: item.leftPx + 'px', maxWidth: item.widthPx + 'px' }"
              :title="`${item.pin.name} · 锚定第 ${item.lineOrder} 句 +${item.pin.offsetSec.toFixed(1)}s`"
              @pointerdown.stop
              @click.stop="emits('auditionSfx', item.lineId, item.pin.id)"
            >
              <base-icon :icon="item.pin.icon" :size="12" aria-hidden="true" />
              <span v-if="item.widthPx >= 56">{{ item.pin.name }}</span>
            </button>
          </div>

          <!-- BGM 与闪避包络轨 -->
          <div
            class="timeline-dock__lane timeline-dock__lane--bgm"
            :class="{ 'timeline-dock__lane--muted': isMuted('bgm') }"
            :style="{ '--wave-level': levels.bgm / 100 }"
          >
            <button
              v-for="seg in bgmRenderSegments"
              :key="seg.id"
              type="button"
              class="timeline-dock__bgm-seg"
              :style="seg.style"
              :title="`${seg.name}（${seg.mood}）· 点击从本地素材库更换背景音乐`"
              @pointerdown.stop
              @click.stop="emits('pickBgm', seg.id)"
            >
              <clip-wave kind="bgm" :seed="seg.id" :width="seg.widthPx" :duration="seg.duration" />
              <span class="timeline-dock__bgm-name"
                ><base-icon icon="Music" :size="12" aria-hidden="true" />{{ seg.name }}</span
              >
            </button>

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
          <div
            class="timeline-dock__playhead"
            :class="{ 'timeline-dock__playhead--running': props.isPlaying }"
            :style="{ left: `${playheadLeftPx}px` }"
          >
            <span class="timeline-dock__playhead-cap" aria-hidden="true" />
          </div>
        </div>
      </div>
    </div>

    <!-- 未拆本时的时间轴占位条 -->
    <div v-else-if="props.isParsed && !collapsed" class="timeline-dock__cold">
      <base-icon icon="AudioLines" :size="16" aria-hidden="true" />
      <span>插入台词后显示人声、音效与 BGM 波形。</span>
    </div>
  </section>
</template>

<script setup lang="ts">
import { getRulerStep } from '@/engine/timeline-wave';
import ClipWave from './clip-wave.vue';
import { useTrackMixer } from './use-track-mixer';
import { formatClock, formatClockPrecise } from '../../mock-episode-script';
import type { DramaCharacter, EpisodeAmbientTrack, EpisodeBgmSegment, ScriptLine } from '@/types';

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
   * 将人声监听电平同步至本机朗读
   */
  voiceLevel: [level: number];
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
  /**
   * 从素材库更换指定背景音乐分段
   */
  pickBgm: [segmentId: string];
}

const emits = defineEmits<Emits>();

const viewportRef = useTemplateRef<HTMLDivElement>('viewportRef');
const canvasRef = useTemplateRef<HTMLDivElement>('canvasRef');

const viewportWidth = ref(960);
const zoom = ref(1);
const { tracks, levels, solo, handleSolo, isMuted, handleMute } = useTrackMixer();
watch(
  () => (isMuted('voice') ? 0 : levels.voice / 100),
  (value) => emits('voiceLevel', value),
  { immediate: true }
);
const dock = useTemplateRef<HTMLElement>('dock');
const collapsed = ref(false);
const preferredHeight = ref(264);
const minimumHeight = 222;
const maxHeight = ref(420);
const dockHeight = computed(() => Math.min(maxHeight.value, Math.max(minimumHeight, preferredHeight.value)));
let dragStart = 0;

const handleResizeStart = (event: PointerEvent): void => {
  if (event.button !== 0 || !(event.currentTarget instanceof HTMLElement)) return;
  event.currentTarget.setPointerCapture(event.pointerId);
  dragStart = dockHeight.value + event.clientY;
};

const handleResizeMove = (event: PointerEvent): void => {
  if (!(event.currentTarget instanceof HTMLElement) || !event.currentTarget.hasPointerCapture(event.pointerId)) return;
  preferredHeight.value = Math.max(minimumHeight, Math.min(maxHeight.value, dragStart - event.clientY));
};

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
  // 两句交界处归后一句，避免上一句的气口覆盖当前选中句。
  return props.lines.find((line, index) => {
    const next = props.lines[index + 1];
    return props.playheadSec >= line.startSec && (!next || props.playheadSec < next.startSec);
  });
});

const safeTotalSec = computed(() => props.totalDurationSec || 1);
const canvasWidthPx = computed(() => Math.round(viewportWidth.value * zoom.value));
const pxPerSec = computed(() => canvasWidthPx.value / safeTotalSec.value);
const playheadLeftPx = computed(() =>
  Math.min(canvasWidthPx.value - 2, Math.max(0, props.playheadSec * pxPerSec.value))
);

const rulerStep = computed(() => getRulerStep(pxPerSec.value));
const rulerTicks = computed(() => {
  const step = rulerStep.value;
  const count = Math.ceil(Math.max(0, canvasWidthPx.value - 98) / (step * pxPerSec.value));
  return Array.from({ length: count }, (_, i) => {
    const sec = Number((i * step).toFixed(2));
    return { sec, leftPx: sec * pxPerSec.value, label: step < 1 ? formatClockPrecise(sec) : formatClock(sec) };
  });
});

const voiceClips = computed(() =>
  props.lines.map((line) => {
    const char = getChar(line.speakerId);
    const color = char?.color ?? 'var(--color-primary)';
    const widthPx = Math.max(1, line.durationSec * pxPerSec.value);
    return {
      line,
      charName: char?.name ?? '角色',
      widthPx,
      style: {
        left: `${line.startSec * pxPerSec.value}px`,
        width: `${widthPx}px`,
        '--speaker': color,
      },
    };
  })
);

const sfxClipPins = computed(() => {
  const pins = props.lines
    .flatMap((line) =>
      line.sfxPins.map((pin) => ({
        lineId: line.id,
        lineOrder: line.order,
        pin,
        leftPx: Math.max(0, Math.min(canvasWidthPx.value - 20, (line.startSec + pin.offsetSec) * pxPerSec.value)),
      }))
    )
    .sort((a, b) => a.leftPx - b.leftPx);
  return pins.map((entry, i) => ({
    ...entry,
    widthPx: Math.max(20, (pins[i + 1]?.leftPx ?? canvasWidthPx.value) - entry.leftPx - 2),
  }));
});

const bgmRenderSegments = computed(() =>
  props.bgmSegments.flatMap((seg) => {
    const start = props.lines.find((line) => line.order === seg.fromLineOrder);
    if (!start) return [];
    const end = props.lines.find((line) => line.order === seg.toLineOrder);
    const toSec = end ? end.startSec + end.durationSec + end.gapSec : safeTotalSec.value;
    const duration = Math.max(0, Math.min(toSec, safeTotalSec.value) - start.startSec);
    const widthPx = duration * pxPerSec.value;
    return [
      {
        id: seg.id,
        name: seg.name,
        mood: seg.mood,
        duration,
        widthPx,
        style: { left: start.startSec * pxPerSec.value + 'px', width: widthPx + 'px' },
      },
    ];
  })
);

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

const getChar = (id: string): DramaCharacter | undefined => characterMap.value.get(id);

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
  window.removeEventListener('pointercancel', handleWindowPointerUp);
};

const handleCanvasPointerDown = (event: PointerEvent): void => {
  if (!props.isParsed || event.button !== 0) return;
  isDraggingPlayhead = true;
  seekFromClientX(event.clientX);
  window.addEventListener('pointermove', handleWindowPointerMove);
  window.addEventListener('pointerup', handleWindowPointerUp);
  window.addEventListener('pointercancel', handleWindowPointerUp);
};

// 冷启动拆解后画布才挂载。折叠时忽略隐藏容器的零宽度。
watch(
  [dock, viewportRef],
  ([root, viewport], _, onCleanup) => {
    const stage = root?.parentElement;
    if (!stage || typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(() => {
      maxHeight.value = Math.max(minimumHeight, Math.min(520, stage.clientHeight - 270));
      if (viewport?.clientWidth) viewportWidth.value = viewport.clientWidth;
    });
    observer.observe(stage);
    if (viewport) observer.observe(viewport);
    onCleanup(() => observer.disconnect());
  },
  { flush: 'post' }
);

watch(
  playheadLeftPx,
  (left) => {
    const viewport = viewportRef.value;
    if (!viewport || !viewport.clientWidth || isDraggingPlayhead) return;
    const offset = left - viewport.scrollLeft;
    if (offset < 0 || offset >= viewport.clientWidth - 1)
      viewport.scrollLeft = Math.max(0, left - viewport.clientWidth * 0.25);
  },
  { flush: 'post' }
);

onBeforeUnmount(handleWindowPointerUp);
</script>

<style lang="scss" src="./index.scss" scoped></style>
