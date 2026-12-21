<template>
  <base-page :editor="step === 2">
    <template #header>
      <base-page-header
        :title="step === 1 ? $route.meta.title : draftTitle || '新建原创小说'"
        :meta="
          step === 2
            ? `阶段 2 / 3 · 左聊右 book.md 共创（已就绪 ${readyDimensionCount}/10 维度）`
            : step === 3
              ? '阶段 3 / 3 · 角色专属声音设计（完全可选，支持一键跳过）'
              : undefined
        "
        back-label="返回原创小说"
        @back="handleCancel"
      >
        <template v-if="step > 1" #actions>
          <ol class="novel-stepper" aria-label="新建原创小说三阶段">
            <li class="novel-stepper__item novel-stepper__item--done">
              <span class="novel-stepper__num">1</span>
              <span>灵感起笔</span>
            </li>
            <li
              class="novel-stepper__item"
              :class="{ 'novel-stepper__item--active': step === 2, 'novel-stepper__item--done': step === 3 }"
            >
              <span class="novel-stepper__num">2</span>
              <span>共创 book.md</span>
            </li>
            <li class="novel-stepper__item" :class="{ 'novel-stepper__item--active': step === 3 }">
              <span class="novel-stepper__num">3</span>
              <span>角色声音（可选）</span>
            </li>
          </ol>
        </template>
      </base-page-header>
    </template>

    <!-- 阶段 1：起始大输入框 Landing -->
    <div v-if="step === 1" class="novel-landing">
      <section class="novel-prompt" aria-label="起始灵感输入">
        <header class="novel-prompt__head">
          <h1 class="novel-prompt__title">
            {{ startMode === 'idea' ? '你想写一个什么原创故事？' : '粘贴自备合规文稿，直接建书' }}
          </h1>
          <p class="novel-prompt__desc">
            {{
              startMode === 'idea'
                ? '输入一句脑洞灵感，或贴入你的详细规划；下一步由通用 Agent 陪你逐轮把 10 维度 book.md 大纲聊透。'
                : '支持导入创作者自备原创或公版文稿，创建后直接进入小说详情页与单集编写台。'
            }}
          </p>
        </header>

        <template v-if="startMode === 'idea'">
          <div class="novel-composer" :class="{ 'novel-composer--invalid': hasIdeaError }">
            <textarea
              id="novel-idea-input"
              v-model="idea"
              rows="5"
              class="novel-composer__input"
              placeholder="比如：渡口收钱，活人两文，死人免钱。姐姐把活着的弟弟藏进薄棺，想在雨夜混过官差盘查……（也可以直接贴入你的完整设定与分章思路）"
              @input="hasIdeaError = false"
              @keydown="handleLandingKeydown"
            />

            <footer class="novel-composer__foot">
              <div class="novel-composer__prefs">
                <base-select v-model="genre" size="sm" :options="genreOptions" aria-label="题材方向" />
                <base-segmented v-model="pov" size="sm" :options="povOptions" aria-label="叙事视角" />
              </div>

              <base-button variant="primary" @click="handleStartIdeation">
                <base-icon icon="Sparkles" :size="15" aria-hidden="true" />
                <span>开始共创 book.md</span>
                <base-icon icon="ArrowRight" :size="15" aria-hidden="true" />
              </base-button>
            </footer>
          </div>

          <p v-if="hasIdeaError" class="novel-prompt__error" role="alert">请先写下一句故事灵感，或点击下方示例体验</p>

          <div class="novel-samples">
            <span class="novel-samples__label">还没想好？点一个脑洞试试</span>
            <div class="novel-samples__chips">
              <button
                v-for="item in samples"
                :key="item.label"
                type="button"
                class="novel-samples__chip"
                @click="handleApplySample(item)"
              >
                <base-icon icon="Feather" :size="13" aria-hidden="true" />
                <span>{{ item.label }}</span>
              </button>
            </div>
          </div>

          <div class="novel-prompt__alts">
            <button type="button" class="novel-prompt__alt-btn" @click="startMode = 'paste'">
              <base-icon icon="FileText" :size="13" aria-hidden="true" />
              <span>粘贴自备文稿</span>
            </button>
            <span class="novel-prompt__sep" aria-hidden="true">·</span>
            <button type="button" class="novel-prompt__alt-btn" @click="handleStartBlank">
              <base-icon icon="Pencil" :size="13" aria-hidden="true" />
              <span>直接空白建书</span>
            </button>
          </div>
        </template>

        <template v-else>
          <div class="novel-paste">
            <base-input
              v-model="pasteTitle"
              clearable
              placeholder="输入原创小说书名"
              aria-label="书名"
              @input="hasPasteError = false"
            />
            <textarea
              v-model="pasteContent"
              rows="8"
              class="novel-paste__input"
              placeholder="粘贴已有第 1 章正文，或先留空进入小说详情页继续规划……"
              @input="hasPasteError = false"
            />
            <p v-if="hasPasteError" class="novel-prompt__error" role="alert">请至少填写书名或粘贴一段内容</p>
            <footer class="novel-paste__foot">
              <base-button variant="secondary" @click="startMode = 'idea'">返回灵感输入</base-button>
              <base-button variant="primary" @click="handleImportPasted">
                <span>导入并进入小说详情</span>
                <base-icon icon="ArrowRight" :size="14" aria-hidden="true" />
              </base-button>
            </footer>
          </div>
        </template>
      </section>
    </div>

    <!-- 阶段 2：左聊右 book.md 实时预览 -->
    <div v-else-if="step === 2" class="novel-ideate">
      <section class="ideate-chat" aria-label="AI 编剧共创对话">
        <div class="ideate-chat__bar">
          <span class="ideate-chat__round u-tabular">
            {{
              ideationRound === 1
                ? '第 1 轮引导：立意 · 主线 · 视角'
                : ideationRound === 2
                  ? '第 2 轮引导：暗线 · 结局 · 角色性格与口癖'
                  : ideationRound === 3
                    ? '第 3 轮引导：章节大纲 · 伏笔 · 文风与听觉锚点'
                    : '10 维度已齐备 · 可随时继续微调'
            }}
          </span>
          <span class="ideate-chat__web-badge">
            <base-icon icon="Globe" :size="12" aria-hidden="true" />
            <span>原生联网检索已开启</span>
          </span>
        </div>

        <div ref="chatScrollRef" class="ideate-chat__stream">
          <article
            v-for="msg in messages"
            :key="msg.id"
            class="ideate-msg"
            :class="msg.role === 'user' ? 'ideate-msg--user' : 'ideate-msg--ai'"
          >
            <div v-if="msg.toolBadges && msg.toolBadges.length > 0" class="ideate-msg__tools">
              <span v-for="badge in msg.toolBadges" :key="badge" class="ideate-msg__tool">
                <base-icon icon="Sparkles" :size="12" aria-hidden="true" />
                <span>{{ badge }}</span>
              </span>
            </div>

            <markdown-preview v-if="msg.role === 'assistant'" :content="msg.content" compact />
            <p v-else class="ideate-msg__text">{{ msg.content }}</p>

            <div v-if="msg.quickReplies && msg.quickReplies.length > 0" class="ideate-msg__replies">
              <button
                v-for="qr in msg.quickReplies"
                :key="qr.id"
                type="button"
                class="ideate-msg__reply"
                :disabled="isAgentThinking"
                @click="handleSendChat(qr.replyText)"
              >
                <base-icon icon="ArrowRight" :size="12" aria-hidden="true" />
                <span>{{ qr.label }}</span>
              </button>
            </div>
          </article>

          <div v-if="isAgentThinking" class="ideate-chat__thinking" role="status">
            <base-spark-loading :size="18" :label="thinkingLabel" />
            <span>{{ thinkingLabel }}</span>
          </div>
        </div>

        <footer class="ideate-chat__foot">
          <div class="ideate-chat__composer">
            <textarea
              v-model="chatInput"
              rows="2"
              class="ideate-chat__input"
              placeholder="说「没问题」进入下一组，或直接告诉我怎么改（例：请帮我参考某作者某书的文风）…"
              :disabled="isAgentThinking"
              @keydown="handleChatKeydown"
            />
            <div class="ideate-chat__actions">
              <span class="ideate-chat__hint">AI 会等你明确确认后才推进下一组维度</span>
              <base-button
                size="sm"
                variant="primary"
                :disabled="!chatInput.trim() || isAgentThinking"
                @click="handleSendChat()"
              >
                <base-icon icon="Send" :size="13" aria-hidden="true" />
                <span>发送</span>
              </base-button>
            </div>
          </div>
        </footer>
      </section>

      <aside class="ideate-book" aria-label="右侧 book.md">
        <header class="ideate-book__head">
          <div class="ideate-book__title-wrap">
            <base-icon icon="BookOpenText" :size="15" aria-hidden="true" />
            <strong>book.md</strong>
            <span class="ideate-book__score u-tabular">{{ readyDimensionCount }} / 10 就绪</span>
          </div>
          <base-segmented v-model="previewTab" size="sm" :options="previewTabOptions" aria-label="book.md 视图切换" />
        </header>

        <div v-if="previewTab === 'preview'" class="ideate-book__scroll">
          <markdown-preview :content="bookMarkdown" />
        </div>
        <div v-else class="ideate-book__source">
          <textarea
            v-model="bookMarkdown"
            class="ideate-book__editor"
            spellcheck="false"
            aria-label="book.md 原文编辑"
          />
        </div>

        <footer class="ideate-book__foot">
          <base-button size="sm" variant="ghost" @click="step = 1">返回灵感输入</base-button>
          <base-button size="sm" variant="primary" @click="handleProceedFromOutline">
            <span>下一步：角色声音设计</span>
            <base-icon icon="ArrowRight" :size="14" aria-hidden="true" />
          </base-button>
        </footer>
      </aside>
    </div>

    <!-- 阶段 3：针对性角色声音设计（完全可选，可一键跳过） -->
    <div v-else class="novel-voices">
      <section class="novel-voices__card">
        <header class="novel-voices__head">
          <div>
            <h2>针对性角色声音设计（完全可选）</h2>
            <p>
              可以为《{{
                draftTitle
              }}》的主角、女一、旁白提前设计专属音色，也可以直接跳过，后续随时在「音色设计」或新建有声剧时再配。
            </p>
          </div>
          <span class="novel-voices__count u-tabular">
            已绑 {{ boundVoiceCount }} / {{ designTargetCharacters.length }} 位角色
          </span>
        </header>

        <div class="novel-voices__notice">
          <div class="novel-voices__notice-col">
            <strong>
              <base-icon icon="Sparkles" :size="14" aria-hidden="true" />
              <span>提前绑定的真实好处</span>
            </strong>
            <p>
              在这里设计的音色既会沉淀到全局「音色设计 →
              我的音色」供跨作品复用，也会自动与本小说角色建立绑定——后续转有声剧时直接带出，全书声线高度贴合人物。
            </p>
          </div>
          <div class="novel-voices__notice-col">
            <strong>
              <base-icon icon="Info" :size="14" aria-hidden="true" />
              <span>真实计费与 7 天留存说明</span>
            </strong>
            <p>
              调用 MiniMax 文生音色设计将按平台规则计费，首次正式合成后激活为长期保留（未正式合成默认留存 7
              天，本地永久保存 Prompt 可重建）；具体费用以 MiniMax 开放平台实时账单为准。
            </p>
          </div>
        </div>

        <ul class="novel-voices__list">
          <li v-for="ch in designTargetCharacters" :key="ch.id" class="novel-voice-row">
            <div class="novel-voice-row__info">
              <div class="novel-voice-row__top">
                <span class="novel-voice-row__dot" :style="{ backgroundColor: ch.color }" aria-hidden="true" />
                <strong class="novel-voice-row__name">{{ ch.name }}</strong>
                <span class="novel-voice-row__badge" :class="{ 'novel-voice-row__badge--bound': Boolean(ch.voiceId) }">
                  {{ ch.voiceLabel || '未绑定（可在后续选免费系统音色）' }}
                </span>
              </div>
              <p class="novel-voice-row__desc">
                {{ ch.persona }}{{ ch.voiceHabits ? ` · 口癖与声线：${ch.voiceHabits}` : '' }}
              </p>
            </div>

            <div class="novel-voice-row__actions">
              <base-button
                v-if="ch.voiceId"
                size="sm"
                variant="secondary"
                :aria-label="isCharVoicePlaying(ch) ? '暂停试听' : '试听绑定音色'"
                @click="handlePreviewCharVoice(ch)"
              >
                <base-icon :icon="isCharVoicePlaying(ch) ? 'Pause' : 'Play'" :size="13" aria-hidden="true" />
                <span>{{ isCharVoicePlaying(ch) ? '暂停' : '试听' }}</span>
              </base-button>
              <base-button size="sm" variant="secondary" @click="handleOpenPickerForChar(ch)">
                <span>从声库选用</span>
              </base-button>
              <base-button size="sm" variant="primary" @click="handleOpenDesignForChar(ch)">
                <base-icon icon="AudioLines" :size="13" aria-hidden="true" />
                <span>{{ ch.voiceId ? '重新设计' : '设计专属声音' }}</span>
              </base-button>
              <base-button
                v-if="ch.voiceId"
                size="sm"
                variant="icon"
                title="解除绑定"
                aria-label="解除绑定"
                @click="handleClearCharVoice(ch)"
              >
                <base-icon icon="X" :size="14" aria-hidden="true" />
              </base-button>
            </div>
          </li>
        </ul>

        <footer class="novel-voices__foot">
          <base-button variant="ghost" :disabled="isSubmitting" @click="step = 2">
            <base-icon icon="ArrowLeft" :size="14" aria-hidden="true" />
            <span>返回修改 book.md</span>
          </base-button>

          <div class="novel-voices__foot-right">
            <base-button variant="secondary" :disabled="isSubmitting" @click="finalizeNovelAndEnterDetail(true)">
              跳过这一步，直接建书
            </base-button>
            <base-button variant="primary" :loading="isSubmitting" @click="finalizeNovelAndEnterDetail(false)">
              <base-icon v-if="!isSubmitting" icon="Check" :size="14" aria-hidden="true" />
              <span>完成建书，进入小说详情</span>
            </base-button>
          </div>
        </footer>
      </section>
    </div>

    <!-- 阶段 2 → 阶段 3 两层软校验提示弹框（绝不卡死用户） -->
    <base-dialog v-model="isCheckDialogOpen" title="大纲还可以再扎实一点" :width="560" align-center>
      <div class="novel-check">
        <p class="novel-check__lead">
          以下 {{ checkItems.length }} 个维度目前缺失或偏单薄。你可以回左侧让 Agent
          陪你顺手补齐，也可以先直接进入下一步（会在 book.md 中标为「待补」）。
        </p>

        <ul class="novel-check__list">
          <li v-for="item in checkItems" :key="item.key" class="novel-check__item">
            <div class="novel-check__top">
              <strong>{{ item.label }}</strong>
              <span class="novel-check__status" :class="`novel-check__status--${item.status}`">
                {{ item.status === 'missing' ? '缺失' : '偏单薄' }}
              </span>
            </div>
            <p>{{ item.impact }}</p>
          </li>
        </ul>
      </div>

      <template #footer>
        <div class="novel-check__footer">
          <base-button variant="secondary" @click="handleSkipChecksAndContinue">暂不补充，直接下一步</base-button>
          <base-button variant="primary" @click="handleReturnChatToFillGaps">
            <base-icon icon="Sparkles" :size="14" aria-hidden="true" />
            <span>回聊补齐缺项</span>
          </base-button>
        </div>
      </template>
    </base-dialog>

    <voice-design-dialog
      v-model="isVoiceDesignOpen"
      :initial-label="activeVoiceChar ? `${activeVoiceChar.name} · 定制声线` : ''"
      :initial-prompt="activeVoiceChar ? buildSuggestedVoicePrompt(activeVoiceChar, genre) : ''"
      :initial-gender="activeVoiceChar ? inferCharacterGender(activeVoiceChar) : 'female'"
      :initial-age-group="activeVoiceChar ? inferCharacterAge(activeVoiceChar) : 'young'"
      :novel-id="ideatingNovelId"
      :novel-title="draftTitle"
      :character-id="activeVoiceChar?.id"
      :character-name="activeVoiceChar?.name"
      @created="handleDesignedVoiceCreated"
    />

    <voice-picker-dialog
      v-model="isVoicePickerOpen"
      :selected-voice-id="activeVoiceChar?.voiceId"
      :character-name="activeVoiceChar?.name"
      @select="handlePickerVoiceSelected"
    />
  </base-page>
</template>

<script setup lang="ts">
import MarkdownPreview from '@/components/business/markdown-preview/index.vue';
import VoiceDesignDialog from '@/components/business/voice-design-dialog/index.vue';
import VoicePickerDialog from '@/components/business/voice-picker-dialog/index.vue';
import { useNovelCreate } from './composables/use-novel-create';

const chatScrollRef = useTemplateRef<HTMLElement>('chatScrollRef');

const {
  samples,
  genreOptions,
  povOptions,
  previewTabOptions,
  step,
  startMode,
  previewTab,
  idea,
  genre,
  pov,
  hasIdeaError,
  pasteTitle,
  pasteContent,
  hasPasteError,
  ideatingNovelId,
  draftTitle,
  ideationRound,
  messages,
  chatInput,
  isAgentThinking,
  thinkingLabel,
  readyDimensionCount,
  bookMarkdown,
  isCheckDialogOpen,
  checkItems,
  designTargetCharacters,
  boundVoiceCount,
  isVoiceDesignOpen,
  isVoicePickerOpen,
  activeVoiceChar,
  isSubmitting,
  inferCharacterGender,
  inferCharacterAge,
  buildSuggestedVoicePrompt,
  handleApplySample,
  handleStartIdeation,
  handleSendChat,
  handleProceedFromOutline,
  handleReturnChatToFillGaps,
  handleSkipChecksAndContinue,
  handleOpenDesignForChar,
  handleOpenPickerForChar,
  handleDesignedVoiceCreated,
  handlePickerVoiceSelected,
  handleClearCharVoice,
  handlePreviewCharVoice,
  isCharVoicePlaying,
  finalizeNovelAndEnterDetail,
  handleImportPasted,
  handleStartBlank,
  handleCancel,
} = useNovelCreate();

watch(
  () => [messages.value.length, isAgentThinking.value],
  async () => {
    await nextTick();
    if (chatScrollRef.value) {
      chatScrollRef.value.scrollTop = chatScrollRef.value.scrollHeight;
    }
  }
);

const handleLandingKeydown = (event: KeyboardEvent): void => {
  if (event.isComposing) return;
  if (event.key === 'Enter' && !event.shiftKey) {
    event.preventDefault();
    handleStartIdeation();
  }
};

const handleChatKeydown = (event: KeyboardEvent): void => {
  if (event.isComposing) return;
  if (event.key === 'Enter' && !event.shiftKey) {
    event.preventDefault();
    handleSendChat();
  }
};
</script>

<style lang="scss" src="./index.scss" scoped></style>
