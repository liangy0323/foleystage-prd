import { describe, expect, it } from '@rstest/core';
import { createPinia, setActivePinia } from 'pinia';

import { useAppStore, useSettingsStore } from '@/stores';

describe('设置中心与启动环境检测', () => {
  it('思考偏好按模型独立保存，未知档位不写入，换模型 ID 或恢复默认后清空', () => {
    setActivePinia(createPinia());
    const settings = useSettingsStore();
    settings.setActiveLlmProvider('deepseek');
    settings.setThinkingEffort('high');
    const id = settings.addLlmModel('deepseek', { ...settings.activeLlmProvider, label: '日常写作' });
    expect(settings.activeLlmProvider.effort).toBeUndefined();
    settings.setThinkingEffort('low');
    settings.setThinkingEffort('on');
    expect(settings.activeLlmProvider.effort).toBe('low');
    settings.updateLlmProvider(id, { model: 'other' });
    settings.setThinkingEffort('high');
    expect(settings.activeLlmProvider.effort).toBeUndefined();
    settings.setActiveLlmProvider('deepseek');
    expect(settings.activeLlmProvider.effort).toBe('high');
    settings.setThinkingEffort();
    expect(settings.activeLlmProvider.effort).toBeUndefined();
  });

  it('默认 LLM 不含阿里云百炼，语音引擎为独立的百炼业务空间', () => {
    setActivePinia(createPinia());
    const settings = useSettingsStore();

    expect(settings.llmProviders.some((item) => /百炼|dashscope/i.test(`${item.id}${item.label}`))).toBe(false);
    expect(settings.qwenTts.workspaceId).toBe('');
    expect(settings.startupChecks.find((row) => row.id === 'tts')?.title).toContain('千问');
    expect(settings.qwenTts.proxyMode).toBe('direct');
  });

  it('支持豆包预设，新增后沿用方舟模型 ID 与接口地址', () => {
    setActivePinia(createPinia());
    const settings = useSettingsStore();
    const preset = settings.llmPresets.find((item) => item.id === 'doubao');
    if (!preset) throw new Error('缺少豆包预设');
    const id = settings.addLlmModel('doubao', { ...preset, label: '' });
    expect(settings.getLlmProvider(id)).toMatchObject({
      presetId: 'doubao',
      model: 'doubao-seed-2-2-turbo-261215',
      baseUrl: 'https://ark.cn-beijing.volces.com/api/v3',
      requiresKey: true,
    });
    expect(settings.activeLlmProviderId).toBe(id);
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

    const failTts = await settings.testQwenConnection();
    expect(failTts).toBe(false);
    expect(settings.qwenTts.lastTestStatus).toBe('error');

    // 本机 Ollama 无需 Key 即可视为就绪
    settings.setActiveLlmProvider('ollama');
    expect(settings.isLlmReady).toBe(true);
    expect(settings.readyCheckCount).toBe(3);

    // 填入百炼演示配置 后 4 项全部就绪且通过连通检测
    settings.updateQwenTts({ apiKey: 'demo-key', workspaceId: 'demo' });
    expect(settings.isAllEnvironmentReady).toBe(true);
    expect(settings.readyCheckCount).toBe(4);
    expect(settings.shouldPromptOnStartup).toBe(false);

    const okTts = await settings.testQwenConnection();
    expect(okTts).toBe(true);
    expect(settings.qwenTts.lastTestStatus).toBe('ok');
  });

  it('千问草稿模拟检测不改变已保存配置，保存失败时仍沿用原配置', async () => {
    setActivePinia(createPinia());
    const settings = useSettingsStore();
    const draft = { ...settings.qwenTts, workspaceId: 'demo-space', apiKey: 'demo-key' };
    expect(await settings.testQwenConnection(draft)).toBe(true);
    expect(draft.lastTestStatus).toBe('ok');
    expect(settings.qwenTts.workspaceId).toBe('');
    expect(settings.qwenTts.lastTestStatus).toBe('idle');
    expect(settings.isQwenReady).toBe(false);
    settings.updateQwenTts({ workspaceId: draft.workspaceId, apiKey: draft.apiKey });
    expect(settings.isQwenReady).toBe(true);
    expect(() => settings.updateQwenTts({ workspaceId: 'different', proxyMode: 'custom', customProxyUrl: '' })).toThrow(
      '独立代理'
    );
    expect(settings.qwenTts.workspaceId).toBe('demo-space');
    expect(settings.qwenTts.proxyMode).toBe('direct');
  });

  it('同一服务商可新增多个独立模型，首个自动选用，后续添加不切换', () => {
    setActivePinia(createPinia());
    const settings = useSettingsStore();
    const input = {
      label: '剧本',
      model: 'writer',
      baseUrl: 'https://example.com/v1',
      apiKey: 'demo',
      proxyMode: 'direct' as const,
      customProxyUrl: '',
    };
    const first = settings.addLlmModel('deepseek', input);
    const second = settings.addLlmModel('deepseek', { ...input, label: '导演', model: 'director', apiKey: '' });
    expect(settings.activeLlmProviderId).toBe(first);
    expect(settings.activeLlmProvider.model).toBe('writer');
    expect(settings.getLlmProvider(second)?.apiKey).toBe('');
    expect(() => settings.addLlmModel('deepseek', input)).toThrow('名称已存在');
    settings.setActiveLlmProvider(second);
    expect(settings.activeLlmProvider.model).toBe('director');
    settings.removeLlmModel(second);
    expect(settings.activeLlmProviderId).toBe(first);
    settings.removeLlmModel(first);
    expect(settings.activeLlmProviderId).toBe('deepseek');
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

    expect(settings.startupChecks.map(({ id, targetTab }) => [id, targetTab])).toEqual([
      ['workspace', 'storage'],
      ['audio', 'export'],
      ['llm', 'models'],
      ['tts', 'speech'],
    ]);
    settings.jumpToSettingsFromCheck('speech');
    expect(settings.isStartupCheckOpen).toBe(false);
    expect(settings.startupDismissed).toBe(true);
    expect(app.isSettingsOpen).toBe(true);
    expect(app.settingsTab).toBe('speech');

    settings.applyDemoKeys();
    expect(settings.isAllEnvironmentReady).toBe(true);
  });
});
