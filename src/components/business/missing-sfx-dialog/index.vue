<template>
  <base-dialog v-model="isOpen" title="补齐缺失音效素材" :width="620" align-center destroy-on-close>
    <div class="missing-sfx">
      <div class="missing-sfx__banner">
        <base-icon icon="AlertTriangle" :size="17" class="missing-sfx__warn-icon" aria-hidden="true" />
        <div class="missing-sfx__banner-text">
          <strong>当前音效「{{ props.pinName }}」未在本地素材库命中</strong>
          <p>
            可自行去爱给网或 Freesound.org
            下载后直接拖入本地入库（后续全部作品自动复用），也可先换一个库内相近音效，或移除该落点不阻塞合成。
          </p>
        </div>
      </div>

      <!-- 出口 1：去爱给网 / Freesound.org 检索 -->
      <section class="missing-sfx__section">
        <div class="missing-sfx__sec-head">
          <h4>1. 一键去外部站点找素材</h4>
          <span>国内推荐爱给网，海外免费商用推荐 Freesound CC0</span>
        </div>

        <div class="missing-links">
          <div class="missing-links__card">
            <div class="missing-links__info">
              <strong>爱给网（国内直连好用）</strong>
              <span
                >建议搜索词：<code>{{ links.zhKeyword }}</code></span
              >
            </div>
            <div class="missing-links__btns">
              <base-button variant="ghost" size="xs" @click="handleCopy(links.zhKeyword, '中文关键词')">
                <base-icon icon="Copy" :size="12" aria-hidden="true" />
                <span>复制词</span>
              </base-button>
              <a :href="links.aigeiUrl" target="_blank" rel="noopener noreferrer" class="missing-links__ext">
                <span>去爱给网搜</span>
                <base-icon icon="ArrowUpRight" :size="12" aria-hidden="true" />
              </a>
            </div>
          </div>

          <div class="missing-links__card">
            <div class="missing-links__info">
              <strong>Freesound.org（CC0 免费商用）</strong>
              <span
                >建议英文词：<code>{{ links.enKeyword }}</code></span
              >
            </div>
            <div class="missing-links__btns">
              <base-button variant="ghost" size="xs" @click="handleCopy(links.enKeyword, '英文关键词')">
                <base-icon icon="Copy" :size="12" aria-hidden="true" />
                <span>复制词</span>
              </base-button>
              <a :href="links.freesoundUrl" target="_blank" rel="noopener noreferrer" class="missing-links__ext">
                <span>去 Freesound</span>
                <base-icon icon="ArrowUpRight" :size="12" aria-hidden="true" />
              </a>
            </div>
          </div>
        </div>
      </section>

      <!-- 出口 2：直接本地导入并归档入素材库 -->
      <section class="missing-sfx__section">
        <div class="missing-sfx__sec-head">
          <h4>2. 下载好了？直接导入本地素材库</h4>
          <span>导入后自动归档至「素材 → 音效」并点亮本句</span>
        </div>
        <div class="missing-sfx__import-bar">
          <span>自动绑定关键词「{{ props.pinName }}」，今后写到同名场景直接自动命中。</span>
          <base-button variant="primary" size="sm" @click="isImportOpen = true">
            <base-icon icon="Upload" :size="14" aria-hidden="true" />
            <span>导入本地音频并入库</span>
          </base-button>
        </div>
      </section>

      <!-- 出口 3：换一个库内现有音效 -->
      <section class="missing-sfx__section">
        <div class="missing-sfx__sec-head">
          <h4>3. 或临时换一个库内已有音效</h4>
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
import AssetImportDialog from '@/components/business/asset-import-dialog/index.vue';
import AssetPickerDialog from '@/components/business/asset-picker-dialog/index.vue';
import { toast, useAudioPlayer } from '@/composables';
import { buildExternalSearchLinks, useAssetsStore } from '@/stores';
import type { SfxAssetItem } from '@/types';

const isOpen = defineModel<boolean>({ default: false });

interface Props {
  pinName: string;
  enKeyword?: string;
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

const links = computed(() => buildExternalSearchLinks(props.pinName, props.enKeyword));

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

const handleCopy = async (text: string, label: string): Promise<void> => {
  try {
    await navigator.clipboard?.writeText(text);
    toast.success(`已复制${label}「${text}」`);
  } catch {
    toast.info(`关键词：${text}`);
  }
};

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
