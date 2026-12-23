<template>
  <section class="reading-plan">
    <div class="reading-plan__list" @scroll="loadMore">
      <strong>分集目录 · {{ book.parts.length }}</strong>
      <button
        v-for="(item, i) in book.parts.slice(0, limit)"
        :key="item.start"
        type="button"
        :aria-pressed="index === i"
        @click="index = i"
      >
        <span>{{ item.title }}</span
        ><small>{{ item.episodeId ? '已建集' : item.end - item.start + ' 字' }}</small>
      </button>
    </div>
    <div v-if="part" class="reading-plan__text">
      <base-input v-model="part.title" :readonly="!!part.episodeId" aria-label="本集标题" />
      <textarea ref="source" readonly :value="book.body.slice(part.start, part.end)" aria-label="本集原稿" />
      <div v-if="!part.episodeId" class="reading-plan__actions">
        <base-button size="sm" @click="handleSplit"><base-icon icon="Scissors" :size="13" />从光标处分集</base-button>
        <base-button size="sm" :disabled="!next || !!next.episodeId" @click="mergePart(book, index)"
          >合并下一段</base-button
        >
      </div>
      <span v-else>这部分已留作单集原稿，边界已固定。</span>
    </div>
  </section>
</template>
<script setup lang="ts">
import { mergePart, splitPart } from '@/engine/production';
import { toast } from '@/composables';
import type { Manuscript } from '@/types';
const book = defineModel<Manuscript>({ required: true });
const limit = ref(50);
const loadMore = (event: Event) => {
  const el = event.currentTarget as HTMLElement;
  if (el.scrollTop + el.clientHeight >= el.scrollHeight - 10) limit.value += 50;
};
const index = defineModel<number>('index', { required: true });
const source = useTemplateRef<HTMLTextAreaElement>('source');
const part = computed(() => book.value.parts[index.value]);
const next = computed(() => book.value.parts[index.value + 1]);
const handleSplit = () => {
  const current = part.value;
  if (!source.value || !current) return;
  // 浏览器把换行统一为 LF。还原到导入字符串的位置，避免切错 Windows 原稿。
  const before = book.value.body.slice(current.start, current.end);
  const offset = source.value.selectionStart;
  let raw = 0;
  for (let i = 0; i < offset; i++) raw += before.startsWith('\r\n', raw) ? 2 : 1;
  if (!splitPart(book.value, index.value, current.start + raw)) toast.info('请先在原稿中点一下要分开的地方');
};
watch(index, () => {
  if (source.value) source.value.scrollTop = 0;
});
</script>
<style lang="scss" src="./index.scss" scoped></style>
