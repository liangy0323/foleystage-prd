<template>
  <base-dialog v-model="visible" title="导出本集音频成片" :width="520">
    <div class="export-dialog">
      <div class="export-dialog__summary">
        <div class="export-dialog__summary-title">{{ props.dramaTitle }} · {{ props.episodeTitle }}</div>
        <div class="export-dialog__summary-meta u-tabular">
          {{ props.lineCount }} 句人声 · {{ props.sfxCount }} 处音效 · {{ props.bgmCount }} 段配乐 · 总长
          {{ props.durationLabel }}
        </div>
      </div>

      <div class="export-dialog__field">
        <span class="export-dialog__label">封装格式与音质</span>
        <div class="export-dialog__grid">
          <button
            v-for="item in formatOptions"
            :key="item.value"
            type="button"
            class="export-dialog__option"
            :class="{ 'export-dialog__option--active': format === item.value }"
            @click="format = item.value"
          >
            <span class="export-dialog__option-title">{{ item.label }}</span>
            <span class="export-dialog__option-desc">{{ item.desc }}</span>
          </button>
        </div>
      </div>

      <div class="export-dialog__field">
        <span class="export-dialog__label">响度标准化（LUFS）</span>
        <base-segmented v-model="loudness" :options="loudnessOptions" size="sm" />
      </div>

      <div class="export-dialog__path">
        <span class="export-dialog__path-label">本地导出目录</span>
        <span class="export-dialog__path-value">{{ outputFilePath }}</span>
      </div>

      <div v-if="isExporting" class="export-dialog__progress">
        <div class="export-dialog__progress-head">
          <span>正在调用本地 FFmpeg 混音与响度均衡…</span>
          <span class="u-tabular">{{ progress }}%</span>
        </div>
        <div class="export-dialog__progress-track">
          <div class="export-dialog__progress-fill" :style="{ width: `${progress}%` }" />
        </div>
      </div>
    </div>

    <template #footer>
      <div class="export-dialog__footer">
        <base-button variant="secondary" size="sm" :disabled="isExporting" @click="visible = false">取消</base-button>
        <base-button variant="primary" size="sm" :loading="isExporting" @click="handleStartExport">
          <base-icon icon="Download" :size="14" aria-hidden="true" />
          {{ isExporting ? '本地混音中…' : '开始本地导出' }}
        </base-button>
      </div>
    </template>
  </base-dialog>
</template>

<script setup lang="ts">
import { toast } from '@/composables';
import type { SegmentedOption } from '@/types';

const visible = defineModel<boolean>({ required: true });

interface Props {
  dramaTitle: string;
  episodeTitle: string;
  workspaceDir: string;
  lineCount: number;
  sfxCount: number;
  bgmCount: number;
  durationLabel: string;
}

const props = defineProps<Props>();

type ExportFormat = 'wav' | 'mp3' | 'flac' | 'stems';
type LoudnessTarget = '-16' | '-14' | 'raw';

const format = ref<ExportFormat>('wav');
const loudness = ref<LoudnessTarget>('-16');
const isExporting = ref(false);
const progress = ref(0);
let timer: ReturnType<typeof setInterval> | undefined;

const formatOptions: readonly { value: ExportFormat; label: string; desc: string; ext: string }[] = [
  { value: 'wav', label: 'WAV 无损母带', desc: '48kHz / 24bit · 推荐归档', ext: '.wav' },
  { value: 'mp3', label: 'MP3 平台发行', desc: '320kbps · 喜马拉雅 / 播客', ext: '.mp3' },
  { value: 'flac', label: 'FLAC 无损压缩', desc: '体积减半 · 音质零损', ext: '.flac' },
  { value: 'stems', label: '分轨打包目录', desc: '人声 / 音效 / BGM 独立轨', ext: '_stems\\' },
];

const loudnessOptions: readonly SegmentedOption<LoudnessTarget>[] = [
  { value: '-16', label: '-16 LUFS（播客推荐）' },
  { value: '-14', label: '-14 LUFS（视频平台）' },
  { value: 'raw', label: '保持原始电平' },
];

const outputFilePath = computed(() => {
  const safeName = props.episodeTitle.replace(/[<>:"/\\|?*\s]+/g, '_');
  const ext = formatOptions.find((item) => item.value === format.value)?.ext ?? '.wav';
  return `${props.workspaceDir}\\exports\\${safeName}${ext}`;
});

const clearTimer = (): void => {
  if (timer !== undefined) {
    clearInterval(timer);
    timer = undefined;
  }
};

const handleStartExport = (): void => {
  if (isExporting.value) return;
  isExporting.value = true;
  progress.value = 12;
  clearTimer();
  timer = setInterval(() => {
    progress.value = Math.min(100, progress.value + 22);
    if (progress.value >= 100) {
      clearTimer();
      isExporting.value = false;
      visible.value = false;
      toast.success(`导出完成：${outputFilePath.value}`);
    }
  }, 240);
};

watch(visible, (open) => {
  if (!open) {
    clearTimer();
    isExporting.value = false;
    progress.value = 0;
  }
});

onBeforeUnmount(clearTimer);
</script>

<style lang="scss" scoped>
.export-dialog {
  display: flex;
  flex-direction: column;
  gap: 16px;

  &__summary {
    padding: 12px 14px;
    background-color: var(--bg-field);
    border: 1px solid var(--border-subtle);
    border-radius: var(--radius-md);
  }

  &__summary-title {
    font-size: var(--font-size-base);
    font-weight: 600;
    color: var(--text-primary);
  }

  &__summary-meta {
    margin-top: 4px;
    font-size: var(--font-size-xs);
    color: var(--text-secondary);
  }

  &__field {
    display: flex;
    flex-direction: column;
    gap: 8px;
  }

  &__label {
    font-size: var(--font-size-xs);
    font-weight: 600;
    color: var(--text-secondary);
  }

  &__grid {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 8px;
  }

  &__option {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: 4px;
    padding: 10px 12px;
    background-color: var(--bg-field);
    border: 1px solid var(--border-default);
    border-radius: var(--radius-md);
    text-align: left;
    cursor: pointer;
    transition:
      border-color var(--duration-fast) var(--ease-out),
      background-color var(--duration-fast) var(--ease-out);

    &:hover {
      border-color: var(--border-strong);
      background-color: var(--bg-hover);
    }

    &--active {
      border-color: var(--color-primary);
      background-color: var(--color-primary-soft);
    }
  }

  &__option-title {
    font-size: var(--font-size-md);
    font-weight: 600;
    color: var(--text-primary);
  }

  &__option-desc {
    font-size: var(--font-size-xs);
    color: var(--text-secondary);
  }

  &__path {
    display: flex;
    flex-direction: column;
    gap: 4px;
    padding: 10px 12px;
    background-color: var(--bg-field);
    border: 1px solid var(--border-subtle);
    border-radius: var(--radius-md);
  }

  &__path-label {
    font-size: var(--font-size-xs);
    color: var(--text-muted);
  }

  &__path-value {
    font-size: var(--font-size-xs);
    color: var(--text-primary);
    word-break: break-all;
  }

  &__progress {
    display: flex;
    flex-direction: column;
    gap: 6px;
  }

  &__progress-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    font-size: var(--font-size-xs);
    color: var(--color-primary);
  }

  &__progress-track {
    height: 6px;
    background-color: var(--bg-field);
    border-radius: var(--radius-pill);
    overflow: hidden;
  }

  &__progress-fill {
    height: 100%;
    background-color: var(--color-primary);
    border-radius: var(--radius-pill);
    transition: width 220ms var(--ease-out);
  }

  &__footer {
    display: flex;
    align-items: center;
    justify-content: flex-end;
    gap: 8px;
  }
}
</style>
