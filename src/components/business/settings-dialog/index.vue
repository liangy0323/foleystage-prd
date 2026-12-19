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
              ref="tabRefs"
              role="tab"
              :id="'settings-tab-' + tab.id"
              aria-controls="settings-panel"
              :aria-selected="activeTab === tab.id"
              :tabindex="activeTab === tab.id ? 0 : -1"
              v-for="tab in tabs"
              :key="tab.id"
              type="button"
              class="settings-dialog__tab"
              :class="{ 'settings-dialog__tab--active': activeTab === tab.id }"
              @click="activeTab = tab.id"
            >
              <base-icon :icon="tab.icon" :size="16" :stroke-width="1.8" aria-hidden="true" />
              <span>{{ tab.label }}</span>
            </button>
          </div>
        </aside>

        <div
          class="settings-dialog__body"
          role="tabpanel"
          id="settings-panel"
          :aria-labelledby="'settings-tab-' + activeTab"
        >
          <header class="settings-dialog__head">
            <h3>{{ currentTabLabel }}</h3>
            <button type="button" class="settings-dialog__close" aria-label="关闭设置" @click="emits('close')">
              <base-icon icon="X" :size="16" aria-hidden="true" />
            </button>
          </header>

          <div class="settings-dialog__content">
            <template v-if="activeTab === 'models'">
              <div class="skeleton-block">
                <strong>编剧 / 导演大模型（LLM Provider）</strong>
                <p>支持阿里云百炼、DeepSeek、Kimi、GLM、MiniMax、Gemini、Ollama；每项支持独立代理开关。</p>
              </div>
              <div class="skeleton-block">
                <strong>配音语音引擎（TTS Provider）</strong>
                <p>有声剧配音统一使用 MiniMax。</p>
              </div>
              <div class="skeleton-block">
                <strong>网络代理配置</strong>
                <p>全局可选代理地址（如 127.0.0.1:7897），每个服务商可独立切换直连 / 走代理。</p>
              </div>
            </template>

            <template v-else-if="activeTab === 'export'">
              <div class="skeleton-block">
                <strong>默认导出目录与音频响度</strong>
                <p>默认输出路径、FFmpeg 两遍 R128 响度目标（-16 LUFS）、逐句 WAV 缓存清理与占用统计。</p>
              </div>
            </template>

            <template v-else>
              <div class="setting-row">
                <div>
                  <strong>FoleyStage（幕声）v0.1.0-prd</strong>
                  <p>开源（MIT）、本地优先、BYOK 的“一人剧组”精品有声剧导演台。</p>
                </div>
                <span class="accent-chip">
                  <span class="accent-chip__dot" />
                  <span class="accent-chip__value u-tabular">#2DD4BF</span>
                </span>
              </div>
              <div class="skeleton-block">
                <strong>深色制片主题（单一视觉体系）</strong>
                <p>深灰工作区衬托画本和音轨，幕声青标记当前选中项与播放进度。主操作使用深青底和白字。</p>
              </div>
            </template>
          </div>
        </div>
      </div>
    </div>
  </teleport>
</template>

<script setup lang="ts">
import { useEscapeStack, useScrollLock } from '@/composables';
import type { LucideIconName } from '@/types';
import { handleOptionNavigation } from '@/utils';

/**
 * 对外通知的事件及参数顺序
 */
interface Emits {
  /**
   * 请求关闭
   */
  close: [];
}

const emits = defineEmits<Emits>();

const tabs: ReadonlyArray<{ id: 'models' | 'export' | 'about'; label: string; icon: LucideIconName }> = [
  { id: 'models', label: '模型与密钥', icon: 'KeyRound' },
  { id: 'export', label: '导出与存储', icon: 'FolderOutput' },
  { id: 'about', label: '关于幕声', icon: 'Info' },
];

const activeTab = ref<'models' | 'export' | 'about'>('models');
const tabRefs = useTemplateRef<HTMLButtonElement[]>('tabRefs');
const trigger = document.activeElement;
useScrollLock(true);
useEscapeStack(true, () => emits('close'));

const currentTabLabel = computed(() => tabs.find((item) => item.id === activeTab.value)?.label ?? '设置');

onMounted(() => tabRefs.value?.find((item) => item.tabIndex === 0)?.focus());
onUnmounted(() => {
  if (trigger instanceof HTMLElement) trigger.focus();
});
</script>

<style lang="scss" src="./index.scss" scoped></style>
