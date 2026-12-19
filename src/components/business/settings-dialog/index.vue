<template>
  <teleport to="body">
    <div class="dialog-mask" role="dialog" aria-modal="true" aria-label="设置中心" @click.self="emits('close')">
      <div class="settings-dialog">
        <aside class="settings-dialog__nav">
          <h2 class="settings-dialog__title">设置</h2>
          <div
            class="settings-dialog__tabs"
            role="tablist"
            aria-orientation="vertical"
            aria-label="设置分类"
            @keydown="handleOptionNavigation"
          >
            <button
              v-for="tab in tabs"
              :id="'settings-tab-' + tab.id"
              :key="tab.id"
              ref="tabRefs"
              role="tab"
              aria-controls="settings-panel"
              :aria-selected="activeTab === tab.id"
              :tabindex="activeTab === tab.id ? 0 : -1"
              type="button"
              class="settings-dialog__tab"
              :class="{ 'settings-dialog__tab--active': activeTab === tab.id }"
              @click="handleSwitchTab(tab.id)"
            >
              <base-icon :icon="tab.icon" :size="16" :stroke-width="1.8" aria-hidden="true" />
              <span>{{ tab.label }}</span>
              <span
                v-if="tab.id === 'models' && missingCheckCount > 0"
                class="settings-dialog__tab-dot"
                aria-hidden="true"
              />
            </button>
          </div>
        </aside>

        <div
          id="settings-panel"
          class="settings-dialog__body"
          role="tabpanel"
          :aria-labelledby="'settings-tab-' + activeTab"
        >
          <header class="settings-dialog__head">
            <div class="settings-dialog__head-main">
              <h3>{{ currentTabLabel }}</h3>
              <span v-if="activeTab === 'models'" class="settings-dialog__head-meta u-tabular">
                主力 LLM：{{ activeLlmProvider.label }} · 语音引擎：MiniMax
              </span>
            </div>
            <button type="button" class="settings-dialog__close" aria-label="关闭设置" @click="emits('close')">
              <base-icon icon="X" :size="16" aria-hidden="true" />
            </button>
          </header>

          <div class="settings-dialog__content">
            <!-- 分区一：模型与密钥 -->
            <template v-if="activeTab === 'models'">
              <section class="settings-card" aria-label="编剧与导演大模型配置">
                <div class="settings-card__head">
                  <div>
                    <h4 class="settings-card__title">编剧 / 导演大模型（LLM · BYOK）</h4>
                    <p class="settings-card__desc">
                      用于原创小说故事核推演、大纲与章节生成、有声剧拆本及导演改戏；支持多模型与独立代理策略。
                    </p>
                  </div>
                  <base-button
                    v-if="editingLlm.id !== activeLlmProviderId"
                    size="xs"
                    variant="secondary"
                    @click="handleSetActiveLlm(editingLlm.id)"
                  >
                    设为当前主力
                  </base-button>
                  <span v-else class="settings-badge settings-badge--primary">当前主力</span>
                </div>

                <div class="settings-providers" role="tablist" aria-label="选择大模型服务商">
                  <button
                    v-for="provider in llmProviders"
                    :key="provider.id"
                    type="button"
                    role="tab"
                    class="settings-providers__item"
                    :aria-selected="editingLlmId === provider.id"
                    :class="{ 'settings-providers__item--active': editingLlmId === provider.id }"
                    @click="handleSelectEditingLlm(provider.id)"
                  >
                    <span>{{ provider.label }}</span>
                    <span
                      v-if="provider.id === activeLlmProviderId"
                      class="settings-providers__dot settings-providers__dot--primary"
                      title="当前主力模型"
                    />
                    <span
                      v-else-if="!provider.requiresKey || provider.apiKey.trim()"
                      class="settings-providers__dot settings-providers__dot--ready"
                      title="已填写密钥"
                    />
                  </button>
                </div>

                <div class="settings-form">
                  <div class="settings-form__row">
                    <label class="settings-field">
                      <span class="settings-field__label">接口地址（Base URL）</span>
                      <base-input
                        :model-value="editingLlm.baseUrl"
                        size="sm"
                        placeholder="例如：https://api.deepseek.com/v1"
                        @update:model-value="handleLlmFieldChange('baseUrl', $event)"
                      />
                    </label>

                    <label class="settings-field">
                      <span class="settings-field__label">默认模型名称</span>
                      <base-input
                        :model-value="editingLlm.model"
                        size="sm"
                        placeholder="例如：deepseek-chat"
                        @update:model-value="handleLlmFieldChange('model', $event)"
                      />
                    </label>
                  </div>

                  <div class="settings-form__row">
                    <label class="settings-field">
                      <span class="settings-field__label">
                        {{ editingLlm.requiresKey ? 'API Key' : 'API Key（本机 Ollama 可留空）' }}
                      </span>
                      <div class="settings-secret">
                        <base-input
                          :model-value="editingLlm.apiKey"
                          :type="showLlmKey ? 'text' : 'password'"
                          size="sm"
                          :placeholder="editingLlm.requiresKey ? '请输入该服务商的 API Key' : '本机直连无需填写密钥'"
                          @update:model-value="handleLlmFieldChange('apiKey', $event)"
                        />
                        <base-button
                          size="sm"
                          variant="icon"
                          :aria-label="showLlmKey ? '隐藏密钥' : '显示密钥'"
                          @click="showLlmKey = !showLlmKey"
                        >
                          <base-icon :icon="showLlmKey ? 'EyeOff' : 'Eye'" :size="15" aria-hidden="true" />
                        </base-button>
                      </div>
                    </label>

                    <div class="settings-field">
                      <span class="settings-field__label">独立网络代理策略</span>
                      <base-segmented
                        :model-value="editingLlm.proxyMode"
                        size="sm"
                        :options="proxyModeOptions"
                        aria-label="当前大模型代理策略"
                        @update:model-value="handleLlmProxyModeChange"
                      />
                    </div>
                  </div>

                  <label v-if="editingLlm.proxyMode === 'custom'" class="settings-field">
                    <span class="settings-field__label">该服务商独立代理地址</span>
                    <base-input
                      :model-value="editingLlm.customProxyUrl"
                      size="sm"
                      placeholder="例如：http://127.0.0.1:7897"
                      @update:model-value="handleLlmFieldChange('customProxyUrl', $event)"
                    />
                  </label>

                  <div class="settings-test-bar">
                    <span
                      class="settings-test-bar__msg"
                      :class="{
                        'settings-test-bar__msg--ok': editingLlm.lastTestStatus === 'ok',
                        'settings-test-bar__msg--error': editingLlm.lastTestStatus === 'error',
                      }"
                    >
                      {{ editingLlm.lastTestMessage || '填写密钥后可测试连通性；未配置时仍可纯手写原创小说' }}
                    </span>
                    <base-button
                      size="xs"
                      variant="secondary"
                      :loading="editingLlm.lastTestStatus === 'testing'"
                      @click="handleTestLlm"
                    >
                      测试连通
                    </base-button>
                  </div>
                </div>
              </section>

              <section class="settings-card" aria-label="MiniMax 语音与克隆引擎配置">
                <div class="settings-card__head">
                  <div>
                    <h4 class="settings-card__title">配音与声音克隆引擎（MiniMax）</h4>
                    <p class="settings-card__desc">
                      V1 配音与音色克隆统一直连 MiniMax
                      国内官方站（api.minimaxi.com/v1），单一密钥即可覆盖全部演播与复刻能力。
                    </p>
                  </div>
                  <span
                    class="settings-badge"
                    :class="isMiniMaxReady ? 'settings-badge--success' : 'settings-badge--warning'"
                  >
                    {{ isMiniMaxReady ? '已配置' : '待配置' }}
                  </span>
                </div>

                <div class="settings-form">
                  <div class="settings-form__row">
                    <label class="settings-field">
                      <span class="settings-field__label">MiniMax API Key</span>
                      <div class="settings-secret">
                        <base-input
                          :model-value="minimaxTts.apiKey"
                          :type="showMiniMaxKey ? 'text' : 'password'"
                          size="sm"
                          placeholder="请输入 MiniMax 开放平台国内站 API Key"
                          @update:model-value="handleMiniMaxFieldChange('apiKey', $event)"
                        />
                        <base-button
                          size="sm"
                          variant="icon"
                          :aria-label="showMiniMaxKey ? '隐藏 MiniMax 密钥' : '显示 MiniMax 密钥'"
                          @click="showMiniMaxKey = !showMiniMaxKey"
                        >
                          <base-icon :icon="showMiniMaxKey ? 'EyeOff' : 'Eye'" :size="15" aria-hidden="true" />
                        </base-button>
                      </div>
                    </label>

                    <div class="settings-field">
                      <span class="settings-field__label">默认合成模型档位</span>
                      <base-segmented
                        :model-value="minimaxTts.defaultModel"
                        size="sm"
                        :options="minimaxModelOptions"
                        aria-label="MiniMax 默认合成模型档位"
                        @update:model-value="handleMiniMaxModelChange"
                      />
                    </div>
                  </div>

                  <div class="settings-form__row">
                    <div class="settings-field">
                      <span class="settings-field__label">接口接入节点</span>
                      <div class="settings-readonly">{{ minimaxTts.baseUrl }}</div>
                    </div>

                    <div class="settings-field">
                      <span class="settings-field__label">独立网络代理策略</span>
                      <base-segmented
                        :model-value="minimaxTts.proxyMode"
                        size="sm"
                        :options="proxyModeOptions"
                        aria-label="MiniMax 代理策略"
                        @update:model-value="handleMiniMaxProxyModeChange"
                      />
                    </div>
                  </div>

                  <label v-if="minimaxTts.proxyMode === 'custom'" class="settings-field">
                    <span class="settings-field__label">MiniMax 独立代理地址</span>
                    <base-input
                      :model-value="minimaxTts.customProxyUrl"
                      size="sm"
                      placeholder="例如：http://127.0.0.1:7897"
                      @update:model-value="handleMiniMaxFieldChange('customProxyUrl', $event)"
                    />
                  </label>

                  <div class="settings-test-bar">
                    <span
                      class="settings-test-bar__msg"
                      :class="{
                        'settings-test-bar__msg--ok': minimaxTts.lastTestStatus === 'ok',
                        'settings-test-bar__msg--error': minimaxTts.lastTestStatus === 'error',
                      }"
                    >
                      {{ minimaxTts.lastTestMessage || '国内网络推荐保持「直连」，可与海外大模型代理互不干扰' }}
                    </span>
                    <base-button
                      size="xs"
                      variant="secondary"
                      :loading="minimaxTts.lastTestStatus === 'testing'"
                      @click="handleTestMiniMax"
                    >
                      测试连通
                    </base-button>
                  </div>
                </div>
              </section>

              <section class="settings-card" aria-label="全局代理与联网检索">
                <div class="settings-form">
                  <div class="settings-form__row">
                    <label class="settings-field">
                      <span class="settings-field__label">全局网络代理地址（仅对选择「走全局代理」的服务商生效）</span>
                      <base-input
                        :model-value="globalProxyUrl"
                        size="sm"
                        placeholder="例如：http://127.0.0.1:7897"
                        @update:model-value="handleGlobalProxyChange"
                      />
                    </label>
                  </div>

                  <div class="settings-switch-row">
                    <div>
                      <strong>新建有声剧默认开启 Agent 联网立意检索</strong>
                      <p>未关联本地小说时，自动检索作品时代背景与核心人物并生成导演档案草稿。</p>
                    </div>
                    <base-switch
                      :model-value="enableWebResearch"
                      aria-label="新建有声剧默认开启 Agent 联网立意检索"
                      @update:model-value="handleWebResearchToggle"
                    />
                  </div>
                </div>
              </section>

              <p class="settings-security-note">
                <base-icon icon="ShieldCheck" :size="14" aria-hidden="true" />
                <span>
                  正式桌面端由系统 safeStorage
                  加密保存密钥，绝不写入明文配置；当前浏览器原型仅在内存中保留本次会话密钥。
                </span>
              </p>
            </template>

            <!-- 分区二：导出与存储 -->
            <template v-else-if="activeTab === 'export'">
              <section class="settings-card" aria-label="本地工程工作目录">
                <div class="settings-card__head">
                  <div>
                    <h4 class="settings-card__title">本地工作根目录</h4>
                    <p class="settings-card__desc">
                      所有原创小说、有声剧工程、封面、音色干声与导出成片均在此目录本地闭环保存。
                    </p>
                  </div>
                  <base-button size="xs" variant="ghost" @click="handleResetWorkspaceRoot">
                    <base-icon icon="RotateCcw" :size="12" aria-hidden="true" />
                    <span>恢复默认</span>
                  </base-button>
                </div>

                <div class="settings-form">
                  <label class="settings-field">
                    <span class="settings-field__label">当前目录路径</span>
                    <base-input
                      :model-value="workspaceRoot"
                      size="sm"
                      placeholder="例如：D:\FoleyStage"
                      @update:model-value="handleWorkspaceRootChange"
                    />
                  </label>

                  <div class="settings-dir-grid">
                    <div v-for="dir in workspaceSubDirs" :key="dir.name" class="settings-dir-grid__item">
                      <strong>{{ dir.label }}</strong>
                      <span>{{ dir.path }}</span>
                    </div>
                  </div>
                </div>
              </section>

              <section class="settings-card" aria-label="默认导出与字幕设置">
                <div class="settings-card__head">
                  <div>
                    <h4 class="settings-card__title">默认成片导出与响度目标</h4>
                    <p class="settings-card__desc">单集导演台打开导出弹窗时自动带入以下默认参数。</p>
                  </div>
                </div>

                <div class="settings-form">
                  <div class="settings-field">
                    <span class="settings-field__label">默认封装格式</span>
                    <base-segmented
                      :model-value="exportConfig.defaultFormat"
                      size="sm"
                      :options="exportFormatOptions"
                      aria-label="默认封装格式"
                      @update:model-value="handleExportFormatChange"
                    />
                  </div>

                  <div class="settings-field">
                    <span class="settings-field__label">默认响度标准化（FFmpeg 两遍 R128）</span>
                    <base-segmented
                      :model-value="exportConfig.defaultLoudness"
                      size="sm"
                      :options="loudnessOptions"
                      aria-label="默认响度目标"
                      @update:model-value="handleLoudnessChange"
                    />
                  </div>

                  <div class="settings-switch-row">
                    <div>
                      <strong>同步导出同名 .lrc 时间轴字幕（适配 PrismReel）</strong>
                      <p>导出成片音频时附带基于最终混音时间轴的精准 .lrc 台词文件，便于一键压制可视化视频。</p>
                    </div>
                    <base-switch
                      :model-value="exportConfig.exportLrcSubtitle"
                      aria-label="同步导出同名 .lrc 时间轴字幕"
                      @update:model-value="handleLrcSubtitleToggle"
                    />
                  </div>
                </div>
              </section>

              <section class="settings-card" aria-label="临时音频缓存清理">
                <div class="settings-cache-row">
                  <div>
                    <h4 class="settings-card__title">临时音频缓存</h4>
                    <p class="settings-card__desc">
                      当前占用 <strong class="u-tabular">{{ formattedCacheSize }}</strong
                      >（仅清理临时试听与中间切片，绝不删除工程原稿与参考干声）
                      <template v-if="lastCacheClearedAt"> · 上次清理：{{ lastCacheClearedAt }}</template>
                    </p>
                  </div>
                  <base-button size="sm" variant="secondary" :disabled="cacheBytes === 0" @click="handleClearCache">
                    <base-icon icon="Trash2" :size="14" aria-hidden="true" />
                    <span>{{ cacheBytes === 0 ? '已清理' : '清理缓存' }}</span>
                  </base-button>
                </div>
              </section>
            </template>

            <!-- 分区三：关于幕声 -->
            <template v-else>
              <div class="setting-row">
                <div>
                  <strong>FoleyStage（幕声）v0.1.0-prd</strong>
                  <p>开源（MIT）、本地优先、BYOK 的“一人剧组”原创小说与精品有声剧导演台。</p>
                </div>
                <span class="accent-chip">
                  <span class="accent-chip__dot" />
                  <span class="accent-chip__value u-tabular">#2DD4BF</span>
                </span>
              </div>

              <div class="setting-row">
                <div>
                  <strong>启动环境就绪状态</strong>
                  <p class="u-tabular">
                    当前 {{ readyCheckCount }} / {{ startupChecks.length }} 项已就绪
                    {{
                      missingCheckCount > 0
                        ? `（仍有 ${missingCheckCount} 项模型密钥待配置）`
                        : '（全部环境与模型已就绪）'
                    }}
                  </p>
                </div>
                <base-button size="sm" variant="secondary" @click="handleOpenStartupCheck">
                  <base-icon icon="ShieldCheck" :size="14" aria-hidden="true" />
                  <span>运行环境检测</span>
                </base-button>
              </div>

              <div class="skeleton-block">
                <strong>深色制片主题（单一视觉体系）</strong>
                <p>深灰工作区（#181818）与面板（#242424 / #262626）衬托画本和音轨，幕声青标记选中项与播放进度。</p>
              </div>

              <div class="skeleton-block">
                <strong>音频与隐私边界</strong>
                <p>
                  作品原稿、封面与参考干声 100% 落盘本地工作目录；配音与声音克隆统一接入 MiniMax
                  官方接口，无第三方云端资产托管。
                </p>
              </div>
            </template>
          </div>
        </div>
      </div>
    </div>
  </teleport>
</template>

<script setup lang="ts">
import { confirmDialog, toast, useEscapeStack, useScrollLock } from '@/composables';
import { formatStorageSize, useAppStore, useSettingsStore } from '@/stores';
import type {
  ExportFormat,
  LlmProviderId,
  LoudnessTarget,
  LucideIconName,
  MiniMaxSpeechModel,
  ProxyMode,
  SegmentedOption,
  SettingsTabId,
} from '@/types';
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

const appStore = useAppStore();
const { workspaceRoot, settingsTab } = storeToRefs(appStore);

const settingsStore = useSettingsStore();
const {
  activeLlmProviderId,
  activeLlmProvider,
  llmProviders,
  minimaxTts,
  globalProxyUrl,
  enableWebResearch,
  exportConfig,
  cacheBytes,
  lastCacheClearedAt,
  isMiniMaxReady,
  startupChecks,
  readyCheckCount,
  missingCheckCount,
} = storeToRefs(settingsStore);
const {
  setActiveLlmProvider,
  updateLlmProvider,
  updateMiniMaxTts,
  updateGlobalProxy,
  setWebResearchEnabled,
  updateWorkspaceRoot,
  resetWorkspaceRoot,
  updateExportConfig,
  clearAudioCache,
  openStartupCheck,
  testLlmConnection,
  testMiniMaxConnection,
} = settingsStore;

const tabs: ReadonlyArray<{ id: SettingsTabId; label: string; icon: LucideIconName }> = [
  { id: 'models', label: '模型与密钥', icon: 'KeyRound' },
  { id: 'export', label: '导出与存储', icon: 'FolderOutput' },
  { id: 'about', label: '关于幕声', icon: 'Info' },
];

const proxyModeOptions: readonly SegmentedOption<ProxyMode>[] = [
  { value: 'direct', label: '直连' },
  { value: 'global', label: '全局代理' },
  { value: 'custom', label: '独立代理' },
];

const minimaxModelOptions: readonly SegmentedOption<MiniMaxSpeechModel>[] = [
  { value: 'speech-2.8-hd', label: 'Speech 2.8 HD' },
  { value: 'speech-2.8-turbo', label: 'Speech 2.8 Turbo' },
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

const activeTab = ref<SettingsTabId>(settingsTab.value);
const editingLlmId = ref<LlmProviderId>(activeLlmProviderId.value);
const showLlmKey = ref(false);
const showMiniMaxKey = ref(false);
const tabRefs = useTemplateRef<HTMLButtonElement[]>('tabRefs');
const trigger = document.activeElement;

useScrollLock(true);
useEscapeStack(true, () => emits('close'));

const currentTabLabel = computed(() => tabs.find((item) => item.id === activeTab.value)?.label ?? '设置');

const editingLlm = computed(
  () => llmProviders.value.find((item) => item.id === editingLlmId.value) ?? activeLlmProvider.value
);

const formattedCacheSize = computed(() => formatStorageSize(cacheBytes.value));

const workspaceSubDirs = computed(() => {
  const root = workspaceRoot.value.replace(/[\\/]+$/, '');
  return [
    { name: 'novels', label: '原创小说', path: `${root}\\novels` },
    { name: 'projects', label: '有声剧工程', path: `${root}\\projects` },
    { name: 'voices', label: '音色干声', path: `${root}\\voices` },
    { name: 'cache', label: '临时缓存', path: `${root}\\cache` },
  ];
});

const handleSwitchTab = (tabId: SettingsTabId): void => {
  activeTab.value = tabId;
  settingsTab.value = tabId;
};

const handleSelectEditingLlm = (providerId: LlmProviderId): void => {
  editingLlmId.value = providerId;
  showLlmKey.value = false;
};

const handleSetActiveLlm = (providerId: LlmProviderId): void => {
  setActiveLlmProvider(providerId);
  const label = llmProviders.value.find((item) => item.id === providerId)?.label ?? providerId;
  toast.success(`已切换主力大模型为 ${label}`);
};

const handleLlmFieldChange = (
  field: 'baseUrl' | 'model' | 'apiKey' | 'customProxyUrl',
  value: string | number
): void => {
  updateLlmProvider(editingLlm.value.id, { [field]: String(value) });
};

const handleLlmProxyModeChange = (value: ProxyMode | null): void => {
  if (!value) return;
  updateLlmProvider(editingLlm.value.id, { proxyMode: value });
};

const handleMiniMaxFieldChange = (field: 'apiKey' | 'customProxyUrl', value: string | number): void => {
  updateMiniMaxTts({ [field]: String(value) });
};

const handleMiniMaxModelChange = (value: MiniMaxSpeechModel | null): void => {
  if (!value) return;
  updateMiniMaxTts({ defaultModel: value });
};

const handleMiniMaxProxyModeChange = (value: ProxyMode | null): void => {
  if (!value) return;
  updateMiniMaxTts({ proxyMode: value });
};

const handleGlobalProxyChange = (value: string | number): void => {
  updateGlobalProxy(String(value));
};

const handleWebResearchToggle = (enabled: boolean): void => {
  setWebResearchEnabled(enabled);
};

const handleTestLlm = async (): Promise<void> => {
  const ok = await testLlmConnection(editingLlm.value.id);
  if (ok) {
    toast.success(`${editingLlm.value.label} 连通性测试通过`);
  }
};

const handleTestMiniMax = async (): Promise<void> => {
  const ok = await testMiniMaxConnection();
  if (ok) {
    toast.success('MiniMax 国内官方站连通性测试通过');
  }
};

const handleWorkspaceRootChange = (value: string | number): void => {
  updateWorkspaceRoot(String(value));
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
    message: `确认清理 ${formattedCacheSize.value} 的临时试听与音频切片缓存吗？您的原创小说、有声剧工程与音色参考干声不会被删除。`,
    confirmText: '确认清理',
  });
  if (!confirmed) return;
  const freed = clearAudioCache();
  toast.success(`已清理 ${formatStorageSize(freed)} 临时缓存`);
};

const handleOpenStartupCheck = (): void => {
  emits('close');
  openStartupCheck();
};

watch(settingsTab, (nextTab) => {
  activeTab.value = nextTab;
});

onMounted(() => tabRefs.value?.find((item) => item.tabIndex === 0)?.focus());
onUnmounted(() => {
  if (trigger instanceof HTMLElement) trigger.focus();
});
</script>

<style lang="scss" src="./index.scss" scoped></style>
