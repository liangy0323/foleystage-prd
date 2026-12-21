<template>
  <base-page>
    <template #header>
      <base-page-header
        :title="$route.meta.title"
        :meta="`音效 ${assetsStore.sfxItems.length} 条 · 背景音乐 ${assetsStore.bgmItems.length} 首 · 全本地资产（零 OSS 托管）`"
      >
        <template #actions>
          <base-button variant="primary" size="sm" @click="isImportDialogOpen = true">
            <base-icon icon="Upload" :size="15" aria-hidden="true" />
            <span>{{ activeTab === 'sfx' ? '导入本地音效' : '导入本地音乐' }}</span>
          </base-button>
        </template>
      </base-page-header>
    </template>

    <section class="asset-hub" aria-label="素材工坊">
      <!-- 顶层双 Tab：音效 / 背景音乐 -->
      <header class="asset-tabs">
        <div class="asset-tabs__list" role="tablist" aria-label="素材类型切换">
          <button
            v-for="tab in tabOptions"
            :key="tab.value"
            type="button"
            role="tab"
            class="asset-tabs__item"
            :aria-selected="activeTab === tab.value"
            @click="activeTab = tab.value"
          >
            <span>{{ tab.label }}</span>
            <span class="asset-tabs__count u-tabular">{{ tab.count }}</span>
          </button>
        </div>

        <div class="asset-tabs__storage">
          <base-icon icon="ShieldCheck" :size="14" aria-hidden="true" />
          <span>L1 轻内置（~15 MB 离线开箱） + L2 本地目录自动归档</span>
        </div>
      </header>

      <!-- 分类 / 情绪快捷筛选条 -->
      <div class="asset-chips" role="group" :aria-label="activeTab === 'sfx' ? '音效 11 大类' : '背景音乐 12 情绪'">
        <button
          v-for="chip in activeTab === 'sfx' ? sfxCategoryChips : bgmMoodChips"
          :key="chip.value"
          type="button"
          class="asset-chips__btn"
          :class="{
            'asset-chips__btn--active': (activeTab === 'sfx' ? selectedSfxCategory : selectedBgmMood) === chip.value,
          }"
          @click="activeTab === 'sfx' ? (selectedSfxCategory = chip.value) : (selectedBgmMood = chip.value)"
        >
          <span>{{ chip.label }}</span>
          <span class="asset-chips__num u-tabular">{{ chip.count }}</span>
        </button>
      </div>

      <!-- 搜索与精细筛选 -->
      <div class="asset-hub__tools">
        <base-input
          v-model="keyword"
          type="search"
          clearable
          class="asset-hub__search"
          :aria-label="activeTab === 'sfx' ? '搜索音效' : '搜索背景音乐'"
          :placeholder="
            activeTab === 'sfx' ? '搜索音效名称、11 大类、文件名或剧本匹配关键词…' : '搜索曲名、情绪分类或适用剧情场景…'
          "
        >
          <template #prefix>
            <base-icon icon="Search" :size="15" aria-hidden="true" />
          </template>
        </base-input>

        <base-select
          v-model="sourceFilter"
          class="asset-hub__select"
          :options="sourceOptions"
          :dropdown-min-width="130"
        />

        <base-select
          v-if="activeTab === 'sfx'"
          v-model="loopFilter"
          class="asset-hub__select"
          :options="loopOptions"
          :dropdown-min-width="124"
        />
      </div>

      <!-- Tab 1：音效（11 大类） -->
      <template v-if="activeTab === 'sfx'">
        <base-empty v-if="!filteredSfx.length" class="asset-hub__empty" size="sm" title="没有找到匹配的音效">
          <base-button variant="secondary" size="sm" @click="handleResetFilters">重置筛选</base-button>
        </base-empty>

        <ul v-else class="asset-hub__list">
          <li
            v-for="item in filteredSfx"
            :key="item.id"
            class="asset-row"
            :class="{ 'asset-row--playing': isSfxPlaying(item) }"
          >
            <button
              type="button"
              class="asset-row__play"
              :aria-pressed="isSfxPlaying(item)"
              :aria-label="`试听音效「${item.name}」`"
              @click="handlePlaySfx(item)"
            >
              <base-icon
                :icon="isSfxPlaying(item) ? 'Pause' : 'Play'"
                :size="15"
                fill="currentColor"
                aria-hidden="true"
              />
            </button>

            <div class="asset-row__body">
              <div class="asset-row__head">
                <strong class="asset-row__name" :title="item.name">{{ item.name }}</strong>
                <span class="asset-row__pill">{{ item.category }}</span>
                <span class="asset-row__source" :class="{ 'asset-row__source--local': item.source === 'local' }">
                  {{ item.source === 'builtin' ? '内置' : '本地导入' }}
                </span>
              </div>
              <div class="asset-row__meta">
                <span class="asset-row__kw" :title="item.keywords.join('、')">
                  匹配词：{{ item.keywords.join(' · ') }}
                </span>
              </div>
            </div>

            <div class="asset-row__wave" aria-hidden="true">
              <span
                v-for="(bar, idx) in item.wave"
                :key="idx"
                class="asset-row__bar"
                :style="{ height: `${Math.max(16, bar)}%` }"
              />
            </div>

            <span class="asset-row__mode" :class="{ 'asset-row__mode--loop': item.loop }">
              {{ item.loop ? '↻ 循环' : '单次' }}
            </span>

            <div class="asset-row__spec u-tabular">
              <strong>{{ item.durationSec.toFixed(1) }}s</strong>
              <span>{{ item.format }} · {{ item.sizeLabel }}</span>
            </div>

            <div class="asset-row__ops">
              <base-button
                v-if="item.source === 'local'"
                variant="icon"
                size="sm"
                title="删除本地导入音效"
                aria-label="删除本地导入音效"
                @click="handleDeleteSfx(item)"
              >
                <base-icon icon="Trash2" :size="14" aria-hidden="true" />
              </base-button>
              <span v-else class="asset-row__lock" title="L1 基础包只读，避免误删">基础包</span>
            </div>
          </li>
        </ul>
      </template>

      <!-- Tab 2：背景音乐（12 情绪） -->
      <template v-else>
        <base-empty v-if="!filteredBgm.length" class="asset-hub__empty" size="sm" title="没有找到匹配的背景音乐">
          <base-button variant="secondary" size="sm" @click="handleResetFilters">重置筛选</base-button>
        </base-empty>

        <ul v-else class="asset-hub__list">
          <li
            v-for="item in filteredBgm"
            :key="item.id"
            class="asset-row"
            :class="{ 'asset-row--playing': isBgmPlaying(item) }"
          >
            <button
              type="button"
              class="asset-row__play"
              :aria-pressed="isBgmPlaying(item)"
              :aria-label="`试听背景音乐「${item.name}」`"
              @click="handlePlayBgm(item)"
            >
              <base-icon
                :icon="isBgmPlaying(item) ? 'Pause' : 'Play'"
                :size="15"
                fill="currentColor"
                aria-hidden="true"
              />
            </button>

            <div class="asset-row__body">
              <div class="asset-row__head">
                <strong class="asset-row__name" :title="item.name">{{ item.name }}</strong>
                <span class="asset-row__pill asset-row__pill--mood">{{ item.mood }}</span>
                <span class="asset-row__source" :class="{ 'asset-row__source--local': item.source === 'local' }">
                  {{ item.source === 'builtin' ? '内置 CC0' : '本地导入' }}
                </span>
              </div>
              <div class="asset-row__meta">
                <span class="asset-row__kw" :title="item.sceneHint">{{ item.sceneHint }}</span>
              </div>
            </div>

            <span class="asset-row__mode" :class="{ 'asset-row__mode--loop': item.loop }">
              {{ item.loop ? '↻ 循环铺底' : '单次' }}
            </span>

            <div class="asset-row__spec u-tabular">
              <strong>{{ formatBgmClock(item.durationSec) }}</strong>
              <span>{{ item.format }} · {{ item.sizeLabel }}</span>
            </div>

            <div class="asset-row__ops">
              <base-button
                v-if="item.source === 'local'"
                variant="icon"
                size="sm"
                title="删除本地导入音乐"
                aria-label="删除本地导入音乐"
                @click="handleDeleteBgm(item)"
              >
                <base-icon icon="Trash2" :size="14" aria-hidden="true" />
              </base-button>
              <span v-else class="asset-row__lock" title="L1 基础包只读，避免误删">基础包</span>
            </div>
          </li>
        </ul>
      </template>

      <!-- 底部外部找素材轻引导 -->
      <footer class="asset-guide">
        <div class="asset-guide__info">
          <base-icon icon="Compass" :size="16" class="asset-guide__icon" aria-hidden="true" />
          <div>
            <strong>想扩充更多专属{{ activeTab === 'sfx' ? '音效' : '背景音乐' }}？</strong>
            <p>
              安装包仅内置精简基础包以控制体积；你可以随时到常用素材站下载音频后点击右上角「导入本地素材」归档到本机工作目录，全作品终身复用。
            </p>
          </div>
        </div>

        <div class="asset-guide__links">
          <a href="https://www.aigei.com/sound/" target="_blank" rel="noopener noreferrer" class="asset-guide__link">
            <span>爱给网（国内推荐）</span>
            <base-icon icon="ArrowUpRight" :size="13" aria-hidden="true" />
          </a>
          <a
            v-if="activeTab === 'sfx'"
            href="https://freesound.org/"
            target="_blank"
            rel="noopener noreferrer"
            class="asset-guide__link"
          >
            <span>Freesound.org（CC0）</span>
            <base-icon icon="ArrowUpRight" :size="13" aria-hidden="true" />
          </a>
          <a
            v-else
            href="https://pixabay.com/music/"
            target="_blank"
            rel="noopener noreferrer"
            class="asset-guide__link"
          >
            <span>Pixabay Music（免费商用）</span>
            <base-icon icon="ArrowUpRight" :size="13" aria-hidden="true" />
          </a>
        </div>
      </footer>
    </section>

    <asset-import-dialog v-model="isImportDialogOpen" :initial-kind="activeTab" />
  </base-page>
</template>

<script setup lang="ts">
import AssetImportDialog from '@/components/business/asset-import-dialog/index.vue';
import { useAssetLibrary } from './composables/use-asset-library';

const {
  assetsStore,
  activeTab,
  keyword,
  selectedSfxCategory,
  selectedBgmMood,
  sourceFilter,
  loopFilter,
  isImportDialogOpen,
  tabOptions,
  sourceOptions,
  loopOptions,
  sfxCategoryChips,
  bgmMoodChips,
  filteredSfx,
  filteredBgm,
  isSfxPlaying,
  isBgmPlaying,
  handlePlaySfx,
  handlePlayBgm,
  handleDeleteSfx,
  handleDeleteBgm,
  handleResetFilters,
  formatBgmClock,
} = useAssetLibrary();
</script>

<style lang="scss" src="./index.scss" scoped></style>
