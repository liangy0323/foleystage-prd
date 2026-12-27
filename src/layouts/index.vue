<template>
  <div class="app-shell">
    <app-titlebar :is-collapsed="isSidebarCollapsed" @toggle-collapse="handleToggleSidebar">
      <template v-if="isSettingsOpen" #navigation>
        <img class="app-shell__logo" :src="foleyLogo" alt="FoleyStage" />
      </template>
    </app-titlebar>
    <!-- 保持创作页挂载，返回时沿用原来的草稿、滚动位置和播放状态。 -->
    <div v-show="!isSettingsOpen" class="app-shell__body">
      <app-sidebar
        id="app-sidebar"
        :recent-episodes="recentEpisodes"
        :is-collapsed="isSidebarCollapsed"
        @open-settings="handleOpenSettings"
      />
      <main class="app-shell__workspace" aria-label="主工作区">
        <router-view :key="$route.fullPath" />
      </main>
    </div>
    <app-settings v-if="isSettingsOpen" @close="handleCloseSettings" />
    <task-center v-show="!isSettingsOpen" />
    <startup-check-dialog />
  </div>
</template>

<script setup lang="ts">
import foleyLogo from '@/assets/images/foleystage.svg';
import TaskCenter from '@/components/business/task-center/index.vue';
import AppSettings from './components/app-settings/index.vue';
import StartupCheckDialog from '@/components/business/startup-check-dialog/index.vue';
import AppSidebar from './components/app-sidebar/index.vue';
import AppTitlebar from './components/app-titlebar/index.vue';
import { useAppStore, useSettingsStore } from '@/stores';

const appStore = useAppStore();
const { isSidebarCollapsed, recentEpisodes, isSettingsOpen } = storeToRefs(appStore);
const {
  toggleSidebar: handleToggleSidebar,
  openSettings: handleOpenSettings,
  closeSettings: handleCloseSettings,
} = appStore;

const route = useRoute();
const settingsStore = useSettingsStore();
const { shouldPromptOnStartup } = storeToRefs(settingsStore);
const { openStartupCheck } = settingsStore;

onMounted(() => {
  if (route.name !== 'prepare-preview' && shouldPromptOnStartup.value) {
    openStartupCheck();
  }
});
</script>

<style lang="scss" scoped>
.app-shell {
  display: flex;
  flex-direction: column;
  width: 100%;
  height: 100%;
  overflow: hidden;
  color: var(--text-primary);

  &__logo {
    width: 24px;
    height: 24px;
    margin-left: 6px;
  }

  &__body {
    display: flex;
    flex: 1;
    min-height: 0;
  }

  &__workspace {
    position: relative;
    isolation: isolate;
    background-color: var(--bg-workspace);
    border-top: 1px solid var(--border-subtle);
    border-left: 1px solid var(--border-subtle);
    border-top-left-radius: var(--radius-md);
    flex: 1;
    min-width: 0;
    overflow: hidden;
  }
}
</style>
