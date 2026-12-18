<template>
  <div class="ai-director">
    <!-- 顶部模型状态 -->
    <div class="ai-director__meta">
      <span class="ai-director__model-chip">
        <base-icon icon="Sparkles" :size="13" aria-hidden="true" />
        导演 Agent · BYOK
      </span>
      <button type="button" class="ai-director__settings-link" @click="emits('openModelSettings')">
        <base-icon icon="SlidersHorizontal" :size="13" aria-hidden="true" />
        配置模型
      </button>
    </div>

    <!-- 对话与草稿流 -->
    <base-scrollbar ref="chatScrollRef" class="ai-director__scroll" view-class="ai-director__feed">
      <template v-if="props.messages.length > 0">
        <div
          v-for="msg in props.messages"
          :key="msg.id"
          class="ai-director__item"
          :class="{ 'ai-director__item--user': msg.role === 'user' }"
        >
          <div v-if="msg.role === 'user'" class="ai-director__bubble-user">
            {{ msg.content }}
          </div>

          <template v-else>
            <p class="ai-director__text">{{ msg.content }}</p>

            <!-- 工具调用轨迹（无 <code> 混排） -->
            <div v-if="msg.traces && msg.traces.length > 0" class="ai-director__trace">
              <div v-for="step in msg.traces" :key="step.tool + step.summary" class="ai-director__trace-row">
                <base-icon icon="CheckCircle2" :size="13" class="ai-director__trace-icon" aria-hidden="true" />
                <span class="ai-director__trace-tag">{{ step.tool }}</span>
                <span class="ai-director__trace-summary">{{ step.summary }}</span>
              </div>
            </div>

            <!-- 结构化草稿 Diff 卡片 -->
            <div
              v-if="msg.diff"
              class="ai-director__diff"
              :class="{
                'ai-director__diff--adopted': msg.diff.status === 'adopted',
                'ai-director__diff--discarded': msg.diff.status === 'discarded',
              }"
            >
              <div class="ai-director__diff-head">
                <base-icon
                  :icon="msg.diff.status === 'adopted' ? 'CheckCircle2' : 'Sparkles'"
                  :size="14"
                  aria-hidden="true"
                />
                <span>
                  {{
                    msg.diff.status === 'adopted'
                      ? '草稿已采纳 · 画本与时间轴已同步'
                      : msg.diff.status === 'discarded'
                        ? '草稿已丢弃'
                        : msg.diff.title
                  }}
                </span>
              </div>

              <div class="ai-director__diff-body">
                <div v-for="(change, cIdx) in msg.diff.changes" :key="cIdx" class="ai-director__diff-line">
                  <span class="ai-director__diff-label">{{ change.label }}：</span>
                  <span v-if="change.before" class="ai-director__diff-old">{{ change.before }}</span>
                  <base-icon v-if="change.before" icon="ArrowRight" :size="12" aria-hidden="true" />
                  <span class="ai-director__diff-new">{{ change.after }}</span>
                </div>
              </div>

              <div v-if="msg.diff.status === 'pending'" class="ai-director__diff-actions">
                <base-button variant="primary" size="sm" @click="emits('adoptDiff', msg.id)">采纳变更</base-button>
                <base-button variant="secondary" size="sm" @click="emits('discardDiff', msg.id)">丢弃</base-button>
              </div>
            </div>
          </template>
        </div>
      </template>

      <div v-else class="ai-director__empty">
        <base-empty
          size="sm"
          title="AI 导演待命中"
          description="拆解画本后，可直接用自然语言导戏，例如调整某句情绪、增补音效或收紧全集气口。"
        />
      </div>
    </base-scrollbar>

    <!-- 版本快照条 -->
    <div v-if="props.versions.length > 0" class="ai-director__versions">
      <span class="ai-director__ver-label">
        <base-icon icon="History" :size="13" aria-hidden="true" />
        版本快照
      </span>
      <div class="ai-director__ver-list">
        <button
          v-for="ver in props.versions"
          :key="ver.id"
          type="button"
          class="ai-director__ver-chip u-tabular"
          :class="{ 'ai-director__ver-chip--active': props.activeVersionId === ver.id }"
          :title="`${ver.label} · ${ver.note}（${ver.createdAt}）`"
          @click="emits('switchVersion', ver.id)"
        >
          {{ ver.label }}
        </button>
      </div>
    </div>

    <!-- 快捷导戏与输入区 -->
    <div class="ai-director__composer-wrap">
      <div class="ai-director__composer">
        <textarea
          v-model="draftPrompt"
          class="ai-director__input"
          :disabled="!props.isParsed"
          rows="2"
          :placeholder="
            props.isParsed ? '输入导戏指令，如「把第 15 句语气再爽利一点，加一声脚步」…' : '请先在左侧完成本集画本拆解…'
          "
          @keydown.enter.exact.prevent="handleSubmit"
        />
        <div class="ai-director__composer-foot">
          <base-button v-if="props.isParsed" variant="ghost" size="xs" :popovertarget="promptsId">
            <base-icon icon="Sparkles" :size="13" />快捷指令<base-icon icon="ChevronDown" :size="12" />
          </base-button>
          <div :id="promptsId" ref="prompts" class="ai-director__quick-prompts" popover="auto">
            <button
              v-for="prompt in DIRECTOR_QUICK_PROMPTS"
              :key="prompt"
              type="button"
              class="ai-director__quick-chip"
              @click="handleSendQuickPrompt(prompt)"
            >
              {{ prompt }}
            </button>
          </div>
          <span class="ai-director__composer-hint">先生成草稿</span>
          <base-button
            variant="primary"
            size="sm"
            :disabled="!props.isParsed || !draftPrompt.trim()"
            @click="handleSubmit"
          >
            <base-icon icon="Send" :size="13" aria-hidden="true" />
            发送
          </base-button>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { DIRECTOR_QUICK_PROMPTS } from '../../mock-episode-script';
import type BaseScrollbar from '@/components/base/base-scrollbar/index.vue';
import type { DirectorChatMessage, EpisodeVersionSnapshot } from '@/types';

/**
 * 父组件传入的展示与交互参数
 */
interface Props {
  /**
   * 正文是否已拆解为画本
   */
  isParsed: boolean;
  /**
   * 当前单集的导演对话记录
   */
  messages: readonly DirectorChatMessage[];
  /**
   * 可恢复的画本版本列表
   */
  versions: readonly EpisodeVersionSnapshot[];
  /**
   * 当前选中的快照标识
   */
  activeVersionId: string;
}

const props = defineProps<Props>();

/**
 * 对外通知的事件及参数顺序
 */
interface Emits {
  /**
   * 提交导演指令
   */
  sendPrompt: [prompt: string];
  /**
   * 采纳指定草稿
   */
  adoptDiff: [messageId: string];
  /**
   * 丢弃指定草稿
   */
  discardDiff: [messageId: string];
  /**
   * 恢复快照
   */
  switchVersion: [versionId: string];
  /**
   * 打开模型设置
   */
  openModelSettings: [];
}

const emits = defineEmits<Emits>();

const promptsId = useId();
const prompts = useTemplateRef<HTMLElement>('prompts');
const draftPrompt = ref('');
const chatScrollRef = useTemplateRef<InstanceType<typeof BaseScrollbar>>('chatScrollRef');

const scrollToBottom = (): void => {
  void nextTick(() => {
    const wrap = chatScrollRef.value?.wrapRef;
    if (wrap) {
      wrap.scrollTop = wrap.scrollHeight;
    }
  });
};

const handleSubmit = (): void => {
  const text = draftPrompt.value.trim();
  if (!text || !props.isParsed) return;
  draftPrompt.value = '';
  emits('sendPrompt', text);
};

const handleSendQuickPrompt = (prompt: string): void => {
  if (!props.isParsed) return;
  prompts.value?.hidePopover();
  emits('sendPrompt', prompt);
};

watch(
  () => props.messages.length,
  () => {
    scrollToBottom();
  }
);
</script>

<style lang="scss" src="./index.scss" scoped></style>
