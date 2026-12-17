<template>
  <div class="app-shell">
    <app-sidebar
      :recent-episodes="appStore.recentEpisodes"
      :active-target="activeTarget"
      :is-collapsed="appStore.isSidebarCollapsed"
      :is-settings-open="appStore.isSettingsOpen"
      @select-home="handleGoHome"
      @select-dramas="handleGoDramas"
      @select-voice-clone="handleGoVoiceClone"
      @select-novels="handleGoNovels"
      @select-episode="handleGoEpisode"
      @toggle-collapse="appStore.toggleSidebar"
      @open-settings="appStore.openSettings"
    />

    <div class="app-shell__stage" :class="{ 'app-shell__stage--editor': isEditorWorkspace }">
      <app-titlebar
        :context-label="contextLabel"
        :context-meta="contextMeta"
        :show-back-action="showBackAction"
        :is-editor="isEditorWorkspace"
        @back="handleBack"
      />

      <main
        class="app-shell__workspace"
        :class="{ 'app-shell__workspace--editor': isEditorWorkspace }"
        aria-label="主工作区"
      >
        <router-view v-if="isEditorWorkspace" />
        <base-scrollbar v-else class="app-shell__scroll" view-class="app-shell__workspace-view">
          <router-view />
        </base-scrollbar>
      </main>
    </div>

    <settings-dialog v-if="appStore.isSettingsOpen" @close="appStore.closeSettings" />
  </div>
</template>

<script setup lang="ts">
import AppSidebar from './components/app-sidebar/index.vue';
import AppTitlebar from './components/app-titlebar/index.vue';
import SettingsDialog from '@/components/business/settings-dialog/index.vue';
import { useAppStore } from '@/stores/app';
import type { ActiveNavTarget } from '@/types';

const route = useRoute();
const router = useRouter();
const appStore = useAppStore();

const activeTarget = computed<ActiveNavTarget>(() => {
  if (route.name === 'dramas') {
    return { kind: 'dramas' };
  }
  if (route.name === 'drama-create') {
    return { kind: 'drama-create' };
  }
  if (route.name === 'drama-detail') {
    return { kind: 'drama-detail', dramaId: String(route.params.dramaId ?? '') };
  }
  if (route.name === 'episode') {
    return {
      kind: 'episode',
      dramaId: String(route.params.dramaId ?? ''),
      episodeId: String(route.params.episodeId ?? ''),
    };
  }
  if (route.name === 'voice-clone') {
    return { kind: 'voice-clone' };
  }
  if (route.name === 'novels') {
    return { kind: 'novels' };
  }
  if (route.name === 'novel-editor') {
    return { kind: 'novel-editor', novelId: String(route.params.novelId ?? '') };
  }
  return { kind: 'home' };
});

const isEditorWorkspace = computed(
  () => activeTarget.value.kind === 'episode' || activeTarget.value.kind === 'novel-editor'
);

const showBackAction = computed(
  () =>
    activeTarget.value.kind === 'drama-create' ||
    activeTarget.value.kind === 'drama-detail' ||
    activeTarget.value.kind === 'episode' ||
    activeTarget.value.kind === 'novel-editor'
);

const contextLabel = computed(() => {
  const target = activeTarget.value;
  if (target.kind === 'dramas') return '有声剧';
  if (target.kind === 'drama-create') return '新建有声剧';
  if (target.kind === 'drama-detail' && target.dramaId) {
    return appStore.getDramaById(target.dramaId)?.title ?? '有声剧详情';
  }
  if (target.kind === 'episode' && target.dramaId && target.episodeId) {
    const drama = appStore.getDramaById(target.dramaId);
    const ep = appStore.getEpisodeById(target.dramaId, target.episodeId);
    return drama && ep ? `${drama.title} · ${ep.title}` : '有声剧导演台';
  }
  if (target.kind === 'voice-clone') return '音色克隆';
  if (target.kind === 'novels') return '小说创作';
  if (target.kind === 'novel-editor' && target.novelId) {
    return appStore.getNovelById(target.novelId)?.title ?? '小说写作台';
  }
  return '创作平台';
});

const contextMeta = computed(() => {
  const target = activeTarget.value;
  if (target.kind === 'home') return `本地共 ${appStore.dramas.length + appStore.novels.length} 部作品`;
  if (target.kind === 'dramas') return `本地共 ${appStore.dramas.length} 部`;
  if (target.kind === 'drama-detail' && target.dramaId) {
    const drama = appStore.getDramaById(target.dramaId);
    return drama
      ? `${drama.sourceType === 'novel' ? '关联本地小说' : '自带文案'} · ${drama.episodes.length} 章节`
      : undefined;
  }
  if (target.kind === 'episode' && target.dramaId && target.episodeId) {
    const ep = appStore.getEpisodeById(target.dramaId, target.episodeId);
    return ep ? `${ep.lineCount} 句 · ${ep.durationText}` : undefined;
  }
  if (target.kind === 'novel-editor' && target.novelId) {
    const novel = appStore.getNovelById(target.novelId);
    return novel ? `${novel.genre} · ${novel.chapters.length} 章` : undefined;
  }
  return undefined;
});

const handleBack = (): void => {
  const target = activeTarget.value;
  if (target.kind === 'episode' && target.dramaId) {
    void router.push({ name: 'drama-detail', params: { dramaId: target.dramaId } });
    return;
  }
  if (target.kind === 'novel-editor') {
    void router.push({ name: 'novels' });
    return;
  }
  if (target.kind === 'drama-create' || target.kind === 'drama-detail') {
    void router.push({ name: 'dramas' });
    return;
  }
  void router.push({ name: 'home' });
};

const handleGoHome = (): void => {
  void router.push({ name: 'home' });
};

const handleGoDramas = (): void => {
  void router.push({ name: 'dramas' });
};

const handleGoVoiceClone = (): void => {
  void router.push({ name: 'voice-clone' });
};

const handleGoNovels = (): void => {
  void router.push({ name: 'novels' });
};

const handleGoEpisode = (dramaId: string, episodeId: string): void => {
  void router.push({ name: 'episode', params: { dramaId, episodeId } });
};
</script>

<style lang="scss" scoped>
.app-shell {
  display: flex;
  width: 100%;
  height: 100%;
  background-color: var(--bg-canvas);
  color: var(--text-primary);
  overflow: hidden;

  &__stage {
    position: relative;
    isolation: isolate;
    display: flex;
    flex-direction: column;
    flex: 1;
    min-width: 0;
    height: 100%;
    background-color: var(--bg-canvas);

    &--editor {
      background-color: var(--bg-editor-canvas);
    }
  }

  &__workspace {
    display: flex;
    flex-direction: column;
    flex: 1;
    width: 100%;
    min-width: 0;
    min-height: 0;
    overflow: hidden;

    &--editor {
      padding: 8px;
    }
  }

  &__scroll {
    flex: 1;
    min-height: 0;
  }

  :deep(.app-shell__workspace-view) {
    display: flex;
    flex-direction: column;
    min-height: 100%;
    padding: 4px 20px 24px;
  }
}
</style>
