<template>
  <base-dialog
    :model-value="true"
    :title="(props.cue && !props.adding ? '调整' : '添加') + (music ? '配乐' : '音效')"
    :width="530"
    align-center
    @update:model-value="emits('close')"
  >
    <div class="mix-panel">
      <div class="mix-panel__context">第 {{ start + 1 }} 句 · {{ props.lines[start]?.text }}</div>
      <small v-if="props.cue && !original && !assetId">待匹配 · {{ props.cue.name }}</small>
      <div class="mix-panel__row">
        <base-select v-model="assetId" :options="options" aria-label="选择素材" placeholder="从素材库选择" />
        <base-button :disabled="!track" @click="handleListen"
          ><base-icon :icon="listening ? 'Pause' : 'Play'" :size="14" />{{
            listening ? '暂停' : track?.audioUrl ? '试听' : '模拟试听'
          }}</base-button
        >
      </div>
      <div class="mix-panel__row">
        <base-button @click="importing = true"><base-icon icon="Upload" :size="14" />外部导入</base-button>
        <base-button v-if="!music" :disabled="!assets.ready" @click="generating = true"
          ><base-icon icon="Sparkles" :size="14" />千问生成音效</base-button
        >
      </div>
      <div class="mix-panel__row">
        <label
          >{{ music ? '从第几句' : '落在哪一句'
          }}<base-select v-model="start" :options="positions" aria-label="起始台词"
        /></label>
        <label v-if="music"
          >到第几句<base-select v-model="end" :options="positions.slice(start)" aria-label="结束台词"
        /></label>
      </div>
      <div class="mix-panel__row">
        <label
          >{{ music ? '进入' : '播放时机'
          }}<base-segmented v-model="action" size="sm" :options="entries" aria-label="播放时机"
        /></label>
        <label v-if="music"
          >退出<base-segmented v-model="exit" size="sm" :options="choices(['淡出', '停止'])" aria-label="退出方式"
        /></label>
      </div>
      <small v-if="overlap">本段已有同类声音，请确认是否需要保留两层。</small>
      <label v-if="!music"
        >音效强度<base-segmented
          v-model="level"
          size="sm"
          :options="choices(['轻衬', '标准', '突出'])"
          aria-label="音效强度"
      /></label>
      <label v-if="music"
        >配乐强度<base-segmented
          v-model="level"
          size="sm"
          :options="choices(['轻衬', '标准', '突出'])"
          aria-label="配乐强度"
      /></label>
      <small
        >{{
          music ? '跨段连续播放，对白时压低音乐。' : '音效独立于对白，可随时更换。'
        }}修改后只更新模拟混音，无需重录人声。</small
      >
    </div>
    <template #footer>
      <base-button
        v-if="props.cue && !props.adding"
        variant="ghost"
        class="mix-panel__remove"
        @click="emits('save', undefined, props.start)"
        >移除本{{ music ? '段配乐' : '处音效' }}</base-button
      >
      <base-button @click="emits('close')">取消</base-button>
      <base-button variant="primary" :disabled="!assetId || !track" @click="handleSave">应用</base-button>
    </template>
  </base-dialog>
  <qwen-sfx-dialog
    v-if="generating"
    :prefill="props.cue?.name"
    :context="props.lines[start]?.text"
    @close="generating = false"
    @saved="assetId = $event.id"
  />
  <asset-import-dialog
    v-model="importing"
    :initial-kind="props.kind"
    lock-kind
    :prefill-name="!original ? props.cue?.name : ''"
    @imported-bgm="assetId = $event.id"
    @imported-sfx="assetId = $event.id"
  />
</template>

<script setup lang="ts">
import { sameSound } from '@/engine/director-preview';
import { mixRows } from '@/engine/sound-plan';
import { performanceBlocks } from '@/engine/performance';
import QwenSfxDialog from '@/components/business/qwen-sfx-dialog/index.vue';
import AssetImportDialog from '@/components/business/asset-import-dialog/index.vue';
import { useAssetsStore } from '@/stores';
import { useAudioPlayer } from '@/composables';
import type { MixCue, StudioLine } from '@/types';

interface Props {
  /** 演播剧本，用于定位声音 */
  lines: StudioLine[];
  /** 当前操作的素材类型 */
  kind: MixCue['kind'];
  /** 起点和终点均为台词下标 */
  start: number;
  /** 选区末尾 */
  end: number;
  /** 编辑已有安排时提供 */
  cue?: MixCue;
  adding?: boolean;
}
interface Emits {
  close: [];
  save: [cue: MixCue | undefined, start: number];
}
const props = defineProps<Props>();
const emits = defineEmits<Emits>();
const assets = useAssetsStore();
const player = useAudioPlayer();
const music = props.kind === 'bgm';
const items = computed(() => (music ? assets.bgmItems : assets.sfxItems));
const options = computed(() =>
  items.value.map((item) => ({ label: item.name + (item.source === 'qwen' ? ' · 千问生成' : ''), value: item.id }))
);
const original = items.value.find((item) =>
  props.cue?.assetId ? props.cue.assetId === item.id : props.cue?.name === item.name
);
const assetId = ref(original?.id ?? '');
const importing = ref(false);
const generating = ref(false);
const track = computed(() => {
  if (music) {
    const item = assets.bgmItems.find((item) => item.id === assetId.value);
    return item && assets.toBgmPlayerTrack(item);
  }
  const item = assets.sfxItems.find((item) => item.id === assetId.value);
  return item && assets.toSfxPlayerTrack(item);
});
const listening = computed(() => track.value && player.isTrackPlaying(track.value.id));
const start = ref(props.start);
const end = ref(props.end);
const positions = props.lines.map((line, i) => ({
  label: '第 ' + (i + 1) + ' 句 · ' + line.text.slice(0, 12),
  value: i,
}));
const choices = (values: string[]) => values.map((label) => ({ label, value: label }));
const action = ref(props.cue?.action || (music ? '淡入' : '句前'));
const entries = choices([
  ...new Set(music ? ['淡入', '开始'] : ['句前', '句中', '句尾', '等音效结束再接', action.value]),
]);
const exit = ref(props.cue?.exit ?? '淡出');
const level = ref(props.cue?.level ?? '标准');
const overlap = computed(() => {
  if (music) return false;
  const name = items.value.find((item) => item.id === assetId.value)?.name;
  if (!name) return false;
  const block = performanceBlocks(props.lines).find((b) => b.start <= start.value && b.end >= start.value);
  return (
    sameSound(name, props.lines[start.value]?.soundscape ?? '') ||
    mixRows(props.lines).some(
      (row, i) =>
        block &&
        i >= block.start &&
        i <= block.end &&
        row.some(
          (c) =>
            c.kind === 'sfx' &&
            c !== props.cue &&
            !(i === props.start && !props.adding && c.name === props.cue?.name) &&
            sameSound(c.name, name)
        )
    )
  );
});
const handleListen = () => {
  if (track.value) player.playTrack({ ...track.value, inline: true });
};
const handleSave = () => {
  const name = items.value.find((item) => item.id === assetId.value)?.name;
  if (!name) return;
  emits(
    'save',
    {
      kind: props.kind,
      name,
      assetId: assetId.value,
      action: action.value,
      level: level.value,
      ...(music ? { length: end.value - start.value + 1, exit: exit.value } : {}),
    },
    start.value
  );
};
watch(start, (value) => {
  if (end.value < value) end.value = value;
});
watch(assetId, () => player.closePlayer());
onBeforeUnmount(() => player.closePlayer());
</script>

<style scoped lang="scss">
.mix-panel {
  display: grid;
  gap: 18px;
  font-size: var(--font-size-md);

  &__context {
    background: var(--bg-field);
    padding: 12px;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
    border-radius: var(--radius-md);
  }

  &__row {
    display: flex;
    align-items: center;
    gap: 10px;
    min-width: 0;

    > :first-child,
    label {
      flex: 1;
      min-width: 0;
    }
  }

  label {
    display: grid;
    gap: 8px;
  }

  small {
    color: var(--text-secondary);
    font-size: var(--font-size-sm);
  }

  &__remove {
    margin-right: auto;
    color: var(--color-danger);
  }
}
</style>
