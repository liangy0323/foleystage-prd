<template>
  <base-dialog v-model="isVisible" title="导出本集音频成片" :width="520">
    <div class="export-dialog">
      <div class="export-dialog__summary">
        <div class="export-dialog__summary-title">{{ props.dramaTitle }} · {{ props.episodeTitle }}</div>
        <div class="export-dialog__summary-meta u-tabular">
          {{ props.lineCount }} 句人声 · {{ props.sfxCount }} 处音效 · {{ props.bgmCount }} 段配乐 · 总长
          {{ props.durationLabel }}
        </div>
      </div>

      <div class="export-dialog__checks">
        <div class="export-dialog__label">
          导出前检查 · {{ blocked ? '请先修复以下问题' : props.issues.length ? '有待确认项' : '全部通过' }}
        </div>
        <div
          v-for="issue in props.issues"
          :key="issue.label"
          class="export-dialog__check"
          :class="{ 'export-dialog__check--block': issue.blocking }"
        >
          <base-icon icon="AlertTriangle" :size="13" />
          <span>{{ issue.label }}{{ issue.id ? ' · ' + issue.count + ' 句' : '' }}</span>
          <base-button v-if="issue.id" variant="ghost" size="xs" :disabled="isExporting" @click="handleLocate(issue)"
            >前往处理 <base-icon icon="ArrowRight" :size="12"
          /></base-button>
        </div>
        <div v-if="!props.issues.length" class="export-dialog__check export-dialog__check--pass">
          <base-icon icon="CheckCircle2" :size="14" />配音、角色归属、审听、音效和配乐均已就绪
        </div>
        <label v-if="!blocked && props.issues.length" class="export-dialog__ack"
          ><base-switch
            v-model="acknowledged"
            aria-label="确认带提示导出"
            :disabled="isExporting"
          />已知晓以上提示，仍要导出</label
        >
      </div>

      <div class="export-dialog__field">
        <span class="export-dialog__label">封装格式与音质</span>
        <div
          class="export-dialog__grid"
          role="radiogroup"
          aria-label="封装格式与音质"
          @keydown="handleOptionNavigation"
        >
          <button
            v-for="item in formatOptions"
            :key="item.value"
            type="button"
            class="export-dialog__option"
            :disabled="isExporting"
            role="radio"
            :tabindex="format === item.value ? 0 : -1"
            :aria-checked="format === item.value"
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
        <base-segmented v-model="loudness" :disabled="isExporting" :options="loudnessOptions" size="sm" />
      </div>

      <div class="export-dialog__path">
        <span class="export-dialog__path-label">本地导出目录</span>
        <span class="export-dialog__path-value">{{ outputFilePath }}</span>
      </div>
      <p v-if="exportConfig.exportLrcSubtitle" class="export-dialog__lrc-hint">
        将同步生成同名 .lrc 时间轴字幕（适配 PrismReel 竖屏可视化视频）
      </p>

      <div v-if="isExporting" class="export-dialog__progress">
        <div class="export-dialog__progress-head">
          <span>正在模拟混音与响度均衡…</span>
          <span class="u-tabular">{{ progress }}%</span>
        </div>
        <div class="export-dialog__progress-track">
          <div class="export-dialog__progress-fill" :style="{ width: `${progress}%` }" />
        </div>
      </div>
    </div>

    <template #footer>
      <div class="export-dialog__footer">
        <base-button variant="secondary" size="sm" @click="isVisible = false">{{
          isExporting ? '取消导出' : '取消'
        }}</base-button>
        <base-button
          variant="primary"
          size="sm"
          :disabled="!canExport"
          :loading="isExporting"
          @click="handleStartExport"
        >
          <base-icon icon="Download" :size="14" aria-hidden="true" />
          {{ isExporting ? '本地混音中…' : '开始本地导出' }}
        </base-button>
      </div>
    </template>
  </base-dialog>
</template>

<script setup lang="ts">
import type { checkEpisode } from '@/engine/episode-production';
import { toast } from '@/composables';
import { useSettingsStore } from '@/stores';
import { handleOptionNavigation } from '@/utils';
import type { ExportFormat, LoudnessTarget, SegmentedOption } from '@/types';

const isVisible = defineModel<boolean>({ required: true });

/**
 * 父组件传入的展示与交互参数
 */
interface Props {
  /**
   * 当前画本的阻断项和可确认提示
   */
  issues: ReturnType<typeof checkEpisode>;
  /**
   * 所属剧目名称
   */
  dramaTitle: string;
  /**
   * 当前单集标题
   */
  episodeTitle: string;
  /**
   * 当前工程使用的本地工作目录
   */
  workspaceDir: string;
  /**
   * 当前画本台词总数
   */
  lineCount: number;
  /**
   * 当前音效锚点总数
   */
  sfxCount: number;
  /**
   * 当前配乐分段总数
   */
  bgmCount: number;
  /**
   * 已格式化的成片时长
   */
  durationLabel: string;
}

const props = defineProps<Props>();
interface Emits {
  /**
   * 定位到首条相关台词
   */
  locate: [issue: Props['issues'][number]];
}
const emits = defineEmits<Emits>();
const acknowledged = ref(false);
const blocked = computed(() => props.lineCount === 0 || props.issues.some((issue) => issue.blocking));
const canExport = computed(() => !blocked.value && (!props.issues.length || acknowledged.value));
const handleLocate = (issue: Props['issues'][number]) => {
  isVisible.value = false;
  emits('locate', issue);
};
watch([isVisible, () => props.issues], () => {
  acknowledged.value = false;
});

const settingsStore = useSettingsStore();
const { exportConfig } = storeToRefs(settingsStore);
const format = ref<ExportFormat>(exportConfig.value.defaultFormat);
const loudness = ref<LoudnessTarget>(exportConfig.value.defaultLoudness);
const isExporting = ref(false);
const progress = ref(0);
let timer: ReturnType<typeof setInterval> | undefined;

const formatOptions: readonly {
  /**
   * 选中后写入模型的值
   */
  value: ExportFormat;
  /**
   * 界面显示的短标签
   */
  label: string;
  /**
   * 格式适用的场景与音质提示
   */
  desc: string;
  /**
   * 导出文件扩展名或分轨目录后缀
   */
  ext: string;
}[] = [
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
  if (isExporting.value || !canExport.value) return;
  isExporting.value = true;
  progress.value = 12;
  clearTimer();
  timer = setInterval(() => {
    progress.value = Math.min(100, progress.value + 22);
    if (progress.value >= 100) {
      try {
        toast.success(`模拟导出完成：${outputFilePath.value}`);
        isVisible.value = false;
      } catch {
        toast.error('导出失败，请检查保存路径后重试');
      } finally {
        clearTimer();
        isExporting.value = false;
      }
    }
  }, 240);
};

watch(isVisible, (open) => {
  if (open) {
    format.value = exportConfig.value.defaultFormat;
    loudness.value = exportConfig.value.defaultLoudness;
    return;
  }
  clearTimer();
  isExporting.value = false;
  progress.value = 0;
});

onBeforeUnmount(clearTimer);
</script>

<style lang="scss" src="./index.scss" scoped></style>
