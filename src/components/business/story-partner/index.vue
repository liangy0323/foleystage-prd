<template>
  <section class="story-partner">
    <article class="app-card story-partner__panel">
      <header>
        <base-icon icon="BookOpenText" :size="17" /><strong>故事与大纲</strong>
        <base-segmented v-if="chat?.draft" v-model="version" :options="versions" aria-label="大纲版本" />
        <small v-else>当前版本</small>
      </header>
      <base-scrollbar ref="preview" class="story-partner__scroll">
        <div class="story-partner__content">
          <markdown-preview v-if="shown" :content="shown" />
          <p v-else>暂时没有故事资料。添加第一集原稿后，这里会自动显示故事档案。</p>
        </div>
      </base-scrollbar>
      <footer v-if="chat?.draft">
        <small>仅更新大纲，原稿和剧本保持不变</small>
        <base-button size="sm" variant="ghost" @click="finish(false)">放弃调整</base-button>
        <base-button size="sm" variant="primary" @click="finish(true)">采纳调整</base-button>
      </footer>
    </article>
    <aside class="app-card story-partner__panel">
      <header><base-icon icon="Sparkles" :size="17" /><strong>AI 编剧</strong><small>演示</small></header>
      <base-scrollbar ref="history" class="story-partner__scroll">
        <div class="story-partner__messages" aria-live="polite">
          <p v-if="!chat?.messages.length">
            {{
              work.worldBible
                ? '想调整《' + work.title + '》的哪一部分？可以聊聊人物动机、故事节奏，或伏笔什么时候揭晓。'
                : '有了原稿或作品资料后，就能一起推敲大纲。'
            }}
          </p>
          <template v-for="(turn, i) in chat?.messages" :key="i">
            <p class="story-partner__request">{{ turn.request }}</p>
            <p>{{ turn.reply }}</p>
          </template>
        </div>
      </base-scrollbar>
      <div class="story-partner__compose">
        <div v-if="work.worldBible" class="story-partner__ideas">
          <base-button size="xs" @click="discuss('把悬念提前', 'hook')">把悬念提前</base-button>
          <base-button size="xs" @click="discuss('少用旁白，多用对白', 'dialogue')">少用旁白，多用对白</base-button>
        </div>
        <div class="story-partner__box">
          <textarea
            v-model="message"
            :disabled="!work.worldBible"
            rows="2"
            aria-label="与 AI 编剧讨论大纲"
            placeholder="说说想怎么调整大纲…"
            @keydown.enter.exact.prevent="!$event.isComposing && discuss(message)"
          />
          <div>
            <chat-model />
            <base-button
              size="sm"
              variant="primary"
              :disabled="!message.trim() || !work.worldBible"
              @click="discuss(message)"
              ><base-icon icon="Send" :size="14" />发送</base-button
            >
          </div>
        </div>
      </div>
    </aside>
  </section>
</template>

<script setup lang="ts">
import ChatModel from '@/components/business/chat-model/index.vue';
import MarkdownPreview from '@/components/business/markdown-preview/index.vue';
import type BaseScrollbar from '@/components/base/base-scrollbar/index.vue';
import type { DramaProject } from '@/types';
import { reviseArchive } from '@/engine/story-archive';

const props = defineProps<{ work: DramaProject }>();
const chat = defineModel<DramaProject['outlineChat']>('chat');
const emit = defineEmits<{ accept: [content: string] }>();
const message = ref('');
const version = ref(chat.value?.draft ? 'draft' : 'current');
const versions = [
  { label: '当前版本', value: 'current' },
  { label: '调整预览', value: 'draft' },
];
const shown = computed(() =>
  version.value === 'draft' && chat.value?.draft ? chat.value.draft : props.work.worldBible
);
const history = useTemplateRef<InstanceType<typeof BaseScrollbar>>('history');
const preview = useTemplateRef<InstanceType<typeof BaseScrollbar>>('preview');
const scrollChat = () => nextTick(() => history.value?.setScrollTop(history.value.wrapRef?.scrollHeight ?? 0));
onMounted(scrollChat);

function discuss(input: string, style?: 'hook' | 'dialogue') {
  const request = input.trim();
  if (!request || !props.work.worldBible) return;
  const { draft, reply } = reviseArchive(chat.value?.draft || props.work.worldBible, request, style);
  chat.value = { messages: [...(chat.value?.messages ?? []), { request, reply }], draft };
  version.value = 'draft';
  if (!style) message.value = '';
  preview.value?.setScrollTop(0);
  void scrollChat();
}

function finish(accept: boolean) {
  if (!chat.value?.draft) return;
  if (accept) emit('accept', chat.value.draft);
  chat.value = { messages: chat.value.messages };
  version.value = 'current';
  preview.value?.setScrollTop(0);
}
</script>
<style lang="scss" src="./index.scss" scoped></style>
