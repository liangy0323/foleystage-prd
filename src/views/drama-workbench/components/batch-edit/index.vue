<template>
  <base-dialog v-model="visible" title="批量编辑台词" :width="420">
    <div class="batch-edit">
      <p class="batch-edit__summary">已选 {{ props.count }} 句，仅修改指定的项目</p>
      <div>角色</div>
      <base-select v-model="speaker" :options="speakers" size="sm" />
      <div>表演情绪</div>
      <base-select v-model="emotion" :options="emotions" size="sm" />
      <div class="batch-edit__row">调整语速 <base-switch v-model="setSpeed" aria-label="调整语速" /></div>
      <base-slider
        v-if="setSpeed"
        v-model="speed"
        :min="0.75"
        :max="1.35"
        :step="0.05"
        label="语速倍率"
        :readout="speed.toFixed(2) + '×'"
      />
      <div class="batch-edit__row">设置停顿 <base-switch v-model="setGap" aria-label="设置停顿" /></div>
      <base-slider
        v-if="setGap"
        v-model="gap"
        :min="0.1"
        :max="2"
        :step="0.1"
        label="句后气口"
        :readout="gap.toFixed(1) + 's'"
      />
    </div>
    <template #footer>
      <div class="batch-edit__footer">
        <base-button size="sm" variant="secondary" @click="visible = false">取消</base-button>
        <base-button
          size="sm"
          variant="primary"
          :disabled="!speaker && !emotion && !setGap && !setSpeed"
          @click="handleApply"
          >应用到 {{ props.count }} 句</base-button
        >
      </div>
    </template>
  </base-dialog>
</template>

<script setup lang="ts">
import { EMOTION_PRESETS } from '../../mock-episode-script';
import type { DramaCharacter, LinePatch, SelectValue } from '@/types';

const visible = defineModel<boolean>({ required: true });
interface Props {
  /**
   * 本集可用角色
   */
  characters: readonly DramaCharacter[];
  /**
   * 当前选择的台词数量
   */
  count: number;
}
const props = defineProps<Props>();
interface Emits {
  /**
   * 一次性提交被启用的字段
   */
  apply: [patch: LinePatch];
}
const emits = defineEmits<Emits>();
const speaker = ref<SelectValue>('');
const emotion = ref<SelectValue>('');
const setSpeed = ref(false);
const setGap = ref(false);
const speed = ref(1);
const gap = ref(0.5);
const unchanged = { label: '保持原值', value: '' };
const speakers = computed(() => [unchanged, ...props.characters.map((c) => ({ label: c.name, value: c.id }))]);
const emotions = [unchanged, ...EMOTION_PRESETS.map((label) => ({ label, value: label }))];
const handleApply = () => {
  const patch: LinePatch = {};
  if (speaker.value) patch.speakerId = String(speaker.value);
  if (emotion.value) patch.emotion = String(emotion.value);
  if (setSpeed.value) patch.speed = speed.value;
  if (setGap.value) patch.gapSec = gap.value;
  emits('apply', patch);
  visible.value = false;
};
watch(visible, (open) => {
  if (!open) return;
  speaker.value = '';
  emotion.value = '';
  setSpeed.value = false;
  setGap.value = false;
  speed.value = 1;
  gap.value = 0.5;
});
</script>

<style lang="scss" scoped>
.batch-edit {
  display: grid;
  gap: 12px;
  font-size: var(--font-size-md);

  &__summary {
    color: var(--text-secondary);
  }

  &__row {
    display: flex;
    align-items: center;
    justify-content: space-between;
  }

  &__footer {
    display: flex;
    justify-content: flex-end;
    gap: 8px;
  }
}
</style>
