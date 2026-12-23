<template>
  <base-dialog v-model="isOpen" title="补齐缺失音效素材" :width="620" align-center destroy-on-close>
    <div class="missing-sfx">
      <div class="missing-sfx__banner">
        <base-icon icon="AlertTriangle" :size="17" class="missing-sfx__warn-icon" aria-hidden="true" />
        <div class="missing-sfx__banner-text">
          <strong>当前音效「{{ props.pinName }}」未在本地素材库命中</strong>
          <p>导入已有录音，或根据声音描述生成独立音效。</p>
        </div>
      </div>
      <div class="missing-sfx__import-bar">
        <base-button size="sm" @click="isImportOpen = true"><base-icon icon="Upload" :size="14" />外部导入</base-button>
        <base-button size="sm" variant="primary" @click="generating = true"
          ><base-icon icon="Sparkles" :size="14" />千问生成音效</base-button
        >
      </div>
      <qwen-sfx-dialog v-if="generating" :prefill="props.pinName" @saved="handleReplace" @close="generating = false" />
      <section class="missing-sfx__section">
        <div class="missing-sfx__sec-head">
          <h4>从素材库选择替代音效</h4>
          <base-button variant="ghost" size="xs" @click="isPickerOpen = true">浏览全部素材库 →</base-button>
        </div>

        <div class="missing-suggest">
          <div v-for="item in suggestedSfx" :key="item.id" class="missing-suggest__row">
            <button
              type="button"
              class="missing-suggest__play"
              :aria-pressed="player.isTrackPlaying(`asset-sfx-${item.id}`)"
              :aria-label="`试听 ${item.name}`"
              @click="player.playTrack(assetsStore.toSfxPlayerTrack(item))"
            >
              <base-icon
                :icon="player.isTrackPlaying(`asset-sfx-${item.id}`) ? 'Pause' : 'Play'"
                :size="13"
                fill="currentColor"
                aria-hidden="true"
              />
            </button>
            <div class="missing-suggest__meta">
              <strong>{{ item.name }}</strong>
              <span>{{ item.category }} · {{ item.durationSec.toFixed(1) }}s</span>
            </div>
            <base-button variant="secondary" size="xs" @click="handleReplace(item)">用这个替换</base-button>
          </div>
        </div>
      </section>
    </div>

    <template #footer="{ close }">
      <div class="missing-sfx__foot">
        <base-button variant="ghost" size="sm" class="missing-sfx__remove-btn" @click="handleRemove">
          <base-icon icon="Trash2" :size="14" aria-hidden="true" />
          <span>先移除该音效落点</span>
        </base-button>
        <base-button variant="secondary" @click="close">稍后处理</base-button>
      </div>
    </template>

    <asset-import-dialog
      v-model="isImportOpen"
      initial-kind="sfx"
      lock-kind
      :prefill-name="props.pinName"
      :prefill-keyword="props.pinName"
      @imported-sfx="handleReplace"
    />

    <asset-picker-dialog v-model="isPickerOpen" mode="sfx" @select-sfx="handleReplace" />
  </base-dialog>
</template>

<script setup lang="ts">
import QwenSfxDialog from '@/components/business/qwen-sfx-dialog/index.vue';
import AssetImportDialog from '@/components/business/asset-import-dialog/index.vue';
import AssetPickerDialog from '@/components/business/asset-picker-dialog/index.vue';
import { useAudioPlayer } from '@/composables';
import { useAssetsStore } from '@/stores';
import type { SfxAssetItem } from '@/types';

const isOpen = defineModel<boolean>({ default: false });

interface Props {
  pinName: string;
}

const props = defineProps<Props>();

interface Emits {
  resolve: [asset: SfxAssetItem];
  remove: [];
}

const emits = defineEmits<Emits>();
const assetsStore = useAssetsStore();
const player = useAudioPlayer();

const isImportOpen = ref(false);
const isPickerOpen = ref(false);

const generating = ref(false);

const suggestedSfx = computed(() => {
  const q = props.pinName.trim();
  const scored = assetsStore.sfxItems.map((item) => {
    let score = 0;
    if (q && /碎|摔|碰|击|响/.test(q) && (item.category === '日常' || item.category === '打斗')) score += 3;
    if (q && /雨|雷|风/.test(q) && item.category === '天气') score += 3;
    if (q && /门|窗/.test(q) && item.category === '门窗') score += 3;
    if (q && /车|笛|街/.test(q) && (item.category === '交通' || item.category === '环境')) score += 3;
    if (item.source === 'local') score += 1;
    return { item, score };
  });
  return scored
    .sort((a, b) => b.score - a.score)
    .slice(0, 3)
    .map((entry) => entry.item);
});

const handleReplace = (asset: SfxAssetItem): void => {
  emits('resolve', asset);
  isOpen.value = false;
};

const handleRemove = (): void => {
  emits('remove');
  isOpen.value = false;
};
</script>

<style lang="scss" src="./index.scss" scoped></style>
