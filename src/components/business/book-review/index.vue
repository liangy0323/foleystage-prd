<template>
  <role-review
    v-if="showRoles"
    :title="title"
    :excerpts="excerpts"
    :existing="existing"
    :scope="excerpts.length === 1 ? '选中的首集原稿' : '所选前 ' + excerpts.length + ' 集原稿'"
    :action="'确认创建 ' + count + ' 集'"
    @back="showRoles = false"
    @confirm="emit('confirm', $event)"
  />
  <base-page v-show="!showRoles">
    <template #header>
      <base-page-header title="确认分集" :meta="title" back-label="返回上一步" @back="emit('back')" />
    </template>
    <main class="book-review">
      <header class="book-review__intro">
        <div>
          <h2>{{ book.fileName || title }}</h2>
          <p>
            识别到 <b>{{ book.parts.length }}</b> 集 · 共 {{ book.body.length.toLocaleString() }} 字
          </p>
        </div>
        <span>默认一章一集，取消勾选可跳过非正文内容</span>
      </header>
      <section class="app-card book-review__panel">
        <div class="book-review__directory">
          <div class="book-review__toolbar">
            <label
              ><input
                type="checkbox"
                :checked="count === book.parts.length"
                :indeterminate="count > 0 && count < book.parts.length"
                @change="toggleAll"
              />全选</label
            >
            <small>已选 {{ count }} 集</small>
          </div>
          <base-scrollbar class="book-review__scroll" @reach-bottom="limit += 50">
            <div
              v-for="(item, i) in book.parts.slice(0, limit)"
              :key="item.start"
              class="book-review__row"
              :class="{ 'is-current': i === index, 'is-muted': item.excluded }"
            >
              <input
                type="checkbox"
                :aria-label="'选择第 ' + (i + 1) + ' 项 ' + item.title"
                :checked="!item.excluded"
                @change="item.excluded = !item.excluded"
              />
              <button type="button" :aria-pressed="i === index" @click="index = i">
                <small class="u-tabular">{{ String(i + 1).padStart(2, '0') }}</small>
                <span>{{ item.title || '未命名' }}</span>
                <small class="u-tabular">{{ (item.end - item.start).toLocaleString() }} 字</small>
              </button>
            </div>
          </base-scrollbar>
        </div>
        <div v-if="part" class="book-review__preview">
          <label>本集标题<base-input v-model="part.title" placeholder="请输入本集标题" /></label>
          <div class="book-review__actions">
            <strong>原稿预览</strong>
            <base-button variant="ghost" size="xs" @click="split"
              ><base-icon icon="Scissors" :size="13" />从光标处拆分</base-button
            >
            <base-button
              variant="ghost"
              size="xs"
              :disabled="!next || !!next.excluded !== !!part.excluded"
              @click="mergePart(book, index)"
              >合并下一集</base-button
            >
          </div>
          <textarea
            ref="source"
            :key="part.start"
            readonly
            :value="book.body.slice(part.start, part.end)"
            aria-label="本集原稿"
          />
        </div>
      </section>
    </main>
    <template #footer>
      <footer class="book-review__footer">
        <base-button variant="ghost" @click="emit('back')"
          ><base-icon icon="ArrowLeft" :size="14" />{{ resume ? '返回作品' : '上一步' }}</base-button
        >
        <span>已选 {{ count }} 集，下一步可核对角色或跳过</span>
        <base-button v-if="!resume" variant="ghost" @click="emit('skip')">暂时跳过</base-button>
        <base-button v-if="!resume" :disabled="count === 0" @click="emit('first')">仅制作首个选段</base-button>
        <base-button variant="primary" :disabled="count === 0" @click="showRoles = true"
          >下一步 · 角色与音色</base-button
        >
      </footer>
    </template>
  </base-page>
</template>
<script setup lang="ts">
import { splitPart, mergePart } from '@/engine/production';
import { toast } from '@/composables';
import RoleReview from '@/components/business/role-review/index.vue';
import { openingExcerpts } from '@/engine/role-suggestions';
import type { Manuscript, DramaCharacter } from '@/types';
defineProps<{ title: string; resume?: boolean; existing?: DramaCharacter[] }>();
const book = defineModel<Manuscript>({ required: true });
const emit = defineEmits<{ back: []; skip: []; first: []; confirm: [roles: DramaCharacter[]] }>();
const showRoles = ref(false);
const excerpts = computed(() => openingExcerpts(book.value));
const index = ref(0);
const limit = ref(50);
const part = computed(() => book.value.parts[index.value]);
const next = computed(() => book.value.parts[index.value + 1]);
const count = computed(() => book.value.parts.filter((p) => !p.excluded).length);
const source = useTemplateRef<HTMLTextAreaElement>('source');
const toggleAll = () => {
  const excluded = count.value === book.value.parts.length;
  for (const p of book.value.parts) p.excluded = excluded;
};
const split = () => {
  const current = part.value;
  if (!source.value || !current) return;
  const text = book.value.body.slice(current.start, current.end);
  // 文本框按 LF 计数，Windows 上传的原稿可能保留 CRLF。
  let raw = 0;
  for (let i = 0; i < source.value.selectionStart; i++) raw += text.startsWith('\r\n', raw) ? 2 : 1;
  if (!splitPart(book.value, index.value, current.start + raw)) {
    toast.info('先在原稿正文中点击想要拆分的位置');
    source.value.focus();
    return;
  }
  limit.value++;
};
</script>

<style lang="scss" src="./index.scss" scoped></style>
