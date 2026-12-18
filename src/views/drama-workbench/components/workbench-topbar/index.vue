<template>
  <div class="wb-topbar" role="group" aria-label="导演台操作栏">
    <base-button variant="ghost" size="sm" title="原文对照" aria-label="原文对照" @click="emits('openSource')">
      <base-icon icon="FileText" :size="14" aria-hidden="true" />
      <span class="wb-topbar__label">原文对照</span>
    </base-button>

    <base-button
      v-if="props.isParsed"
      :variant="props.isTriageMode ? 'primary' : 'secondary'"
      size="sm"
      class="wb-topbar__triage-btn"
      :title="props.isTriageMode ? '退出快速核对' : '快速核对'"
      :class="{ 'wb-topbar__triage-btn--alert': !props.isTriageMode && props.flaggedCount > 0 }"
      @click="emits('toggleTriage')"
    >
      <base-icon icon="ListChecks" :size="14" aria-hidden="true" />
      <span class="wb-topbar__label">{{
        props.isTriageMode ? '退出快速核对' : props.flaggedCount > 0 ? `快速核对 (${props.flaggedCount})` : '归属已全核'
      }}</span>
    </base-button>

    <base-button
      v-if="props.isParsed"
      variant="secondary"
      size="sm"
      :loading="props.isSynthesizing"
      :title="props.pendingAudioCount ? '批量合成' : '全部重算混音'"
      @click="emits('batchSynthesize')"
    >
      <base-icon icon="AudioWaveform" :size="14" aria-hidden="true" />
      <span class="wb-topbar__label">{{
        props.pendingAudioCount > 0 ? `批量合成 (${props.pendingAudioCount})` : '全部重算混音'
      }}</span>
    </base-button>

    <base-button
      variant="primary"
      size="sm"
      title="导出成片"
      :disabled="!props.isParsed || props.lineCount === 0"
      @click="emits('openExport')"
    >
      <base-icon icon="Download" :size="14" aria-hidden="true" />
      <span class="wb-topbar__label">导出成片</span>
    </base-button>
  </div>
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
   * 等待核对归属的台词数
   */
  flaggedCount: number;
  /**
   * 尚未生成或需要重算的台词数
   */
  pendingAudioCount: number;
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
</script>

<style lang="scss" src="./index.scss" scoped></style>
