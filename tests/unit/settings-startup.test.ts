import { describe, expect, it } from '@rstest/core';
import { createPinia, setActivePinia } from 'pinia';

import { useAppStore, useSettingsStore } from '@/stores';

describe('设置中心与启动环境检测', () => {
  it('默认 LLM 不含阿里云百炼，语音引擎固定直连 MiniMax 国内官方站', () => {
    setActivePinia(createPinia());
    const settings = useSettingsStore();

    expect(settings.llmProviders.some((item) => /百炼|dashscope/i.test(`${item.id}${item.label}`))).toBe(false);
    expect(settings.minimaxTts.baseUrl).toBe('https://api.minimaxi.com/v1');
    expect(settings.minimaxTts.defaultModel).toBe('speech-2.8-hd');
    expect(settings.minimaxTts.proxyMode).toBe('direct');
  });

  it('未配置密钥时触发启动检测引导，填入密钥或演示密钥后实时全绿且跳过可记忆', async () => {
    setActivePinia(createPinia());
    const settings = useSettingsStore();

    expect(settings.readyCheckCount).toBe(2);
    expect(settings.missingCheckCount).toBe(2);
    expect(settings.shouldPromptOnStartup).toBe(true);

    // 缺少 Key 时连通测试返回 false 并给出明确提示
    const failLlm = await settings.testLlmConnection('deepseek');
    expect(failLlm).toBe(false);
    expect(settings.getLlmProvider('deepseek')?.lastTestStatus).toBe('error');

    const failTts = await settings.testMiniMaxConnection();
    expect(failTts).toBe(false);
    expect(settings.minimaxTts.lastTestStatus).toBe('error');

    // 本机 Ollama 无需 Key 即可视为就绪
    settings.setActiveLlmProvider('ollama');
    expect(settings.isLlmReady).toBe(true);
    expect(settings.readyCheckCount).toBe(3);

    // 填入 MiniMax Key 后 4 项全部就绪且通过连通检测
    settings.updateMiniMaxTts({ apiKey: 'mm-test-session-key' });
    expect(settings.isAllEnvironmentReady).toBe(true);
    expect(settings.readyCheckCount).toBe(4);
    expect(settings.shouldPromptOnStartup).toBe(false);

    const okTts = await settings.testMiniMaxConnection();
    expect(okTts).toBe(true);
    expect(settings.minimaxTts.lastTestStatus).toBe('ok');
  });

  it('工作根目录修改实时同步到 AppStore，清理缓存清零字节数', () => {
    const pinia = createPinia();
    setActivePinia(pinia);
    const app = useAppStore();
    const settings = useSettingsStore();

    settings.updateWorkspaceRoot('E:\\StudioAssets\\');
    expect(app.workspaceRoot).toBe('E:\\StudioAssets');

    settings.resetWorkspaceRoot();
    expect(app.workspaceRoot).toBe('D:\\FoleyStage');

    expect(settings.cacheBytes).toBeGreaterThan(0);
    const freed = settings.clearAudioCache();
    expect(freed).toBeGreaterThan(0);
    expect(settings.cacheBytes).toBe(0);
    expect(settings.lastCacheClearedAt).toBe('刚刚');
  });

  it('从启动环境检测跳转设置可精准定位分区，演示密钥仅保存在内存会话', () => {
    const pinia = createPinia();
    setActivePinia(pinia);
    const app = useAppStore();
    const settings = useSettingsStore();

    settings.openStartupCheck();
    expect(settings.isStartupCheckOpen).toBe(true);

    settings.jumpToSettingsFromCheck('export');
    expect(settings.isStartupCheckOpen).toBe(false);
    expect(settings.startupDismissed).toBe(true);
    expect(app.isSettingsOpen).toBe(true);
    expect(app.settingsTab).toBe('export');

    settings.applyDemoKeys();
    expect(settings.isAllEnvironmentReady).toBe(true);
  });
});
