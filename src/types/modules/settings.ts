import type { ExportFormat, LoudnessTarget } from './workbench';

/**
 * 设置中心左侧导航分区标识
 */
export type SettingsTabId = 'models' | 'speech' | 'proxy' | 'export' | 'storage' | 'about';

/**
 * 单个模型服务商的网络代理策略：direct 直连，global 走全局代理，custom 走独立代理地址
 */
export type ProxyMode = 'direct' | 'global' | 'custom';

/**
 * 编剧与导演大模型（LLM）支持的服务商标识（BYOK，支持多协议）
 */
export type LlmPresetId = 'deepseek' | 'kimi' | 'doubao' | 'glm' | 'minimax' | 'gemini' | 'ollama' | 'custom';

/**
 * 预设与用户新增的模型配置各有独立标识。
 */
export type LlmProviderId = LlmPresetId | `model-${string}`;

export type ThinkingEffort = 'off' | 'on' | 'low' | 'medium' | 'high' | 'max';

/**
 * 大模型接口通信协议族
 */
export type LlmProtocol = 'openai-chat' | 'openai-responses' | 'anthropic' | 'ollama';

/**
 * 连通性测试运行状态
 */
export type ConnectionTestStatus = 'idle' | 'testing' | 'ok' | 'error';

/**
 * 单个 LLM 大模型服务商的配置状态
 */
export interface LlmProviderConfig {
  /**
   * 服务商稳定标识
   */
  id: LlmProviderId;
  /**
   * 新增模型引用的服务商预设，用于恢复协议和密钥要求。
   */
  presetId?: LlmPresetId;
  /**
   * 面向用户的服务商名称
   */
  label: string;
  /**
   * 底层协议类型
   */
  protocol: LlmProtocol;
  /**
   * 接口基础地址
   */
  baseUrl: string;
  /**
   * 默认使用的模型名称
   */
  model: string;
  /** 仅记录主动选择的档位，留空时沿用模型默认设置。 */
  effort?: ThinkingEffort;
  /**
   * 仅存于当前内存会话的 API Key（正式桌面端经 safeStorage 加密存储，绝不写明文）
   */
  apiKey: string;
  /**
   * 是否必须填写 API Key（本机 Ollama 允许免密）
   */
  requiresKey: boolean;
  /**
   * 独立网络代理策略
   */
  proxyMode: ProxyMode;
  /**
   * 当 proxyMode 为 custom 时使用的独立代理地址
   */
  customProxyUrl: string;
  /**
   * 最近一次连通测试状态
   */
  lastTestStatus: ConnectionTestStatus;
  /**
   * 最近一次连通测试反馈文案
   */
  lastTestMessage: string;
}

/**
 * 千问语音与声音克隆配置
 */
export interface QwenTtsConfig {
  /**
   * 业务空间 ID
   */
  workspaceId: string;
  /**
   * 仅存于当前内存会话的 千问 API Key（正式桌面端经 safeStorage 加密保存）
   */
  apiKey: string;

  /**
   * 独立网络代理策略（国内直连推荐 direct）
   */
  proxyMode: ProxyMode;
  /**
   * 当 proxyMode 为 custom 时使用的独立代理地址
   */
  customProxyUrl: string;
  /**
   * 最近一次连通测试状态
   */
  lastTestStatus: ConnectionTestStatus;
  /**
   * 最近一次连通测试反馈文案
   */
  lastTestMessage: string;
}

/**
 * 音频导出与本地缓存默认参数
 */
export interface ExportSettingsConfig {
  /**
   * 默认成品封装格式
   */
  defaultFormat: ExportFormat;
  /**
   * 默认响度标准化目标（LUFS）
   */
  defaultLoudness: LoudnessTarget;
  /**
   * 导出成品音频时是否同步输出精确时间轴 .lrc 字幕（对接 PrismReel 视频制作）
   */
  exportLrcSubtitle: boolean;
}

/**
 * 启动环境检测单项标识
 */
export type StartupCheckId = 'workspace' | 'audio' | 'llm' | 'tts';

/**
 * 启动环境检测单项状态：ready 已就绪，missing 缺失待配置
 */
export type StartupCheckStatus = 'ready' | 'missing';

/**
 * 启动环境检测结果条目
 */
export interface StartupCheckItem {
  /**
   * 检测项稳定标识
   */
  id: StartupCheckId;
  /**
   * 检测项标题
   */
  title: string;
  /**
   * 当前状态
   */
  status: StartupCheckStatus;
  /**
   * 短状态徽标文案
   */
  statusLabel: string;
  /**
   * 当前检测详情或生效配置说明
   */
  detail: string;
  /**
   * 缺失时的补充边界提示（如无 Key 仍可手写）
   */
  hint: string;
  /**
   * 跳转设置处理时对应的分区标识
   */
  targetTab: SettingsTabId;
  /**
   * 缺失项右侧动作文案
   */
  actionLabel?: string;
}

/**
 * 仅持久化到 localStorage 的非敏感设置快照（严禁包含任何 API Key）
 */
export interface PersistedSettingsSnapshot {
  /**
   * 工作根目录路径
   */
  workspaceRoot: string;
  /**
   * 当前聊天使用的模型配置
   */
  activeLlmProviderId: LlmProviderId;
  /**
   * 各 LLM 服务商的非敏感配置覆盖项
   */
  llmProviders: Partial<
    Record<
      LlmProviderId,
      Pick<LlmProviderConfig, 'baseUrl' | 'model' | 'effort' | 'proxyMode' | 'customProxyUrl' | 'presetId' | 'label'>
    >
  >;
  /**
   * 千问 TTS 非敏感配置
   */
  qwenTts: Pick<QwenTtsConfig, 'workspaceId' | 'proxyMode' | 'customProxyUrl'>;
  /**
   * 全局网络代理地址
   */
  globalProxyUrl: string;
  /**
   * 建剧时是否默认开启 Agent 联网立意检索
   */
  enableWebResearch: boolean;
  /**
   * 导出默认设置
   */
  exportConfig: ExportSettingsConfig;
  /**
   * 模拟本地临时音频缓存字节数
   */
  cacheBytes: number;
  /**
   * 上次清理缓存时间文案
   */
  lastCacheClearedAt: string;
  /**
   * 用户是否已看过或暂缓跳过首次启动环境检测引导
   */
  startupDismissed: boolean;
}
