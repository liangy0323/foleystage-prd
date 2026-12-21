<template>
  <base-dialog v-model="isStartupCheckOpen" title="启动环境与模型检测" :width="620" align-center @close="handleDismiss">
    <div class="startup-check">
      <div
        class="startup-check__banner"
        :class="isAllEnvironmentReady ? 'startup-check__banner--ready' : 'startup-check__banner--pending'"
      >
        <base-icon :icon="isAllEnvironmentReady ? 'CheckCircle2' : 'Sparkles'" :size="18" aria-hidden="true" />
        <div class="startup-check__banner-body">
          <strong class="u-tabular">
            {{
              isAllEnvironmentReady
                ? `全部 ${startupChecks.length} 项环境与模型配置已就绪`
                : `已就绪 ${readyCheckCount} / ${startupChecks.length} 项 · 还有 ${missingCheckCount} 项核心模型待配置`
            }}
          </strong>
          <p>
            {{
              isAllEnvironmentReady
                ? '本地工作目录、音频处理引擎、编剧大模型与 MiniMax 语音底座均已联通，可直接投入创作。'
                : '暂不配置大模型密钥也可纯手写原创小说与浏览示例；完成配置后即可解锁 AI 构思写书、剧本拆解与 MiniMax 音色设计/配音。'
            }}
          </p>
        </div>
      </div>

      <ul class="startup-check__list" aria-label="启动环境检测项目">
        <li
          v-for="item in startupChecks"
          :key="item.id"
          class="startup-check__item"
          :class="{ 'startup-check__item--missing': item.status === 'missing' }"
        >
          <span class="startup-check__icon" :class="`startup-check__icon--${item.status}`" aria-hidden="true">
            <base-icon :icon="getCheckIcon(item.id, item.status)" :size="16" />
          </span>

          <div class="startup-check__main">
            <div class="startup-check__head">
              <strong class="startup-check__title">{{ item.title }}</strong>
              <span class="startup-check__badge" :class="`startup-check__badge--${item.status}`">
                {{ item.statusLabel }}
              </span>
            </div>
            <p class="startup-check__detail">{{ item.detail }}</p>
            <p class="startup-check__hint">{{ item.hint }}</p>
          </div>

          <base-button
            v-if="item.status === 'missing' && item.actionLabel"
            size="xs"
            variant="secondary"
            @click="handleJumpToSettings(item.targetTab)"
          >
            {{ item.actionLabel }}
          </base-button>
        </li>
      </ul>
    </div>

    <template #footer>
      <div class="startup-check__footer">
        <base-button v-if="!isAllEnvironmentReady" size="sm" variant="ghost" @click="handleApplyDemoKeys">
          <base-icon icon="Sparkles" :size="14" aria-hidden="true" />
          <span>填入演示密钥（仅本次会话）</span>
        </base-button>
        <span v-else class="startup-check__foot-note">随时可在首页顶栏或「设置 → 关于幕声」重新运行检测</span>

        <div class="startup-check__actions">
          <base-button v-if="!isAllEnvironmentReady" size="sm" variant="secondary" @click="handleDismiss">
            暂缓跳过
          </base-button>
          <base-button
            v-if="!isAllEnvironmentReady"
            size="sm"
            variant="primary"
            @click="handleJumpToSettings('models')"
          >
            前往设置配置
          </base-button>
          <base-button v-else size="sm" variant="primary" @click="handleDismiss">进入工作台</base-button>
        </div>
      </div>
    </template>
  </base-dialog>
</template>

<script setup lang="ts">
import { toast } from '@/composables';
import { useSettingsStore } from '@/stores';
import type { LucideIconName, SettingsTabId, StartupCheckId, StartupCheckStatus } from '@/types';

const settingsStore = useSettingsStore();
const { isStartupCheckOpen, startupChecks, readyCheckCount, missingCheckCount, isAllEnvironmentReady } =
  storeToRefs(settingsStore);
const { dismissStartupCheck, jumpToSettingsFromCheck, applyDemoKeys } = settingsStore;

const getCheckIcon = (id: StartupCheckId, status: StartupCheckStatus): LucideIconName => {
  if (status === 'missing') return 'AlertTriangle';
  if (id === 'workspace') return 'FolderOpen';
  if (id === 'audio') return 'Headphones';
  if (id === 'llm') return 'Cpu';
  return 'CheckCircle2';
};

const handleDismiss = (): void => {
  dismissStartupCheck(true);
};

const handleJumpToSettings = (tab: SettingsTabId): void => {
  jumpToSettingsFromCheck(tab);
};

const handleApplyDemoKeys = (): void => {
  applyDemoKeys();
  toast.success('已填入原型演示密钥（仅当前会话内存有效，不写入磁盘）');
};
</script>

<style lang="scss" src="./index.scss" scoped></style>
