<template>
  <div class="app-shell">
    <app-titlebar :is-collapsed="isSidebarCollapsed" @toggle-collapse="handleToggleSidebar" />
    <div class="app-shell__body">
      <app-sidebar
        id="app-sidebar"
        :recent-episodes="recentEpisodes"
        :is-collapsed="isSidebarCollapsed"
        :is-settings-open="isSettingsOpen"
        @open-settings="handleOpenSettings"
      />
      <main class="app-shell__workspace" aria-label="主工作区">
        <router-view />
      </main>
    </div>
    <settings-dialog v-if="isSettingsOpen" @close="handleCloseSettings" />
    <startup-check-dialog />
  </div>
</template>

<script setup lang="ts">
import SettingsDialog from '@/components/business/settings-dialog/index.vue';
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

const settingsStore = useSettingsStore();
const { shouldPromptOnStartup } = storeToRefs(settingsStore);
const { openStartupCheck } = settingsStore;

onMounted(() => {
  if (shouldPromptOnStartup.value) {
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
