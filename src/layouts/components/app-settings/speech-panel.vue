<template>
  <section class="speech-panel" aria-label="百炼千问">
    <header class="speech-panel__row">
      <div>
        <h2 class="speech-panel__heading">
          百炼千问
          <span class="speech-panel__state" :class="{ 'speech-panel__state--ready': isQwenReady }">{{
            isQwenReady ? '已配置' : '待配置'
          }}</span>
        </h2>
        <p class="speech-panel__hint">阿里云百炼 · 北京</p>
      </div>
      <base-button v-if="readOnly" size="sm" variant="secondary" @click="editing = true">编辑</base-button>
      <div v-else class="speech-panel__actions">
        <span v-if="dirty" class="speech-panel__state">未保存</span>
        <base-button v-if="editing" size="sm" variant="ghost" @click="reset">取消</base-button>
        <base-button size="sm" :variant="canSave ? 'primary' : 'secondary'" :disabled="!canSave" @click="save">
          保存
        </base-button>
      </div>
    </header>

    <dl v-if="readOnly" class="speech-panel__summary">
      <dt>业务空间 ID</dt>
      <dd>{{ qwenTts.workspaceId }}</dd>
      <dt>API Key</dt>
      <dd aria-label="密钥已隐藏">••••••••</dd>
      <dt>网络代理</dt>
      <dd>
        {{ props.proxyOptions.find((option) => option.value === qwenTts.proxyMode)?.label }}
        <span v-if="qwenTts.proxyMode === 'custom'">{{ qwenTts.customProxyUrl }}</span>
        <span v-else-if="qwenTts.proxyMode === 'global'">{{ globalProxyUrl }}</span>
      </dd>
    </dl>

    <template v-else>
      <div class="speech-panel__fields">
        <label class="speech-panel__field">
          业务空间 ID
          <base-input
            :model-value="draft.workspaceId"
            aria-label="业务空间 ID"
            placeholder="输入北京地域的业务空间 ID"
            @update:model-value="edit({ workspaceId: $event })"
          />
        </label>
        <div class="speech-panel__field">
          <label for="speech-key">API Key</label>
          <base-input
            id="speech-key"
            :model-value="draft.apiKey"
            aria-label="API Key"
            type="password"
            show-password
            autocomplete="off"
            placeholder="输入演示密钥"
            @update:model-value="edit({ apiKey: $event })"
          />
          <p class="speech-panel__hint">密钥仅在本次会话中保留，请勿输入真实密钥。</p>
        </div>
      </div>

      <div class="speech-panel__fields">
        <div class="speech-panel__row">
          <div>
            网络代理
            <p class="speech-panel__hint">
              {{
                draft.proxyMode === 'global'
                  ? globalProxyUrl || '请在网络代理中填写全局地址'
                  : '仅对百炼千问语音服务生效'
              }}
            </p>
          </div>
          <base-segmented
            :model-value="draft.proxyMode"
            :options="props.proxyOptions"
            aria-label="代理策略"
            @update:model-value="changeProxy"
          />
        </div>
        <label v-if="draft.proxyMode === 'custom'" class="speech-panel__field">
          独立代理地址
          <base-input
            :model-value="draft.customProxyUrl"
            aria-label="独立代理地址"
            placeholder="http://127.0.0.1:7897"
            @update:model-value="edit({ customProxyUrl: $event })"
          />
        </label>
      </div>
    </template>

    <div class="speech-panel__row">
      <div>
        连通性测试
        <p
          class="speech-panel__hint"
          role="status"
          :class="{
            'speech-panel__hint--error': draft.lastTestStatus === 'error',
            'speech-panel__hint--ok': draft.lastTestStatus === 'ok',
          }"
        >
          {{ draft.lastTestMessage || '使用当前输入模拟检测，不请求云端。' }}
        </p>
      </div>
      <base-button
        variant="secondary"
        size="sm"
        :loading="draft.lastTestStatus === 'testing'"
        @click="testQwenConnection(draft)"
        >测试连通</base-button
      >
    </div>
  </section>
</template>

<script setup lang="ts">
import { toast } from '@/composables';
import { useSettingsStore } from '@/stores';
import type { ProxyMode, QwenTtsConfig, SegmentedOption } from '@/types';

interface Props {
  /**
   * 与聊天模型共用的代理选项
   */
  proxyOptions: readonly SegmentedOption<ProxyMode>[];
}

const props = defineProps<Props>();
const settings = useSettingsStore();
const { qwenTts, isQwenReady, globalProxyUrl } = storeToRefs(settings);
const { updateQwenTts, testQwenConnection } = settings;
const draft = ref({ ...qwenTts.value });
const editing = ref(false);
const readOnly = computed(() => isQwenReady.value && !editing.value);

type SpeechFields = Pick<QwenTtsConfig, 'workspaceId' | 'apiKey' | 'proxyMode' | 'customProxyUrl'>;
const dirty = computed(() => {
  const saved = qwenTts.value;
  const current = draft.value;
  return (
    current.workspaceId !== saved.workspaceId ||
    current.apiKey !== saved.apiKey ||
    current.proxyMode !== saved.proxyMode ||
    (current.proxyMode === 'custom' && current.customProxyUrl !== saved.customProxyUrl)
  );
});

const canSave = computed(() => dirty.value && !!draft.value.workspaceId.trim() && !!draft.value.apiKey.trim());

// 每次修改都替换草稿，旧检测即使稍后完成，也只会更新旧对象。
const edit = (patch: Partial<SpeechFields>): void => {
  draft.value = { ...draft.value, ...patch, lastTestStatus: 'idle', lastTestMessage: '' };
};

const changeProxy = (mode: ProxyMode | null): void => {
  if (mode) edit({ proxyMode: mode });
};

const reset = (): void => {
  draft.value = { ...qwenTts.value };
  editing.value = false;
};

const save = (): void => {
  if (!canSave.value) return;
  const { workspaceId, apiKey, proxyMode, customProxyUrl } = draft.value;
  try {
    updateQwenTts({
      workspaceId: workspaceId.trim(),
      apiKey: apiKey.trim(),
      proxyMode,
      customProxyUrl: proxyMode === 'custom' ? customProxyUrl.trim() : qwenTts.value.customProxyUrl,
    });
    reset();
    toast.success('语音配置已保存');
  } catch (error) {
    toast.error(error instanceof Error ? error.message : '语音配置保存失败');
  }
};
</script>

<style lang="scss" src="./speech-panel.scss" scoped></style>
