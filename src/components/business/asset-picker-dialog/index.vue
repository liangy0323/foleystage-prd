<template>
  <base-dialog
    v-model="isOpen"
    :title="props.mode === 'sfx' ? '从本地素材库选择音效' : '从本地素材库选择背景音乐'"
    :width="760"
    align-center
    destroy-on-close
  >
    <div class="asset-picker">
      <div class="asset-picker__toolbar">
        <base-input
          v-model="keyword"
          type="search"
          clearable
          size="sm"
          class="asset-picker__search"
          :placeholder="props.mode === 'sfx' ? '搜索音效名称、分类或关键词…' : '搜索配乐曲名、情绪或适用场景…'"
        >
          <template #prefix>
            <base-icon icon="Search" :size="14" aria-hidden="true" />
          </template>
        </base-input>

        <base-select
          v-model="categoryFilter"
          size="sm"
          class="asset-picker__select"
          :options="categoryOptions"
          :dropdown-min-width="126"
        />

        <base-button variant="secondary" size="sm" @click="isImportOpen = true">
          <base-icon icon="Upload" :size="13" aria-hidden="true" />
          <span>导入本地{{ props.mode === 'sfx' ? '音效' : '配乐' }}</span>
        </base-button>
      </div>

      <base-scrollbar class="asset-picker__scroll" view-class="asset-picker__list">
        <template v-if="props.mode === 'sfx'">
          <base-empty v-if="!filteredSfx.length" size="sm" title="没有找到匹配的音效">
            <base-button variant="secondary" size="sm" @click="handleResetFilters">显示全部音效</base-button>
          </base-empty>

          <div
            v-for="item in filteredSfx"
            :key="item.id"
            class="asset-pick-row"
            :class="{ 'asset-pick-row--active': props.selectedId === item.id }"
          >
            <button
              type="button"
              class="asset-pick-row__play"
              :aria-pressed="isSfxPlaying(item)"
              :aria-label="`试听音效 ${item.name}`"
              @click="handlePlaySfx(item)"
            >
              <base-icon
                :icon="isSfxPlaying(item) ? 'Pause' : 'Play'"
                :size="14"
                fill="currentColor"
                aria-hidden="true"
              />
            </button>

            <div class="asset-pick-row__body">
              <div class="asset-pick-row__head">
                <strong>{{ item.name }}</strong>
                <span class="asset-pick-row__tag">{{ item.category }}</span>
                <span v-if="item.loop" class="asset-pick-row__loop">循环</span>
                <span class="asset-pick-row__source">{{ item.source === 'builtin' ? '内置' : '本地导入' }}</span>
              </div>
              <p class="asset-pick-row__sub u-tabular">
                {{ item.keywords.slice(0, 5).join(' · ') }} · {{ item.durationSec.toFixed(1) }}s
              </p>
            </div>

            <base-button variant="primary" size="xs" @click="handlePickSfx(item)">选用</base-button>
          </div>
        </template>

        <template v-else>
          <base-empty v-if="!filteredBgm.length" size="sm" title="没有找到匹配的背景音乐">
            <base-button variant="secondary" size="sm" @click="handleResetFilters">显示全部配乐</base-button>
          </base-empty>

          <div
            v-for="item in filteredBgm"
            :key="item.id"
            class="asset-pick-row"
            :class="{ 'asset-pick-row--active': props.selectedId === item.id }"
          >
            <button
              type="button"
              class="asset-pick-row__play"
              :aria-pressed="isBgmPlaying(item)"
              :aria-label="`试听配乐 ${item.name}`"
              @click="handlePlayBgm(item)"
            >
              <base-icon
                :icon="isBgmPlaying(item) ? 'Pause' : 'Play'"
                :size="14"
                fill="currentColor"
                aria-hidden="true"
              />
            </button>

            <div class="asset-pick-row__body">
              <div class="asset-pick-row__head">
                <strong>{{ item.name }}</strong>
                <span class="asset-pick-row__tag">{{ item.mood }}</span>
                <span class="asset-pick-row__source">{{ item.source === 'builtin' ? '内置 CC0' : '本地导入' }}</span>
              </div>
              <p class="asset-pick-row__sub u-tabular">{{ item.sceneHint }} · {{ formatClock(item.durationSec) }}</p>
            </div>

            <base-button variant="primary" size="xs" @click="handlePickBgm(item)">选用</base-button>
          </div>
        </template>
      </base-scrollbar>
    </div>

    <asset-import-dialog
      v-model="isImportOpen"
      :initial-kind="props.mode"
      lock-kind
      @imported-sfx="handleImportedSfx"
      @imported-bgm="handleImportedBgm"
    />
  </base-dialog>
</template>

<script setup lang="ts">
import AssetImportDialog from '@/components/business/asset-import-dialog/index.vue';
import { useAudioPlayer } from '@/composables';
import { BGM_MOODS, SFX_CATEGORIES, useAssetsStore } from '@/stores';
import type { AssetLibraryTab, BgmAssetItem, SelectOption, SfxAssetItem } from '@/types';

const isOpen = defineModel<boolean>({ default: false });

interface Props {
  mode: AssetLibraryTab;
  selectedId?: string;
}

const props = defineProps<Props>();

interface Emits {
  'select-sfx': [item: SfxAssetItem];
  'select-bgm': [item: BgmAssetItem];
}

const emits = defineEmits<Emits>();
const assetsStore = useAssetsStore();
const player = useAudioPlayer();

const keyword = ref('');
const categoryFilter = ref('all');
const isImportOpen = ref(false);

const categoryOptions = computed<SelectOption[]>(() =>
  props.mode === 'sfx'
    ? [{ value: 'all', label: '全部分类' }, ...SFX_CATEGORIES.map((c) => ({ value: c, label: c }))]
    : [{ value: 'all', label: '全部情绪' }, ...BGM_MOODS.map((m) => ({ value: m, label: m }))]
);

const filteredSfx = computed(() => {
  const q = keyword.value.trim().toLowerCase();
  return assetsStore.sfxItems.filter((item) => {
    if (categoryFilter.value !== 'all' && item.category !== categoryFilter.value) return false;
    if (!q) return true;
    return [item.name, item.category, item.object, item.action, ...item.keywords].join(' ').toLowerCase().includes(q);
  });
});

const filteredBgm = computed(() => {
  const q = keyword.value.trim().toLowerCase();
  return assetsStore.bgmItems.filter((item) => {
    if (categoryFilter.value !== 'all' && item.mood !== categoryFilter.value) return false;
    if (!q) return true;
    return [item.name, item.mood, item.sceneHint, ...item.keywords].join(' ').toLowerCase().includes(q);
  });
});

const formatClock = (sec: number): string => {
  const m = Math.floor(sec / 60);
  const s = Math.round(sec % 60);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
};

const isSfxPlaying = (item: SfxAssetItem): boolean => player.isTrackPlaying(`asset-sfx-${item.id}`);
const isBgmPlaying = (item: BgmAssetItem): boolean => player.isTrackPlaying(`asset-bgm-${item.id}`);

const handlePlaySfx = (item: SfxAssetItem): void => {
  player.playTrack(assetsStore.toSfxPlayerTrack(item));
};

const handlePlayBgm = (item: BgmAssetItem): void => {
  player.playTrack(assetsStore.toBgmPlayerTrack(item));
};

const handlePickSfx = (item: SfxAssetItem): void => {
  emits('select-sfx', item);
  isOpen.value = false;
};

const handlePickBgm = (item: BgmAssetItem): void => {
  emits('select-bgm', item);
  isOpen.value = false;
};

const handleImportedSfx = (item: SfxAssetItem): void => {
  emits('select-sfx', item);
  isOpen.value = false;
};

const handleImportedBgm = (item: BgmAssetItem): void => {
  emits('select-bgm', item);
  isOpen.value = false;
};

const handleResetFilters = (): void => {
  keyword.value = '';
  categoryFilter.value = 'all';
};

watch(
  [isOpen, () => props.mode],
  ([nowOpen]) => {
    if (nowOpen) handleResetFilters();
  },
  { flush: 'sync' }
);
</script>

<style lang="scss" src="./index.scss" scoped></style>
