<template>
  <div class="app-settings">
    <aside class="app-settings__sidebar" aria-label="设置">
      <button type="button" class="app-settings__back" @click="emits('close')">
        <base-icon icon="ArrowLeft" :size="16" aria-hidden="true" />
        返回工作区
      </button>
      <base-scrollbar class="app-settings__menu">
        <div role="tablist" aria-label="设置分类" aria-orientation="vertical" @keydown="handleOptionNavigation">
          <template v-for="tab in tabs" :key="tab.id">
            <div v-if="tab.group" class="app-settings__group">{{ tab.group }}</div>
            <button
              :id="'settings-tab-' + tab.id"
              ref="tabRefs"
              role="tab"
              aria-controls="settings-panel"
              :aria-selected="settingsTab === tab.id"
              :tabindex="settingsTab === tab.id ? 0 : -1"
              type="button"
              class="app-settings__tab"
              @click="settingsTab = tab.id"
            >
              <base-icon :icon="tab.icon" :size="19" :stroke-width="1.8" aria-hidden="true" />
              {{ tab.label }}
            </button>
          </template>
        </div>
      </base-scrollbar>
    </aside>

    <main class="app-settings__workspace" aria-label="应用设置">
      <base-scrollbar :key="settingsTab">
        <div
          id="settings-panel"
          role="tabpanel"
          :aria-labelledby="'settings-tab-' + settingsTab"
          class="app-settings__content"
          :class="{ 'app-settings__content--with-player': currentTrack }"
        >
          <header class="app-settings__head">
            <div>
              <h1>{{ currentTab.label }}</h1>
              <p>{{ currentTab.description }}</p>
            </div>
            <div v-if="settingsTab === 'models'" class="app-settings__actions">
              <base-button variant="ghost" size="sm" @click="previewEmpty = !previewEmpty">
                {{ previewEmpty ? (needsFirstModel ? '查看预设列表' : '返回模型列表') : '预览空态' }}
              </base-button>
              <base-button v-if="!previewEmpty" variant="primary" @click="addingModel = true">
                <base-icon icon="Plus" :size="16" aria-hidden="true" />新增模型
              </base-button>
            </div>
          </header>

          <model-panel
            v-if="settingsTab === 'models'"
            v-model:adding="addingModel"
            v-model:preview-empty="previewEmpty"
            :proxy-options="proxyModeOptions"
          />
          <speech-panel v-else-if="settingsTab === 'speech'" :proxy-options="proxyModeOptions" />

          <template v-else-if="settingsTab === 'proxy'">
            <section class="settings-section">
              <h2>全局代理</h2>
              <settings-row label="代理地址" description="仅对已选择「全局代理」的服务生效">
                <base-input
                  class="settings-section__input"
                  :model-value="globalProxyUrl"
                  aria-label="全局代理地址"
                  placeholder="http://127.0.0.1:7897"
                  @update:model-value="updateGlobalProxy"
                />
              </settings-row>
            </section>
            <section class="settings-section">
              <h2>服务连接方式</h2>
              <settings-row
                v-for="item in connections"
                :key="item.label"
                :label="item.label"
                :description="item.config.proxyMode === 'custom' ? item.config.customProxyUrl : undefined"
              >
                <base-button size="sm" variant="ghost" @click="settingsTab = item.tab"
                  >{{ proxyLabel(item.config.proxyMode) }}<base-icon icon="ChevronRight" :size="15"
                /></base-button>
              </settings-row>
              <settings-row label="联网检索" description="创作时可检索背景资料">
                <span class="settings-section__muted">默认开启</span>
              </settings-row>
            </section>
          </template>

          <section v-else-if="settingsTab === 'export'" class="settings-section">
            <h2>成片与字幕</h2>
            <settings-row label="音频格式">
              <base-segmented
                :model-value="exportConfig.defaultFormat"
                :options="exportFormatOptions"
                aria-label="默认封装格式"
                @update:model-value="handleExportFormatChange"
              />
            </settings-row>
            <settings-row label="响度标准化" description="统一成片的整体音量">
              <base-segmented
                :model-value="exportConfig.defaultLoudness"
                :options="loudnessOptions"
                aria-label="默认响度目标"
                @update:model-value="handleLoudnessChange"
              />
            </settings-row>
            <settings-row label="同步导出字幕" description="根据最终混音时间轴生成同名 .lrc 文件">
              <base-switch
                :model-value="exportConfig.exportLrcSubtitle"
                aria-label="同步导出同名 .lrc 时间轴字幕"
                @update:model-value="handleLrcSubtitleToggle"
              />
            </settings-row>
          </section>

          <template v-else-if="settingsTab === 'storage'">
            <section class="settings-section">
              <h2>本地工作目录</h2>
              <settings-row label="根目录">
                <base-input
                  class="settings-section__input"
                  :model-value="workspaceRoot"
                  aria-label="工作根目录"
                  @change="handleWorkspaceRootChange"
                />
                <base-button size="sm" variant="secondary" @click="handleResetWorkspaceRoot">恢复默认</base-button>
              </settings-row>
              <settings-row v-for="dir in workspaceSubDirs" :key="dir.name" :label="dir.label">
                <span class="settings-section__path">{{ dir.path }}</span>
              </settings-row>
            </section>
            <section class="settings-section">
              <h2>缓存管理</h2>
              <settings-row label="临时音频缓存" description="清理试听与中间切片，保留工程原稿和参考干声">
                <span class="settings-section__muted u-tabular"
                  >{{ formattedCacheSize }}{{ lastCacheClearedAt ? ' · ' + lastCacheClearedAt + '清理' : '' }}</span
                >
                <base-button size="sm" variant="secondary" :disabled="cacheBytes === 0" @click="handleClearCache">{{
                  cacheBytes === 0 ? '已清理' : '清理缓存'
                }}</base-button>
              </settings-row>
            </section>
          </template>

          <section v-else class="settings-section">
            <h2>应用信息</h2>
            <settings-row label="FoleyStage 幕声" :description="'当前版本 v' + appVersion + '-prd'">
              <span role="status" class="settings-section__muted">
                {{ updateStatus === 'current' ? '已是最新版本（模拟）' : '' }}
              </span>
              <base-button
                size="sm"
                variant="secondary"
                :loading="updateStatus === 'checking'"
                @click="checkForUpdates"
              >
                <base-icon v-if="updateStatus !== 'checking'" icon="RefreshCw" :size="15" aria-hidden="true" />
                {{ updateStatus === 'checking' ? '检查中…' : '检查更新' }}
              </base-button>
            </settings-row>
            <settings-row label="运行环境" :description="readyCheckCount + ' / ' + startupChecks.length + ' 项已就绪'">
              <base-button size="sm" variant="secondary" @click="openStartupCheck"
                ><base-icon icon="ShieldCheck" :size="15" />运行环境检测</base-button
              >
            </settings-row>
            <settings-row
              label="音频与隐私"
              description="网页原型不会上传原稿或参考干声。正式合成与样音上传需要单独确认。"
            />
          </section>
        </div>
      </base-scrollbar>
    </main>
  </div>
</template>

<script setup lang="ts">
import { version as appVersion } from '../../../../package.json';
import SpeechPanel from './speech-panel.vue';
import ModelPanel from './model-panel.vue';
import SettingsRow from './settings-row.vue';
import { confirmDialog, toast, useAudioPlayer, useEscapeStack } from '@/composables';
import { formatStorageSize, useAppStore, useSettingsStore } from '@/stores';
import type { ExportFormat, LoudnessTarget, LucideIconName, ProxyMode, SegmentedOption, SettingsTabId } from '@/types';
import { handleOptionNavigation } from '@/utils';

/**
 * 对外通知的事件及参数顺序
 */
interface Emits {
  /**
   * 请求关闭设置中心
   */
  close: [];
}

const emits = defineEmits<Emits>();

const { currentTrack } = useAudioPlayer();
const appStore = useAppStore();
const { workspaceRoot, settingsTab } = storeToRefs(appStore);

const settingsStore = useSettingsStore();
const {
  activeLlmProvider,
  qwenTts,
  globalProxyUrl,
  exportConfig,
  cacheBytes,
  lastCacheClearedAt,
  startupChecks,
  readyCheckCount,
} = storeToRefs(settingsStore);
const {
  updateGlobalProxy,
  updateWorkspaceRoot,
  resetWorkspaceRoot,
  updateExportConfig,
  clearAudioCache,
  openStartupCheck,
} = settingsStore;

const tabs: ReadonlyArray<{
  id: SettingsTabId;
  label: string;
  icon: LucideIconName;
  group?: string;
  description: string;
}> = [
  {
    id: 'models',
    group: 'AI 服务',
    label: '模型管理',
    icon: 'Cpu',
    description: '管理故事共创、剧本创作和 AI 导演使用的聊天模型。',
  },
  { id: 'speech', label: '语音服务', icon: 'AudioLines', description: '配置配音、音色设计与音色克隆使用的语音服务。' },
  { id: 'proxy', label: '网络代理', icon: 'Globe', description: '管理全局代理地址，查看各项服务的连接方式。' },
  {
    id: 'export',
    group: '应用',
    label: '导出设置',
    icon: 'FolderOutput',
    description: '设置单集导出的默认参数，导出时仍可单独调整。',
  },
  { id: 'storage', label: '存储管理', icon: 'FolderOpen', description: '管理作品的保存位置和临时音频文件。' },
  { id: 'about', group: '其他', label: '关于幕声', icon: 'Info', description: '查看应用版本与本机运行环境。' },
];

const proxyModeOptions: readonly SegmentedOption<ProxyMode>[] = [
  { value: 'direct', label: '直连' },
  { value: 'global', label: '全局代理' },
  { value: 'custom', label: '独立代理' },
];

const exportFormatOptions: readonly SegmentedOption<ExportFormat>[] = [
  { value: 'wav', label: 'WAV 母带' },
  { value: 'mp3', label: 'MP3 320k' },
  { value: 'flac', label: 'FLAC 无损' },
  { value: 'stems', label: '分轨打包' },
];

const loudnessOptions: readonly SegmentedOption<LoudnessTarget>[] = [
  { value: '-16', label: '-16 LUFS（播客）' },
  { value: '-14', label: '-14 LUFS（视频）' },
  { value: 'raw', label: '保持原始电平' },
];

const updateStatus = ref<'idle' | 'checking' | 'current'>('idle');
let updateTimer: number | undefined;

// 网页原型只演示检查流程，不请求发布服务。
const checkForUpdates = (): void => {
  if (updateStatus.value === 'checking') return;
  updateStatus.value = 'checking';
  updateTimer = window.setTimeout(() => {
    updateStatus.value = 'current';
  }, 800);
};

const resetUpdateCheck = (): void => {
  window.clearTimeout(updateTimer);
  updateStatus.value = 'idle';
};

const addingModel = ref(false);
// 初始预设仅提供接入模板，不代表用户已经添加模型。
const needsFirstModel = computed(
  () => !settingsStore.isLlmReady && !settingsStore.llmProviders.some((item) => item.presetId || item.apiKey.trim())
);
const previewEmpty = ref(needsFirstModel.value);
watch(
  () => settingsStore.llmProviders.length,
  () => {
    previewEmpty.value = needsFirstModel.value;
  }
);
const tabRefs = useTemplateRef<HTMLButtonElement[]>('tabRefs');
const trigger = document.activeElement;

useEscapeStack(true, () => emits('close'));

const currentTab = computed(() => tabs.find((item) => item.id === settingsTab.value) ?? tabs[0]);

const formattedCacheSize = computed(() => formatStorageSize(cacheBytes.value));

const workspaceSubDirs = computed(() => {
  const root = workspaceRoot.value.replace(/[\\/]+$/, '');
  return [
    { name: 'projects', label: '有声剧工程', path: `${root}\\projects` },
    { name: 'voices', label: '音色干声', path: `${root}\\voices` },
    { name: 'cache', label: '临时缓存', path: `${root}\\cache` },
  ];
});

const proxyLabel = (mode: ProxyMode): string => proxyModeOptions.find((option) => option.value === mode)?.label ?? mode;
const connections = computed(
  () =>
    [
      { tab: 'models', label: activeLlmProvider.value.label, config: activeLlmProvider.value },
      { tab: 'speech', label: '百炼千问', config: qwenTts.value },
    ] as const
);

const handleWorkspaceRootChange = (event: Event): void => {
  if (!(event.target instanceof HTMLInputElement)) return;
  updateWorkspaceRoot(event.target.value);
  event.target.value = workspaceRoot.value;
};

const handleResetWorkspaceRoot = (): void => {
  resetWorkspaceRoot();
  toast.info('已恢复默认本地工作目录');
};

const handleExportFormatChange = (value: ExportFormat | null): void => {
  if (!value) return;
  updateExportConfig({ defaultFormat: value });
};

const handleLoudnessChange = (value: LoudnessTarget | null): void => {
  if (!value) return;
  updateExportConfig({ defaultLoudness: value });
};

const handleLrcSubtitleToggle = (enabled: boolean): void => {
  updateExportConfig({ exportLrcSubtitle: enabled });
};

const handleClearCache = async (): Promise<void> => {
  const confirmed = await confirmDialog({
    title: '清理本地临时缓存',
    message: `确认清理 ${formattedCacheSize.value} 的临时试听与音频切片缓存吗？您的剧本、有声剧工程与音色参考干声不会被删除。`,
    confirmText: '确认清理',
  });
  if (!confirmed) return;
  const freed = clearAudioCache();
  toast.success(`已清理 ${formatStorageSize(freed)} 临时缓存`);
};

const focusActiveTab = (): void => {
  tabRefs.value?.find((item) => item.tabIndex === 0)?.focus();
};

watch(
  settingsTab,
  () => {
    previewEmpty.value = needsFirstModel.value;
    resetUpdateCheck();
    focusActiveTab();
  },
  { flush: 'post' }
);
onMounted(focusActiveTab);
onUnmounted(() => {
  resetUpdateCheck();
  if (trigger instanceof HTMLElement) trigger.focus({ preventScroll: true });
});
</script>

<style lang="scss" src="./index.scss" scoped></style>
