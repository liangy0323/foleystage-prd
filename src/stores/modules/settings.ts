import { DEFAULT_WORKSPACE_ROOT } from '@/constants';
import { effortOptions } from '@/engine/thinking-effort';
import { useAppStore } from './app';
import type {
  ExportSettingsConfig,
  LlmProviderConfig,
  LlmProviderId,
  LlmPresetId,
  QwenTtsConfig,
  PersistedSettingsSnapshot,
  ProxyMode,
  SettingsTabId,
  ThinkingEffort,
  StartupCheckItem,
} from '@/types';

const SETTINGS_STORAGE_KEY = 'foleystage:settings:v1';
const MINIMAX_CN_BASE_URL = 'https://api.minimaxi.com/v1';
const INITIAL_CACHE_BYTES = 184_320_000;

const llmPresets: readonly (LlmProviderConfig & { id: LlmPresetId })[] = [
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
    id: 'doubao',
    label: '豆包',
    protocol: 'openai-chat',
    baseUrl: 'https://ark.cn-beijing.volces.com/api/v3',
    model: 'doubao-seed-2-2-turbo-261215',
    apiKey: '',
    requiresKey: true,
    proxyMode: 'direct',
    customProxyUrl: '',
    lastTestStatus: 'idle',
    lastTestMessage: '',
  },
  {
    id: 'glm',
    label: 'GLM',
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

const createInitialQwenTts = (): QwenTtsConfig => ({
  workspaceId: '',
  apiKey: '',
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
  const llmProviders = ref<LlmProviderConfig[]>(llmPresets.map((preset) => ({ ...preset })));
  const qwenTts = ref<QwenTtsConfig>(createInitialQwenTts());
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
      if (saved.llmProviders && typeof saved.llmProviders === 'object') {
        // 先从干净预设还原新增模型，随后只读取白名单内的非敏感字段。
        for (const [id, item] of Object.entries(saved.llmProviders)) {
          const preset = llmPresets.find((entry) => entry.id === item?.presetId);
          if (!preset || !item || !/^model-[\w-]+$/.test(id) || typeof item.label !== 'string' || !item.label.trim())
            continue;
          llmProviders.value.push({ ...preset, id: id as LlmProviderId, presetId: preset.id, label: item.label });
        }
        for (const provider of llmProviders.value) {
          const patch = saved.llmProviders[provider.id];
          if (!patch) continue;
          if (typeof patch.baseUrl === 'string') provider.baseUrl = patch.baseUrl;
          if (typeof patch.model === 'string') provider.model = patch.model;
          if (patch.effort && effortOptions(provider).includes(patch.effort)) provider.effort = patch.effort;
          if (isValidProxyMode(patch.proxyMode)) provider.proxyMode = patch.proxyMode;
          if (typeof patch.customProxyUrl === 'string') provider.customProxyUrl = patch.customProxyUrl;
        }
      }
      if (saved.activeLlmProviderId && llmProviders.value.some((item) => item.id === saved.activeLlmProviderId)) {
        activeLlmProviderId.value = saved.activeLlmProviderId;
      }
      if (saved.qwenTts && typeof saved.qwenTts === 'object') {
        if (typeof saved.qwenTts.workspaceId === 'string') qwenTts.value.workspaceId = saved.qwenTts.workspaceId;
        if (isValidProxyMode(saved.qwenTts.proxyMode)) {
          qwenTts.value.proxyMode = saved.qwenTts.proxyMode;
        }
        if (typeof saved.qwenTts.customProxyUrl === 'string') {
          qwenTts.value.customProxyUrl = saved.qwenTts.customProxyUrl;
        }
      }
      if (typeof saved.globalProxyUrl === 'string') globalProxyUrl.value = saved.globalProxyUrl;
      // PRD 2.0：Agent 联网检索永久 100% 开启，不作为可关闭项。
      enableWebResearch.value = true;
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

  const persistNonSensitiveSettings = (speech = qwenTts.value): boolean => {
    if (typeof window === 'undefined') return true;
    const llmSafe: PersistedSettingsSnapshot['llmProviders'] = {};
    for (const provider of llmProviders.value) {
      llmSafe[provider.id] = {
        label: provider.label,
        presetId: provider.presetId,
        baseUrl: provider.baseUrl,
        model: provider.model,
        effort: provider.effort,
        proxyMode: provider.proxyMode,
        customProxyUrl: provider.customProxyUrl,
      };
    }
    const payload: PersistedSettingsSnapshot = {
      workspaceRoot: appStore.workspaceRoot,
      activeLlmProviderId: activeLlmProviderId.value,
      llmProviders: llmSafe,
      qwenTts: {
        workspaceId: speech.workspaceId,
        proxyMode: speech.proxyMode,
        customProxyUrl: speech.customProxyUrl,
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
      return true;
    } catch {
      return false;
    }
  };

  loadPersistedSettings();

  const activeLlmProvider = computed<LlmProviderConfig>(
    () => llmProviders.value.find((item) => item.id === activeLlmProviderId.value) ?? llmProviders.value[0]
  );

  // 用户添加的模型排在预设之前，设置和导演台共用同一份选项。
  const modelOptions = computed(() =>
    [...llmProviders.value]
      .sort((left, right) => Number(Boolean(right.presetId)) - Number(Boolean(left.presetId)))
      .map(({ id, label, model }) => ({
        value: id,
        label,
        description: model === label ? undefined : model,
      }))
  );

  const isLlmReady = computed(() => {
    const provider = activeLlmProvider.value;
    if (!provider) return false;
    if (!provider.baseUrl.trim() || !provider.model.trim()) return false;
    return !provider.requiresKey || provider.apiKey.trim().length > 0;
  });

  const isQwenReady = computed(() => qwenTts.value.apiKey.trim().length > 0 && !!qwenTts.value.workspaceId.trim());

  const startupChecks = computed<StartupCheckItem[]>(() => {
    const root = appStore.workspaceRoot || DEFAULT_WORKSPACE_ROOT;
    const llm = activeLlmProvider.value;
    return [
      {
        id: 'workspace',
        title: '本地工作根目录',
        status: root.trim().length > 0 ? 'ready' : 'missing',
        statusLabel: '可读写',
        detail: `${root}（含 projects / voices / cache）`,
        hint: '所有工程、原稿、参考干声与成品音频均在本地目录闭环保存。',
        targetTab: 'storage',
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
        hint: '可以先手写剧本和浏览示例。',
        targetTab: 'models',
        actionLabel: '去配置大模型',
      },
      {
        id: 'tts',
        title: '百炼千问配音与音色设计',
        status: isQwenReady.value ? 'ready' : 'missing',
        statusLabel: isQwenReady.value ? '演示配置就绪' : '待配置',
        detail: isQwenReady.value ? '百炼千问 · 模拟连接' : '尚未填写百炼演示密钥或业务空间',
        hint: '网页仅作交互演示，无需输入真实密钥。',
        targetTab: 'speech',
        actionLabel: '配置语音',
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

  const setThinkingEffort = (effort?: ThinkingEffort): void => {
    const provider = activeLlmProvider.value;
    if (effort && !effortOptions(provider).includes(effort)) return;
    if (provider.effort === effort) return;
    provider.effort = effort;
    persistNonSensitiveSettings();
  };

  const addLlmModel = (
    presetId: LlmPresetId,
    input: Pick<LlmProviderConfig, 'label' | 'model' | 'baseUrl' | 'apiKey' | 'proxyMode' | 'customProxyUrl'>
  ): LlmProviderId => {
    const preset = llmPresets.find((item) => item.id === presetId);
    if (!preset) throw new Error('请选择模型服务商');
    const model = input.model.trim();
    const label = input.label.trim() || model;
    if (!model) throw new Error('请填写模型 ID');
    if (llmProviders.value.some((item) => item.label === label)) throw new Error('名称已存在，请使用不同的显示名称');
    if (!isHttpUrl(input.baseUrl)) throw new Error('请填写有效的接口地址');
    if (input.proxyMode === 'custom' && !isHttpUrl(input.customProxyUrl)) throw new Error('请填写有效的独立代理地址');
    const id: LlmProviderId = `model-${crypto.randomUUID()}`;
    const first = !llmProviders.value.some((item) => item.presetId);
    llmProviders.value.push({
      ...preset,
      id,
      presetId,
      label,
      model,
      baseUrl: input.baseUrl.trim(),
      apiKey: input.apiKey.trim(),
      proxyMode: input.proxyMode,
      customProxyUrl: input.customProxyUrl.trim(),
    });
    if (first) activeLlmProviderId.value = id;
    persistNonSensitiveSettings();
    return id;
  };

  const removeLlmModel = (id: LlmProviderId): void => {
    const index = llmProviders.value.findIndex((item) => item.id === id && item.presetId);
    if (index < 0) return;
    llmProviders.value.splice(index, 1);
    if (activeLlmProviderId.value === id) {
      activeLlmProviderId.value = llmProviders.value.find((item) => item.presetId)?.id ?? 'deepseek';
    }
    persistNonSensitiveSettings();
  };

  const updateLlmProvider = (
    id: LlmProviderId,
    patch: Partial<Pick<LlmProviderConfig, 'baseUrl' | 'model' | 'apiKey' | 'proxyMode' | 'customProxyUrl'>>
  ): void => {
    const target = getLlmProvider(id);
    if (!target) return;
    if (patch.model !== undefined && patch.model !== target.model) delete target.effort;
    Object.assign(target, patch);
    target.lastTestStatus = 'idle';
    target.lastTestMessage = '';
    persistNonSensitiveSettings();
  };

  const speechProxyError = (cfg: QwenTtsConfig): string => {
    if (cfg.proxyMode === 'global' && !isHttpUrl(globalProxyUrl.value)) return '请在网络代理中填写有效的全局代理地址';
    if (cfg.proxyMode === 'custom' && !isHttpUrl(cfg.customProxyUrl)) return '请填写有效的独立代理地址';
    return '';
  };

  const updateQwenTts = (
    patch: Partial<Pick<QwenTtsConfig, 'apiKey' | 'workspaceId' | 'proxyMode' | 'customProxyUrl'>>
  ): void => {
    const next: QwenTtsConfig = { ...qwenTts.value, ...patch, lastTestStatus: 'idle', lastTestMessage: '' };
    const error = speechProxyError(next);
    if (error) throw new Error(error);
    // 写入失败时保留原配置，让页面继续展示尚未提交的草稿。
    if (!persistNonSensitiveSettings(next)) throw new Error('无法保存语音配置，请检查浏览器存储权限后重试');
    qwenTts.value = next;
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
    if (!qwenTts.value.workspaceId) qwenTts.value.workspaceId = 'demo';
    if (!qwenTts.value.apiKey.trim()) {
      qwenTts.value.apiKey = 'qwen-demo-session';
      qwenTts.value.lastTestStatus = 'ok';
      qwenTts.value.lastTestMessage = '百炼千问演示连接就绪（仅当前会话有效）';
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

  const testQwenConnection = (cfg: QwenTtsConfig = qwenTts.value): Promise<boolean> => {
    if (!cfg.apiKey.trim() || !cfg.workspaceId.trim()) {
      cfg.lastTestStatus = 'error';
      cfg.lastTestMessage = '请先填写演示密钥和业务空间';
      return Promise.resolve(false);
    }
    const error = speechProxyError(cfg);
    if (error) {
      cfg.lastTestStatus = 'error';
      cfg.lastTestMessage = error;
      return Promise.resolve(false);
    }

    cfg.lastTestStatus = 'testing';
    cfg.lastTestMessage = '正在模拟语音检测…';
    return new Promise((resolve) => {
      const timer = setTimeout(() => {
        timers.delete(timer);
        cfg.lastTestStatus = 'ok';
        cfg.lastTestMessage = '模拟配置有效，未请求云端';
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
    qwenTts,
    globalProxyUrl,
    enableWebResearch,
    exportConfig,
    cacheBytes,
    lastCacheClearedAt,
    startupDismissed,
    isStartupCheckOpen,
    isLlmReady,
    isQwenReady,
    startupChecks,
    readyCheckCount,
    missingCheckCount,
    isAllEnvironmentReady,
    shouldPromptOnStartup,
    getLlmProvider,
    llmPresets,
    modelOptions,
    addLlmModel,
    removeLlmModel,
    setActiveLlmProvider,
    setThinkingEffort,
    updateLlmProvider,
    updateQwenTts,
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
    testQwenConnection,
  };
});
