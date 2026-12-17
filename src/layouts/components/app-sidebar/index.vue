<template>
  <aside class="app-sidebar" :class="{ 'app-sidebar--collapsed': props.isCollapsed }" aria-label="工作台导航">
    <div class="app-sidebar__head">
      <button type="button" class="app-sidebar__brand" title="回到创作平台" @click="emits('select-home')">
        <img :src="foleyLogo" alt="FoleyStage" class="app-sidebar__logo" />
        <span v-if="!props.isCollapsed" class="app-sidebar__brand-name">FoleyStage</span>
      </button>

      <base-button
        variant="icon"
        size="sm"
        class="app-sidebar__fold-btn"
        :title="props.isCollapsed ? '展开侧栏' : '收起侧栏'"
        :aria-label="props.isCollapsed ? '展开侧栏' : '收起侧栏'"
        @click="emits('toggle-collapse')"
      >
        <base-icon :icon="props.isCollapsed ? 'PanelLeftOpen' : 'PanelLeftClose'" :size="17" :stroke-width="1.75" />
      </base-button>
    </div>

    <div class="app-sidebar__primary-wrap">
      <button
        type="button"
        class="app-sidebar__primary-item"
        :class="{ 'app-sidebar__primary-item--active': props.activeTarget.kind === 'home' }"
        :title="props.isCollapsed ? '创作平台' : undefined"
        @click="emits('select-home')"
      >
        <span class="app-sidebar__icon">
          <base-icon icon="LayoutGrid" :size="18" :stroke-width="1.8" aria-hidden="true" />
        </span>
        <span v-if="!props.isCollapsed" class="app-sidebar__label">创作平台</span>
      </button>
    </div>

    <base-scrollbar class="app-sidebar__scroll" view-class="app-sidebar__nav" tag="nav">
      <section class="app-sidebar__group app-sidebar__group--separated" aria-label="创作工坊">
        <button
          type="button"
          class="app-sidebar__item"
          :class="{ 'app-sidebar__item--active': isDramaArea }"
          :title="props.isCollapsed ? '有声剧' : undefined"
          @click="emits('select-dramas')"
        >
          <span class="app-sidebar__icon">
            <base-icon icon="Headphones" :size="18" :stroke-width="1.75" aria-hidden="true" />
          </span>
          <span v-if="!props.isCollapsed" class="app-sidebar__label">有声剧</span>
        </button>

        <button
          type="button"
          class="app-sidebar__item"
          :class="{ 'app-sidebar__item--active': props.activeTarget.kind === 'voice-clone' }"
          :title="props.isCollapsed ? '音色克隆' : undefined"
          @click="emits('select-voice-clone')"
        >
          <span class="app-sidebar__icon">
            <base-icon icon="AudioWaveform" :size="18" :stroke-width="1.75" aria-hidden="true" />
          </span>
          <span v-if="!props.isCollapsed" class="app-sidebar__label">音色克隆</span>
        </button>

        <button
          type="button"
          class="app-sidebar__item"
          :class="{ 'app-sidebar__item--active': isNovelArea }"
          :title="props.isCollapsed ? '小说创作' : undefined"
          @click="emits('select-novels')"
        >
          <span class="app-sidebar__icon">
            <base-icon icon="BookOpenText" :size="18" :stroke-width="1.75" aria-hidden="true" />
          </span>
          <span v-if="!props.isCollapsed" class="app-sidebar__label">小说创作</span>
        </button>
      </section>

      <section
        v-if="!props.isCollapsed && props.recentEpisodes.length > 0"
        class="app-sidebar__group app-sidebar__group--recent"
        aria-label="最近编辑"
      >
        <h2 class="app-sidebar__group-title">最近编辑</h2>
        <div v-for="item in props.recentEpisodes" :key="item.episodeId" class="app-sidebar__recent-row">
          <button
            type="button"
            class="app-sidebar__recent-item"
            :class="{
              'app-sidebar__recent-item--active':
                props.activeTarget.kind === 'episode' && props.activeTarget.episodeId === item.episodeId,
            }"
            @click="emits('select-episode', item.dramaId, item.episodeId)"
          >
            <span class="app-sidebar__recent-title">{{ item.dramaTitle }} · {{ item.episodeTitle }}</span>
            <span class="app-sidebar__recent-meta u-tabular">{{ item.durationText }}</span>
          </button>
        </div>
      </section>
    </base-scrollbar>

    <div class="app-sidebar__footer">
      <button
        type="button"
        class="app-sidebar__foot-item"
        :class="{ 'app-sidebar__foot-item--active': props.isSettingsOpen }"
        title="设置"
        @click="emits('open-settings')"
      >
        <span class="app-sidebar__icon">
          <base-icon icon="Settings" :size="18" :stroke-width="1.75" aria-hidden="true" />
        </span>
        <span v-if="!props.isCollapsed" class="app-sidebar__label">设置</span>
      </button>
    </div>
  </aside>
</template>

<script setup lang="ts">
import foleyLogo from '@/assets/images/foleystage.svg';
import type { ActiveNavTarget } from '@/types';

interface RecentEpisodeNav {
  dramaId: string;
  dramaTitle: string;
  episodeId: string;
  episodeTitle: string;
  durationText: string;
}

interface Props {
  recentEpisodes: readonly RecentEpisodeNav[];
  activeTarget: ActiveNavTarget;
  isCollapsed: boolean;
  isSettingsOpen: boolean;
}

interface Emits {
  'select-home': [];
  'select-dramas': [];
  'select-voice-clone': [];
  'select-novels': [];
  'select-episode': [dramaId: string, episodeId: string];
  'toggle-collapse': [];
  'open-settings': [];
}

const props = defineProps<Props>();
const emits = defineEmits<Emits>();

const isDramaArea = computed(
  () =>
    props.activeTarget.kind === 'dramas' ||
    props.activeTarget.kind === 'drama-create' ||
    props.activeTarget.kind === 'drama-detail'
);

const isNovelArea = computed(() => props.activeTarget.kind === 'novels' || props.activeTarget.kind === 'novel-editor');
</script>

<style lang="scss" src="./index.scss" scoped></style>
