<template>
  <base-page ref="page" @reach-bottom="loadMore">
    <section class="library-hub asset-hub" aria-label="素材">
      <header class="library-tabs">
        <div class="library-tabs__list" role="tablist" aria-label="素材类型">
          <button
            v-for="tab in tabOptions"
            :key="tab.value"
            type="button"
            role="tab"
            class="library-tabs__item"
            :aria-selected="activeTab === tab.value"
            @click="activeTab = tab.value"
          >
            {{ tab.label }}<span class="library-tabs__count u-tabular">{{ tab.count }}</span>
          </button>
        </div>
        <div class="asset-hub__actions">
          <base-button size="sm" variant="secondary" @click="guideOpen = true">
            <base-icon icon="Compass" :size="15" aria-hidden="true" />素材获取
          </base-button>
          <base-button
            v-if="!batching"
            size="sm"
            variant="primary"
            :disabled="!assetsStore.ready"
            @click="isImportDialogOpen = true"
          >
            <base-icon icon="Upload" :size="15" aria-hidden="true" />新增{{ typeLabel }}
          </base-button>
        </div>
      </header>
      <div class="library-hub__tools">
        <div class="library-hub__filters">
          <base-select
            v-model="group"
            class="library-hub__filter"
            :class="{ 'library-hub__filter--active': group !== 'all' }"
            :options="groupOptions"
            size="sm"
            variant="ghost"
            :dropdown-min-width="120"
            :aria-label="activeTab === 'sfx' ? '筛选分类' : '筛选情绪'"
          />
          <base-select
            v-model="sourceFilter"
            class="library-hub__filter"
            :class="{ 'library-hub__filter--active': sourceFilter !== 'all' }"
            :options="sourceOptions"
            size="sm"
            variant="ghost"
            :dropdown-min-width="120"
            aria-label="筛选来源"
          />
          <base-select
            v-model="loopFilter"
            class="library-hub__filter"
            :class="{ 'library-hub__filter--active': loopFilter !== 'all' }"
            :options="loopOptions"
            size="sm"
            variant="ghost"
            :dropdown-min-width="120"
            aria-label="筛选播放模式"
          />
        </div>
        <div class="library-hub__search">
          <base-input
            v-model="keyword"
            class="library-hub__input"
            size="sm"
            clearable
            :aria-label="'搜索' + typeLabel"
            :placeholder="activeTab === 'sfx' ? '搜索音效名称、匹配词' : '搜索曲名、情绪或场景'"
          >
            <template #suffix><base-icon icon="Search" :size="15" aria-hidden="true" /></template>
          </base-input>
          <base-button size="sm" variant="secondary" @click="reset"
            ><base-icon icon="RotateCcw" :size="14" aria-hidden="true" />重置</base-button
          >
          <base-button
            v-if="!batching"
            size="sm"
            variant="secondary"
            :disabled="!rows.length || !assetsStore.ready"
            @click="batching = true"
          >
            <base-icon icon="ListChecks" :size="15" aria-hidden="true" />批量操作
          </base-button>
        </div>
      </div>
      <base-empty v-if="assetsStore.loadFailed" class="library-hub__empty" title="素材库读取失败">
        <base-button variant="secondary" size="sm" @click="assetsStore.loadCatalog()">重试</base-button>
      </base-empty>
      <base-empty v-else-if="!assetsStore.ready" class="library-hub__empty" title="正在读取素材库" />
      <base-empty
        v-else-if="!rows.length"
        class="library-hub__empty"
        size="sm"
        :title="hasFilter ? '没有找到匹配的' + typeLabel : '暂无' + typeLabel"
      >
        <base-button v-if="hasFilter" variant="secondary" size="sm" @click="reset">清空筛选</base-button>
      </base-empty>
      <ul v-else class="asset-hub__list">
        <li
          v-for="item in rows"
          :key="item.id"
          class="asset-row"
          :class="{
            'asset-row--playing': !batching && playing(item),
            'asset-row--checked': batching && selectedIds.has(item.id),
          }"
        >
          <label v-if="batching" class="asset-row__select">
            <input
              v-model="selectedIds"
              type="checkbox"
              class="library-check"
              :value="item.id"
              :aria-label="'选择素材' + item.name"
            />
          </label>
          <button
            v-else
            type="button"
            class="asset-row__play"
            :aria-pressed="playing(item)"
            :aria-label="(playing(item) ? '暂停' : '试听') + typeLabel + '「' + item.name + '」'"
            @click="play(item)"
          >
            <base-icon :icon="playing(item) ? 'Pause' : 'Play'" :size="15" fill="currentColor" aria-hidden="true" />
          </button>
          <div class="asset-row__body">
            <div class="asset-row__head">
              <strong class="asset-row__name" :title="item.name">{{ item.name }}</strong>
              <span class="asset-row__pill" :class="{ 'asset-row__pill--mood': 'mood' in item }">{{
                'category' in item ? item.category : item.mood
              }}</span>
              <span class="asset-row__source" :class="{ 'asset-row__source--local': item.source === 'local' }">{{
                item.source === 'builtin' ? '内置' : '本地导入'
              }}</span>
            </div>
            <div class="asset-row__meta">
              <span class="asset-row__kw" :title="description(item)">{{ description(item) }}</span>
            </div>
          </div>
          <div v-if="'wave' in item" class="asset-row__wave" aria-hidden="true">
            <span
              v-for="(bar, idx) in item.wave"
              :key="idx"
              class="asset-row__bar"
              :style="{ height: Math.max(16, bar) + '%' }"
            />
          </div>
          <span class="asset-row__mode" :class="{ 'asset-row__mode--loop': item.loop }">{{
            item.loop ? (activeTab === 'sfx' ? '↻ 循环' : '↻ 循环铺底') : '单次'
          }}</span>
          <div class="asset-row__spec u-tabular" :title="spec(item)">{{ spec(item) }}</div>
          <div class="asset-row__ops">
            <base-button
              v-if="!batching"
              variant="icon"
              size="sm"
              :title="'删除' + typeLabel"
              :aria-label="'删除' + typeLabel + '「' + item.name + '」'"
              @click="remove(item)"
            >
              <base-icon icon="Trash2" :size="15" aria-hidden="true" />
            </base-button>
          </div>
        </li>
      </ul>
    </section>
    <template #footer>
      <transition name="library-batch">
        <footer
          v-if="batching"
          class="library-batch"
          :class="{ 'library-batch--with-player': player.currentTrack.value }"
          aria-label="素材批量操作"
        >
          <label class="library-batch__all">
            <input
              class="library-check"
              type="checkbox"
              :checked="allSelected"
              :indeterminate="!!selected.length && !allSelected"
              :disabled="!rows.length"
              @change="toggleAll"
            />
            全选
          </label>
          <span class="library-batch__count u-tabular" aria-live="polite"
            >已选 <strong>{{ selected.length }}</strong> / {{ rows.length }}</span
          >
          <base-button size="sm" variant="ghost" @click="exitBatch">取消</base-button>
          <base-button size="sm" variant="danger" :disabled="!selected.length" @click="remove()">
            <base-icon icon="Trash2" :size="14" aria-hidden="true" />批量删除
          </base-button>
        </footer>
      </transition>
    </template>
    <asset-import-dialog
      v-model="isImportDialogOpen"
      :initial-kind="activeTab"
      lock-kind
      @imported-sfx="afterImport"
      @imported-bgm="afterImport"
    />
    <base-dialog v-model="guideOpen" title="素材获取" :width="480" align-center>
      <div class="asset-guide">
        <p>从以下网站下载到本机，再回到这里点击「新增{{ typeLabel }}」导入。</p>
        <a
          v-for="site in sites"
          :key="site.name"
          :href="site.url"
          target="_blank"
          rel="noopener noreferrer"
          class="asset-guide__link"
        >
          <strong>{{ site.name }}</strong
          ><span>{{ site.detail }}</span>
          <base-icon icon="ArrowUpRight" :size="16" aria-hidden="true" />
        </a>
        <p>使用前请核对每份素材的授权范围、署名要求和商用条件。</p>
      </div>
    </base-dialog>
  </base-page>
</template>

<script setup lang="ts">
import AssetImportDialog from '@/components/business/asset-import-dialog/index.vue';
import { useAssetLibrary } from './composables/use-asset-library';

const {
  assetsStore,
  activeTab,
  typeLabel,
  tabOptions,
  keyword,
  group,
  sourceFilter,
  loopFilter,
  groupOptions,
  sourceOptions,
  loopOptions,
  isImportDialogOpen,
  guideOpen,
  sites,
  hasFilter,
  rows,
  loadMore,
  selectedIds,
  selected,
  allSelected,
  toggleAll,
  batching,
  exitBatch,
  player,
  playing,
  play,
  remove,
  reset,
  description,
  spec,
  afterImport,
  page,
} = useAssetLibrary();
</script>

<style lang="scss" src="./index.scss" scoped></style>
