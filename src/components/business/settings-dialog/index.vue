<template>
  <teleport to="body">
    <div class="dialog-mask" role="dialog" aria-modal="true" aria-label="设置中心" @click.self="emits('close')">
      <div class="settings-dialog">
        <aside class="settings-dialog__nav">
          <h2 class="settings-dialog__title">设置</h2>
          <button
            v-for="tab in tabs"
            :key="tab.id"
            type="button"
            class="settings-dialog__tab"
            :class="{ 'is-active': activeTab === tab.id }"
            @click="activeTab = tab.id"
          >
            <component :is="tab.icon" :size="16" :stroke-width="1.8" />
            <span>{{ tab.label }}</span>
          </button>
        </aside>

        <div class="settings-dialog__body">
          <header class="settings-dialog__head">
            <h3>{{ currentTabLabel }}</h3>
            <button type="button" class="settings-dialog__close" aria-label="关闭设置" @click="emits('close')">
              <x :size="16" />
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
                <p>V1 阿里云百炼单云适配器（Qwen 3.1-plus + MiniMax 2.8-hd + 音色设计）+ 本地 OpenAI 兼容端点。</p>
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
                  <code>#2DD4BF</code>
                </span>
              </div>
              <div class="skeleton-block">
                <strong>深色制片主题（单一视觉体系）</strong>
                <p>
                  参考专业音视频工作台标准，采用纯无色偏中性暗黑层级（工作区 #181818 / 窗口栏、侧栏与卡片 #242424 /
                  导演台面板 #262626）与差异化主色 #2DD4BF（按钮纯白字体），保障多轨色彩与长时间导戏舒适度。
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
import { FolderOutput, Info, KeyRound, X } from '@lucide/vue';

interface Emits {
  close: [];
}

const emits = defineEmits<Emits>();

const tabs = [
  { id: 'models' as const, label: '模型与密钥', icon: KeyRound },
  { id: 'export' as const, label: '导出与存储', icon: FolderOutput },
  { id: 'about' as const, label: '关于幕声', icon: Info },
];

const activeTab = ref<'models' | 'export' | 'about'>('models');

const currentTabLabel = computed(() => tabs.find((item) => item.id === activeTab.value)?.label ?? '设置');
</script>

<style lang="scss" scoped>
.dialog-mask {
  position: fixed;
  inset: 0;
  z-index: var(--z-dialog);
  display: grid;
  place-items: center;
  padding: 24px;
  background-color: var(--bg-backdrop);
}

.settings-dialog {
  display: flex;
  width: min(760px, 100%);
  height: min(500px, 84vh);
  border-radius: var(--radius-xl);
  background-color: var(--bg-panel);
  border: 1px solid var(--border-default);
  box-shadow: var(--shadow-popover);
  overflow: hidden;

  &__nav {
    width: 192px;
    flex-shrink: 0;
    padding: 20px 12px;
    background-color: var(--bg-field);
    border-right: 1px solid var(--border-subtle);
    display: flex;
    flex-direction: column;
    gap: 4px;
  }

  &__title {
    padding: 0 10px 12px;
    font-size: var(--font-size-lg);
    font-weight: 600;
  }

  &__tab {
    display: flex;
    align-items: center;
    gap: 10px;
    height: 38px;
    padding: 0 10px;
    border-radius: var(--radius-md);
    font-size: var(--font-size-md);
    color: var(--text-secondary);
    transition: background-color var(--duration-fast) ease;

    &:hover {
      background-color: var(--bg-nav-hover);
      color: var(--text-primary);
    }

    &.is-active {
      background-color: var(--bg-nav-active);
      color: var(--text-primary);
      font-weight: 600;

      svg {
        color: var(--color-primary);
      }
    }
  }

  &__body {
    flex: 1;
    min-width: 0;
    display: flex;
    flex-direction: column;
  }

  &__head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 18px 22px 14px;
    border-bottom: 1px solid var(--border-subtle);

    h3 {
      font-size: var(--font-size-lg);
      font-weight: 600;
    }
  }

  &__close {
    width: 30px;
    height: 30px;
    border-radius: var(--radius-sm);
    display: grid;
    place-items: center;
    color: var(--text-muted);

    &:hover {
      background-color: var(--bg-hover);
      color: var(--text-primary);
    }
  }

  &__content {
    flex: 1;
    overflow-y: auto;
    padding: 18px 22px;
    display: flex;
    flex-direction: column;
    gap: 12px;
  }
}

.setting-row,
.skeleton-block {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  padding: 14px 16px;
  border-radius: var(--radius-md);
  background-color: var(--bg-field);
  border: 1px solid var(--border-subtle);

  strong {
    display: block;
    font-size: var(--font-size-base);
    margin-bottom: 3px;
  }

  p {
    font-size: var(--font-size-sm);
    color: var(--text-secondary);
    line-height: 1.5;
  }
}

.skeleton-block {
  flex-direction: column;
  align-items: flex-start;
}

.accent-chip {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 5px 10px;
  border-radius: var(--radius-pill);
  background-color: var(--bg-surface);
  border: 1px solid var(--border-default);
  font-size: var(--font-size-sm);
  flex-shrink: 0;

  &__dot {
    width: 11px;
    height: 11px;
    border-radius: 50%;
    background-color: var(--color-primary);
  }
}
</style>
