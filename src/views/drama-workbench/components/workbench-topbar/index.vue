<template>
  <header class="wb-topbar" aria-label="导演台操作栏">
    <div class="wb-topbar__left">
      <span
        class="wb-topbar__status"
        :class="{
          'wb-topbar__status--ready': props.isParsed && props.flaggedCount === 0,
          'wb-topbar__status--warn': props.isParsed && props.flaggedCount > 0,
        }"
      >
        <span class="wb-topbar__status-dot" aria-hidden="true" />
        {{ statusLabel }}
      </span>

      <div v-if="props.isParsed" class="wb-topbar__metrics u-tabular">
        <span>{{ props.lineCount }} 句</span>
        <span class="wb-topbar__sep" aria-hidden="true">·</span>
        <span>{{ props.sfxCount }} 音效</span>
        <span class="wb-topbar__sep" aria-hidden="true">·</span>
        <span>总长 {{ props.durationLabel }}</span>
        <span class="wb-topbar__sep" aria-hidden="true">·</span>
        <span class="wb-topbar__cost">预估 {{ props.estimatedCost }}</span>
      </div>

      <base-button variant="ghost" size="sm" @click="emits('openSource')">
        <base-icon icon="FileText" :size="14" aria-hidden="true" />
        原文对照
      </base-button>
    </div>

    <div class="wb-topbar__right">
      <base-button
        v-if="props.isParsed"
        :variant="props.isTriageMode ? 'primary' : 'secondary'"
        size="sm"
        class="wb-topbar__triage-btn"
        :class="{ 'wb-topbar__triage-btn--alert': !props.isTriageMode && props.flaggedCount > 0 }"
        @click="emits('toggleTriage')"
      >
        <base-icon icon="ListChecks" :size="14" aria-hidden="true" />
        {{
          props.isTriageMode
            ? '退出快速核对'
            : props.flaggedCount > 0
              ? `快速核对 (${props.flaggedCount})`
              : '归属已全核'
        }}
      </base-button>

      <base-button
        v-if="props.isParsed"
        variant="secondary"
        size="sm"
        :loading="props.isSynthesizing"
        @click="emits('batchSynthesize')"
      >
        <base-icon icon="AudioWaveform" :size="14" aria-hidden="true" />
        {{ props.pendingAudioCount > 0 ? `批量合成 (${props.pendingAudioCount})` : '全部重算混音' }}
      </base-button>

      <base-button
        variant="primary"
        size="sm"
        :disabled="!props.isParsed || props.lineCount === 0"
        @click="emits('openExport')"
      >
        <base-icon icon="Download" :size="14" aria-hidden="true" />
        导出成片
      </base-button>
    </div>
  </header>
</template>

<script setup lang="ts">
/**
 * 父组件传入的展示与交互参数
 */
interface Props {
  /**
   * 正文是否已拆解为画本
   */
  isParsed: boolean;
  /**
   * 当前画本台词总数
   */
  lineCount: number;
  /**
   * 当前音效锚点总数
   */
  sfxCount: number;
  /**
   * 等待核对归属的台词数
   */
  flaggedCount: number;
  /**
   * 尚未生成或需要重算的台词数
   */
  pendingAudioCount: number;
  /**
   * 已格式化的成片时长
   */
  durationLabel: string;
  /**
   * 合成费用的估算文案
   */
  estimatedCost: string;
  /**
   * 是否处于快速核对流程
   */
  isTriageMode: boolean;
  /**
   * 是否正在批量合成配音
   */
  isSynthesizing: boolean;
}

const props = defineProps<Props>();

/**
 * 对外通知的事件及参数顺序
 */
interface Emits {
  /**
   * 打开原文对照
   */
  openSource: [];
  /**
   * 切换快速核对
   */
  toggleTriage: [];
  /**
   * 批量合成待处理台词
   */
  batchSynthesize: [];
  /**
   * 打开导出设置
   */
  openExport: [];
}

const emits = defineEmits<Emits>();

const statusLabel = computed(() => {
  if (!props.isParsed) return '待拆画本';
  if (props.flaggedCount > 0) return `${props.flaggedCount} 处归属存疑`;
  return '画本已就绪';
});
</script>

<style lang="scss" src="./index.scss" scoped></style>
