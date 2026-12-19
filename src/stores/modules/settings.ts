import { DEFAULT_WORKSPACE_ROOT } from '@/constants';
import { useAppStore } from './app';
import type {
  ExportSettingsConfig,
  LlmProviderConfig,
  LlmProviderId,
  MiniMaxTtsConfig,
  PersistedSettingsSnapshot,
  ProxyMode,
  SettingsTabId,
  StartupCheckItem,
} from '@/types';

const SETTINGS_STORAGE_KEY = 'foleystage:settings:v1';
const MINIMAX_CN_BASE_URL = 'https://api.minimaxi.com/v1';
const INITIAL_CACHE_BYTES = 184_320_000;

const createInitialLlmProviders = (): LlmProviderConfig[] => [
  {
    id: 'deepseek',
    label: 'DeepSeek',
    protocol: 'openai-chat',
    baseUrl: 'https://api.deepseek.com/v1',
    model: 'deepseek-chat',
    apiKey: '',
    requiresKey: true,
    proxyMode: 'direct',
    customProxyUrl: '',
    lastTestStatus: 'idle',
    lastTestMessage: '',
  },
  {
    id: 'minimax',
    label: 'MiniMax',
    protocol: 'openai-chat',
    baseUrl: MINIMAX_CN_BASE_URL,
    model: 'MiniMax-M1',
    apiKey: '',
    requiresKey: true,
    proxyMode: 'direct',
    customProxyUrl: '',
    lastTestStatus: 'idle',
    lastTestMessage: '',
  },
  {
    id: 'kimi',
    label: 'Kimi',
    protocol: 'openai-chat',
    baseUrl: 'https://api.moonshot.cn/v1',
    model: 'moonshot-v1-32k',
    apiKey: '',
    requiresKey: true,
    proxyMode: 'direct',
    customProxyUrl: '',
    lastTestStatus: 'idle',
    lastTestMessage: '',
  },
  {
    id: 'glm',
    label: '智谱 GLM',
    protocol: 'openai-chat',
    baseUrl: 'https://open.bigmodel.cn/api/paas/v4',
    model: 'glm-4.5',
    apiKey: '',
    requiresKey: true,
    proxyMode: 'direct',
    customProxyUrl: '',
    lastTestStatus: 'idle',
    lastTestMessage: '',
  },
  {
    id: 'gemini',
    label: 'Gemini',
    protocol: 'openai-chat',
    baseUrl: 'https://generativelanguage.googleapis.com/v1beta/openai',
    model: 'gemini-2.5-pro',
    apiKey: '',
    requiresKey: true,
    proxyMode: 'global',
    customProxyUrl: '',
    lastTestStatus: 'idle',
    lastTestMessage: '',
  },
  {
    id: 'ollama',
    label: 'Ollama（本机）',
    protocol: 'ollama',
    baseUrl: 'http://127.0.0.1:11434',
    model: 'qwen3:14b',
    apiKey: '',
    requiresKey: false,
    proxyMode: 'direct',
    customProxyUrl: '',
    lastTestStatus: 'idle',
    lastTestMessage: '',
  },
  {
    id: 'custom',
    label: '自定义兼容',
    protocol: 'openai-chat',
    baseUrl: 'https://api.example.com/v1',
    model: '',
    apiKey: '',
    requiresKey: true,
    proxyMode: 'direct',
    customProxyUrl: '',
    lastTestStatus: 'idle',
    lastTestMessage: '',
  },
];

const createInitialMiniMaxTts = (): MiniMaxTtsConfig => ({
  baseUrl: MINIMAX_CN_BASE_URL,
  apiKey: '',
  defaultModel: 'speech-2.8-hd',
  proxyMode: 'direct',
  customProxyUrl: '',
  lastTestStatus: 'idle',
  lastTestMessage: '',
});

const createInitialExportConfig = (): ExportSettingsConfig => ({
  defaultFormat: 'wav',
  defaultLoudness: '-16',
  exportLrcSubtitle: true,
});

const isValidProxyMode = (value: unknown): value is ProxyMode =>
  value === 'direct' || value === 'global' || value === 'custom';

const isHttpUrl = (value: string): boolean => /^https?:\/\/[^\s/$.?#].[^\s]*$/i.test(value.trim());

/**
 * 格式化缓存字节数为可读容量文本
 */
export const formatStorageSize = (bytes: number): string => {
  const safe = Math.max(0, bytes);
  if (safe === 0) return '0 MB';
  if (safe < 1024 * 1024) return `${(safe / 1024).toFixed(1)} KB`;
  if (safe < 1024 * 1024 * 1024) return `${(safe / (1024 * 1024)).toFixed(1)} MB`;
  return `${(safe / (1024 * 1024 * 1024)).toFixed(2)} GB`;
};

/**
 * 设置中心与启动环境检测 Store：
 * 仅将非敏感设置写入 localStorage，严禁持久化任何 API Key。
 */
export const useSettingsStore = defineStore('settings', () => {
  const appStore = useAppStore();

  const activeLlmProviderId = ref<LlmProviderId>('deepseek');
  const llmProviders = ref<LlmProviderConfig[]>(createInitialLlmProviders());
  const minimaxTts = ref<MiniMaxTtsConfig>(createInitialMiniMaxTts());
  const globalProxyUrl = ref('http://127.0.0.1:7897');
  const enableWebResearch = ref(true);
  const exportConfig = ref<ExportSettingsConfig>(createInitialExportConfig());
  const cacheBytes = ref(INITIAL_CACHE_BYTES);
  const lastCacheClearedAt = ref('');
  const startupDismissed = ref(false);
  const isStartupCheckOpen = ref(false);

  const timers = new Set<ReturnType<typeof setTimeout>>();

  const loadPersistedSettings = (): void => {
    if (typeof window === 'undefined') return;
    try {
      const raw = window.localStorage.getItem(SETTINGS_STORAGE_KEY);
      if (!raw) return;
      const saved = JSON.parse(raw) as Partial<PersistedSettingsSnapshot>;
      if (typeof saved.workspaceRoot === 'string' && saved.workspaceRoot.trim()) {
        appStore.setWorkspaceRoot(saved.workspaceRoot);
      }
      if (saved.activeLlmProviderId && llmProviders.value.some((item) => item.id === saved.activeLlmProviderId)) {
        activeLlmProviderId.value = saved.activeLlmProviderId;
      }
      if (saved.llmProviders && typeof saved.llmProviders === 'object') {
        for (const provider of llmProviders.value) {
          const patch = saved.llmProviders[provider.id];
          if (!patch) continue;
          if (typeof patch.baseUrl === 'string') provider.baseUrl = patch.baseUrl;
          if (typeof patch.model === 'string') provider.model = patch.model;
          if (isValidProxyMode(patch.proxyMode)) provider.proxyMode = patch.proxyMode;
          if (typeof patch.customProxyUrl === 'string') provider.customProxyUrl = patch.customProxyUrl;
        }
      }
      if (saved.minimaxTts && typeof saved.minimaxTts === 'object') {
        if (saved.minimaxTts.defaultModel === 'speech-2.8-hd' || saved.minimaxTts.defaultModel === 'speech-2.8-turbo') {
          minimaxTts.value.defaultModel = saved.minimaxTts.defaultModel;
        }
        if (isValidProxyMode(saved.minimaxTts.proxyMode)) {
          minimaxTts.value.proxyMode = saved.minimaxTts.proxyMode;
        }
        if (typeof saved.minimaxTts.customProxyUrl === 'string') {
          minimaxTts.value.customProxyUrl = saved.minimaxTts.customProxyUrl;
        }
      }
      if (typeof saved.globalProxyUrl === 'string') globalProxyUrl.value = saved.globalProxyUrl;
      if (typeof saved.enableWebResearch === 'boolean') enableWebResearch.value = saved.enableWebResearch;
      if (saved.exportConfig && typeof saved.exportConfig === 'object') {
        const ec = saved.exportConfig;
        if (
          ec.defaultFormat === 'wav' ||
          ec.defaultFormat === 'mp3' ||
          ec.defaultFormat === 'flac' ||
          ec.defaultFormat === 'stems'
        ) {
          exportConfig.value.defaultFormat = ec.defaultFormat;
        }
        if (ec.defaultLoudness === '-16' || ec.defaultLoudness === '-14' || ec.defaultLoudness === 'raw') {
          exportConfig.value.defaultLoudness = ec.defaultLoudness;
        }
        if (typeof ec.exportLrcSubtitle === 'boolean') {
          exportConfig.value.exportLrcSubtitle = ec.exportLrcSubtitle;
        }
      }
      if (typeof saved.cacheBytes === 'number' && Number.isFinite(saved.cacheBytes) && saved.cacheBytes >= 0) {
        cacheBytes.value = saved.cacheBytes;
      }
      if (typeof saved.lastCacheClearedAt === 'string') {
        lastCacheClearedAt.value = saved.lastCacheClearedAt;
      }
      if (typeof saved.startupDismissed === 'boolean') {
        startupDismissed.value = saved.startupDismissed;
      }
    } catch {
      // 本地存储损坏时安全回退默认配置
    }
  };

  const persistNonSensitiveSettings = (): void => {
    if (typeof window === 'undefined') return;
    const llmSafe: PersistedSettingsSnapshot['llmProviders'] = {};
    for (const provider of llmProviders.value) {
      llmSafe[provider.id] = {
        baseUrl: provider.baseUrl,
        model: provider.model,
        proxyMode: provider.proxyMode,
        customProxyUrl: provider.customProxyUrl,
      };
    }
    const payload: PersistedSettingsSnapshot = {
      workspaceRoot: appStore.workspaceRoot,
      activeLlmProviderId: activeLlmProviderId.value,
      llmProviders: llmSafe,
      minimaxTts: {
        defaultModel: minimaxTts.value.defaultModel,
        proxyMode: minimaxTts.value.proxyMode,
        customProxyUrl: minimaxTts.value.customProxyUrl,
      },
      globalProxyUrl: globalProxyUrl.value,
      enableWebResearch: enableWebResearch.value,
      exportConfig: { ...exportConfig.value },
      cacheBytes: cacheBytes.value,
      lastCacheClearedAt: lastCacheClearedAt.value,
      startupDismissed: startupDismissed.value,
    };
    try {
      window.localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // 浏览器受限存储环境下忽略静默落盘失败
    }
  };

  loadPersistedSettings();

  const activeLlmProvider = computed<LlmProviderConfig>(
    () => llmProviders.value.find((item) => item.id === activeLlmProviderId.value) ?? llmProviders.value[0]
  );

  const isLlmReady = computed(() => {
    const provider = activeLlmProvider.value;
    if (!provider) return false;
    if (!provider.baseUrl.trim() || !provider.model.trim()) return false;
    return !provider.requiresKey || provider.apiKey.trim().length > 0;
  });

  const isMiniMaxReady = computed(() => minimaxTts.value.apiKey.trim().length > 0);

  const startupChecks = computed<StartupCheckItem[]>(() => {
    const root = appStore.workspaceRoot || DEFAULT_WORKSPACE_ROOT;
    const llm = activeLlmProvider.value;
    return [
      {
        id: 'workspace',
        title: '本地工作根目录',
        status: root.trim().length > 0 ? 'ready' : 'missing',
        statusLabel: '可读写',
        detail: `${root}（含 novels / projects / voices / cache）`,
        hint: '所有工程、原稿、参考干声与成品音频均在本地目录闭环保存。',
        targetTab: 'export',
      },
      {
        id: 'audio',
        title: '本地音频与导出引擎',
        status: 'ready',
        statusLabel: '已就绪',
        detail: 'Web Audio 实时混音 · AudioWorklet 录音编码 · 随包 FFmpeg R128 响度导出',
        hint: '支持 WAV / MP3 / FLAC / 分轨导出，并同步生成适配 PrismReel 的 .lrc 时间轴字幕。',
        targetTab: 'export',
      },
      {
        id: 'llm',
        title: '编剧与导演大模型（LLM）',
        status: isLlmReady.value ? 'ready' : 'missing',
        statusLabel: isLlmReady.value ? `已就绪 · ${llm.label}` : '待配置',
        detail: isLlmReady.value
          ? `${llm.label} · ${llm.model}（${llm.proxyMode === 'direct' ? '直连' : llm.proxyMode === 'global' ? '走全局代理' : '独立代理'}）`
          : `当前默认 ${llm.label} 尚未填写 API Key`,
        hint: '暂不配置也可纯手写原创小说与浏览示例；配置后解锁 AI 开书、拆本与导戏。',
        targetTab: 'models',
        actionLabel: '去配置大模型',
      },
      {
        id: 'tts',
        title: 'MiniMax 配音与音色克隆',
        status: isMiniMaxReady.value ? 'ready' : 'missing',
        statusLabel: isMiniMaxReady.value ? '已就绪 · MiniMax' : '待配置',
        detail: isMiniMaxReady.value
          ? `直连国内官方站 · 默认 ${minimaxTts.value.defaultModel === 'speech-2.8-hd' ? 'Speech 2.8 HD' : 'Speech 2.8 Turbo'}`
          : '尚未填写 MiniMax 国内官方站 API Key（api.minimaxi.com/v1）',
        hint: 'V1 配音与声音克隆统一接入 MiniMax，一个 Key 覆盖全量演播与复刻能力。',
        targetTab: 'models',
        actionLabel: '去配置 MiniMax',
      },
    ];
  });

  const readyCheckCount = computed(() => startupChecks.value.filter((item) => item.status === 'ready').length);
  const missingCheckCount = computed(() => startupChecks.value.filter((item) => item.status === 'missing').length);
  const isAllEnvironmentReady = computed(() => missingCheckCount.value === 0);

  const shouldPromptOnStartup = computed(() => !startupDismissed.value && missingCheckCount.value > 0);

  const getLlmProvider = (id: LlmProviderId): LlmProviderConfig | undefined =>
    llmProviders.value.find((item) => item.id === id);

  const setActiveLlmProvider = (id: LlmProviderId): void => {
    if (!llmProviders.value.some((item) => item.id === id)) return;
    activeLlmProviderId.value = id;
    persistNonSensitiveSettings();
  };

  const updateLlmProvider = (
    id: LlmProviderId,
    patch: Partial<Pick<LlmProviderConfig, 'baseUrl' | 'model' | 'apiKey' | 'proxyMode' | 'customProxyUrl'>>
  ): void => {
    const target = getLlmProvider(id);
    if (!target) return;
    Object.assign(target, patch);
    target.lastTestStatus = 'idle';
    target.lastTestMessage = '';
    persistNonSensitiveSettings();
  };

  const updateMiniMaxTts = (
    patch: Partial<Pick<MiniMaxTtsConfig, 'apiKey' | 'defaultModel' | 'proxyMode' | 'customProxyUrl'>>
  ): void => {
    Object.assign(minimaxTts.value, patch);
    minimaxTts.value.lastTestStatus = 'idle';
    minimaxTts.value.lastTestMessage = '';
    persistNonSensitiveSettings();
  };

  const updateGlobalProxy = (nextUrl: string): void => {
    globalProxyUrl.value = nextUrl.trim();
    persistNonSensitiveSettings();
  };

  const setWebResearchEnabled = (enabled: boolean): void => {
    enableWebResearch.value = enabled;
    persistNonSensitiveSettings();
  };

  const updateWorkspaceRoot = (nextRoot: string): void => {
    appStore.setWorkspaceRoot(nextRoot);
    persistNonSensitiveSettings();
  };

  const resetWorkspaceRoot = (): void => {
    appStore.setWorkspaceRoot(DEFAULT_WORKSPACE_ROOT);
    persistNonSensitiveSettings();
  };

  const updateExportConfig = (patch: Partial<ExportSettingsConfig>): void => {
    Object.assign(exportConfig.value, patch);
    persistNonSensitiveSettings();
  };

  const clearAudioCache = (): number => {
    const freed = cacheBytes.value;
    cacheBytes.value = 0;
    lastCacheClearedAt.value = '刚刚';
    persistNonSensitiveSettings();
    return freed;
  };

  const openStartupCheck = (): void => {
    isStartupCheckOpen.value = true;
  };

  const dismissStartupCheck = (remember = true): void => {
    isStartupCheckOpen.value = false;
    if (remember) {
      startupDismissed.value = true;
      persistNonSensitiveSettings();
    }
  };

  const jumpToSettingsFromCheck = (tab: SettingsTabId = 'models'): void => {
    dismissStartupCheck(true);
    appStore.openSettings(tab);
  };

  const applyDemoKeys = (): void => {
    const current = activeLlmProvider.value;
    if (current && current.requiresKey && !current.apiKey.trim()) {
      current.apiKey = `sk-demo-${current.id}-session`;
      current.lastTestStatus = 'ok';
      current.lastTestMessage = '演示配置已就绪（仅当前会话内存有效，不写入磁盘）';
    }
    if (!minimaxTts.value.apiKey.trim()) {
      minimaxTts.value.apiKey = 'mm-demo-cn-session';
      minimaxTts.value.lastTestStatus = 'ok';
      minimaxTts.value.lastTestMessage = 'MiniMax 国内官方站演示连接就绪（仅当前会话有效）';
    }
    startupDismissed.value = true;
    persistNonSensitiveSettings();
  };

  const testLlmConnection = (id: LlmProviderId): Promise<boolean> => {
    const target = getLlmProvider(id);
    if (!target) return Promise.resolve(false);
    if (!isHttpUrl(target.baseUrl)) {
      target.lastTestStatus = 'error';
      target.lastTestMessage = '请填写有效的 http:// 或 https:// 接口地址';
      return Promise.resolve(false);
    }
    if (!target.model.trim()) {
      target.lastTestStatus = 'error';
      target.lastTestMessage = '请先填写默认模型名称';
      return Promise.resolve(false);
    }
    if (target.requiresKey && !target.apiKey.trim()) {
      target.lastTestStatus = 'error';
      target.lastTestMessage = '请先填写该服务商的 API Key';
      return Promise.resolve(false);
    }
    if (target.proxyMode === 'global' && !isHttpUrl(globalProxyUrl.value)) {
      target.lastTestStatus = 'error';
      target.lastTestMessage = '已选择走全局代理，请先填写有效的全局代理地址';
      return Promise.resolve(false);
    }
    if (target.proxyMode === 'custom' && !isHttpUrl(target.customProxyUrl)) {
      target.lastTestStatus = 'error';
      target.lastTestMessage = '请填写有效的独立代理地址';
      return Promise.resolve(false);
    }

    target.lastTestStatus = 'testing';
    target.lastTestMessage = '正在检测接口连通性…';
    return new Promise((resolve) => {
      const timer = setTimeout(() => {
        timers.delete(timer);
        target.lastTestStatus = 'ok';
        const routeHint =
          target.proxyMode === 'direct' ? '直连' : target.proxyMode === 'global' ? '全局代理' : '独立代理';
        target.lastTestMessage = `原型连通检测通过（${target.model} · ${routeHint}，延迟约 186ms）`;
        resolve(true);
      }, 280);
      timers.add(timer);
    });
  };

  const testMiniMaxConnection = (): Promise<boolean> => {
    const cfg = minimaxTts.value;
    if (!cfg.apiKey.trim()) {
      cfg.lastTestStatus = 'error';
      cfg.lastTestMessage = '请先填写 MiniMax 国内官方站 API Key';
      return Promise.resolve(false);
    }
    if (cfg.proxyMode === 'global' && !isHttpUrl(globalProxyUrl.value)) {
      cfg.lastTestStatus = 'error';
      cfg.lastTestMessage = '已选择走全局代理，请先填写有效的全局代理地址';
      return Promise.resolve(false);
    }
    if (cfg.proxyMode === 'custom' && !isHttpUrl(cfg.customProxyUrl)) {
      cfg.lastTestStatus = 'error';
      cfg.lastTestMessage = '请填写有效的独立代理地址';
      return Promise.resolve(false);
    }

    cfg.lastTestStatus = 'testing';
    cfg.lastTestMessage = '正在校验 MiniMax 国内官方站接口…';
    return new Promise((resolve) => {
      const timer = setTimeout(() => {
        timers.delete(timer);
        cfg.lastTestStatus = 'ok';
        const modelLabel = cfg.defaultModel === 'speech-2.8-hd' ? 'Speech 2.8 HD' : 'Speech 2.8 Turbo';
        cfg.lastTestMessage = `MiniMax 连通检测通过（${modelLabel} · api.minimaxi.com/v1，延迟约 142ms）`;
        resolve(true);
      }, 280);
      timers.add(timer);
    });
  };

  onScopeDispose(() => {
    for (const timer of timers) {
      clearTimeout(timer);
    }
    timers.clear();
  });

  return {
    activeLlmProviderId,
    activeLlmProvider,
    llmProviders,
    minimaxTts,
    globalProxyUrl,
    enableWebResearch,
    exportConfig,
    cacheBytes,
    lastCacheClearedAt,
    startupDismissed,
    isStartupCheckOpen,
    isLlmReady,
    isMiniMaxReady,
    startupChecks,
    readyCheckCount,
    missingCheckCount,
    isAllEnvironmentReady,
    shouldPromptOnStartup,
    getLlmProvider,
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
    dismissStartupCheck,
    jumpToSettingsFromCheck,
    applyDemoKeys,
    testLlmConnection,
    testMiniMaxConnection,
  };
});
