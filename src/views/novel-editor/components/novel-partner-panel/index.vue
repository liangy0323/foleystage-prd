<template>
  <aside class="novel-partner" :aria-label="props.scope === 'script' ? 'AI 剧本导演搭档' : 'AI 编剧搭档'">
    <header class="novel-partner__head">
      <div class="novel-partner__title">
        <base-icon :icon="props.scope === 'script' ? 'AudioLines' : 'Sparkles'" :size="15" aria-hidden="true" />
        <span>{{ props.scope === 'script' ? 'AI 剧本导演' : 'AI 编剧搭档' }}</span>
      </div>

      <div class="novel-partner__tools">
        <base-button
          v-if="props.messages.length > 0"
          size="xs"
          variant="icon"
          title="清空当前作用域对话"
          aria-label="清空当前作用域对话"
          @click="emits('clear')"
        >
          <base-icon icon="Trash2" :size="13" aria-hidden="true" />
        </base-button>
        <base-button size="xs" variant="icon" title="收起 AI 搭档" aria-label="收起 AI 搭档" @click="emits('close')">
          <base-icon icon="PanelRightClose" :size="14" aria-hidden="true" />
        </base-button>
      </div>
    </header>

    <!-- 硬隔离作用域条：明确区分「原文正文」与「有声剧剧本（仅限原文范围，不改原文）」 -->
    <div
      class="novel-partner__scope"
      :class="props.scope === 'script' ? 'novel-partner__scope--script' : 'novel-partner__scope--prose'"
    >
      <base-icon :icon="props.scope === 'script' ? 'ShieldCheck' : 'Feather'" :size="13" aria-hidden="true" />
      <span>
        {{
          props.scope === 'script'
            ? '作用域：有声剧剧本 · 严格限定原文范围，绝不反向改原文'
            : '作用域：原文正文 · 直接写入并自动留存历史版本'
        }}
      </span>
    </div>

    <div ref="scrollBox" class="novel-partner__body">
      <div v-if="props.messages.length === 0 && !props.typing" class="partner-welcome">
        <p class="partner-welcome__title">
          {{ props.scope === 'script' ? '在原文范围内精细导戏与调剧本' : '随时跟我聊这一集怎么写、怎么改' }}
        </p>
        <p class="partner-welcome__desc">
          {{
            props.scope === 'script'
              ? '你可以让我调整说话人归属、9 种合法情绪、句中语气词与停顿、BGM 氛围与音效落点；任何改动都不会篡改原文。'
              : '不用走繁琐采纳流程，AI 调整会直接落稿并在改动前自动存进「历史版本」，不满意可一键回退。'
          }}
        </p>

        <div class="partner-welcome__chips">
          <template v-if="props.scope === 'prose'">
            <button
              v-for="chip in proseChips"
              :key="chip.label"
              type="button"
              class="partner-welcome__chip"
              @click="emits('send', chip.prompt)"
            >
              <base-icon :icon="chip.icon" :size="13" aria-hidden="true" />
              <span>{{ chip.label }}</span>
            </button>
          </template>
          <template v-else>
            <button
              v-for="chip in scriptChips"
              :key="chip.label"
              type="button"
              class="partner-welcome__chip"
              @click="emits('send', chip.prompt)"
            >
              <base-icon :icon="chip.icon" :size="13" aria-hidden="true" />
              <span>{{ chip.label }}</span>
            </button>
          </template>
        </div>
      </div>

      <article
        v-for="msg in props.messages"
        :key="msg.id"
        class="partner-bubble"
        :class="msg.role === 'user' ? 'partner-bubble--user' : 'partner-bubble--ai'"
      >
        <p class="partner-bubble__text">{{ msg.content }}</p>
        <span v-if="msg.effectBadge" class="partner-bubble__effect">
          <base-icon icon="CheckCircle2" :size="12" aria-hidden="true" />
          <span>{{ msg.effectBadge }}</span>
        </span>
      </article>

      <div v-if="props.typing" class="partner-thinking" role="status">
        <base-spark-loading :size="16" :label="props.thinkingLabel" />
        <span>{{ props.thinkingLabel }}</span>
      </div>
    </div>

    <footer class="novel-partner__foot">
      <textarea
        v-model="inputModel"
        rows="2"
        class="novel-partner__input"
        :placeholder="
          props.scope === 'script'
            ? '聊剧本：调说话人、加句中停顿/语气词、增删 BGM 与音效（绝不改原文）…'
            : '聊原文：帮写、扩写环境声、压紧对白或重写本集…'
        "
        :disabled="props.typing"
        @keydown="handleKeydown"
      />
      <div class="novel-partner__bar">
        <span class="novel-partner__hint">
          {{ props.scope === 'script' ? '遵循 MiniMax Speech 2.8 剧本规范' : '写入前自动存历史版本' }}
        </span>
        <base-button size="xs" variant="primary" :disabled="!inputModel.trim() || props.typing" @click="emits('send')">
          <base-icon icon="Send" :size="12" aria-hidden="true" />
          <span>发送</span>
        </base-button>
      </div>
    </footer>
  </aside>
</template>

<script setup lang="ts">
import type { LucideIconName, NovelEditorChatMessage, NovelEditorTab } from '@/types';

/**
 * 右侧双作用域 AI 搭档面板入参
 */
interface Props {
  /**
   * 当前激活的作用域：prose 原文正文，script 有声剧剧本
   */
  scope: NovelEditorTab;
  /**
   * 当前作用域对应的独立消息流
   */
  messages: readonly NovelEditorChatMessage[];
  /**
   * 是否正在生成回复
   */
  typing: boolean;
  /**
   * 思考状态提示
   */
  thinkingLabel: string;
}

/**
 * 面板向上事件
 */
interface Emits {
  /**
   * 发送消息（可选快捷文本）
   */
  send: [overrideText?: string];
  /**
   * 清空当前作用域对话
   */
  clear: [];
  /**
   * 收起右侧面板
   */
  close: [];
}

const props = defineProps<Props>();
const emits = defineEmits<Emits>();
const inputModel = defineModel<string>('input', { required: true });

const scrollBox = useTemplateRef<HTMLElement>('scrollBox');

const proseChips: ReadonlyArray<{ label: string; prompt: string; icon: LucideIconName }> = [
  { label: '接着往下续写两句', prompt: '顺着当前最后一句，往下续写两句推高紧张感', icon: 'Feather' },
  { label: '补充可听的环境与动作细节', prompt: '补充一段更有画面感和声音细节的环境描写', icon: 'Volume2' },
  { label: '把对白改得更锋利自然', prompt: '压紧对白节奏，去掉书面解释句', icon: 'Sparkles' },
];

const scriptChips: ReadonlyArray<{ label: string; prompt: string; icon: LucideIconName }> = [
  { label: '压紧对白气口与停顿', prompt: '压紧本集对白节奏，在关键转折处加入句中停顿 <#0.25#>', icon: 'Scissors' },
  { label: '增强夜雨 BGM 与音效落点', prompt: '增强开场雨夜 BGM 氛围与环境音效落点', icon: 'Music' },
  {
    label: '微调主角冷冽情绪与语气词',
    prompt: '把主角台词情绪压冷一点，句中加自然叹气或轻笑语气词',
    icon: 'AudioLines',
  },
];

watch(
  () => [props.messages.length, props.typing, props.scope],
  async () => {
    await nextTick();
    if (scrollBox.value) {
      scrollBox.value.scrollTop = scrollBox.value.scrollHeight;
    }
  }
);

const handleKeydown = (event: KeyboardEvent): void => {
  if (event.isComposing) return;
  if (event.key === 'Enter' && !event.shiftKey) {
    event.preventDefault();
    emits('send');
  }
};
</script>

<style lang="scss" src="./index.scss" scoped></style>
