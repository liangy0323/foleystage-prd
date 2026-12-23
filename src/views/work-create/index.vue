<template>
  <role-review
    v-if="reviewing && work"
    :title="work.title"
    :existing="work.characters"
    :excerpts="[raw.slice(0, 4000)]"
    scope="第一集原稿"
    action="开始制作"
    @back="handleBack"
    @confirm="handleNext(false, $event)"
  />
  <book-review
    v-else-if="reviewing && book"
    v-model="book"
    :title="title"
    @back="handleBack"
    @skip="handleNext(true)"
    @confirm="handleNext(false, $event)"
  />
  <base-page v-else>
    <template #header>
      <base-page-header
        :title="work ? '新增单集' : '新建有声剧'"
        :meta="work?.title || '自带原稿'"
        :back-label="work ? '返回作品' : '返回有声剧列表'"
        @back="handleBack"
      />
    </template>
    <main class="work-create">
      <input
        ref="file"
        type="file"
        hidden
        accept=".txt,.md,.markdown"
        @change="handleFile(($event.target as HTMLInputElement).files?.[0])"
      />
      <section v-if="work" class="app-card work-create__single">
        <header>
          <h2>第 {{ work.episodes.length + 1 }} 集</h2>
          <base-button variant="ghost" size="sm" @click="handleSample">填入示例</base-button
          ><base-button size="sm" @click="chooseFile">选择文件</base-button>
        </header>
        <base-input v-model="title" placeholder="本集标题（选填）" />
        <textarea v-model="raw" placeholder="粘贴本集小说原文或剧本，原稿将独立保留。" aria-label="单集原稿" />
      </section>
      <template v-else>
        <section class="app-card work-create__info">
          <div class="work-fields">
            <header>
              <h2>作品信息</h2>
              <base-button size="sm" @click="search"><base-icon icon="Globe" :size="14" />联网搜索</base-button>
            </header>
            <label
              ><span>作品名称 <em>*</em></span
              ><base-input v-model="title" placeholder="请输入作品名称" clearable
            /></label>
            <label>作者<base-input v-model="author" placeholder="输入原作者姓名（选填）" clearable /></label>
            <label class="work-fields__intro"
              >作品简介<textarea v-model="brief" placeholder="简单介绍一下故事背景和主要人物（选填）" />
            </label>
          </div>
          <cover-picker
            :title="title"
            :author="author"
            :linked="false"
            :loading="isCoverLoading"
            :src="cover || defaultCover"
            :can-reset="!!cover"
            @upload="handleUpload"
            @select="handleCover"
            @reset="handleCover()"
          />
        </section>
        <section class="app-card work-create__upload">
          <header>
            <h2>完整小说 <small>选填</small></h2>
            <base-button v-if="!book" variant="ghost" size="xs" :disabled="busy" @click="handleSample"
              ><base-icon icon="BookOpenText" :size="14" />使用示例小说</base-button
            >
          </header>
          <div v-if="book" class="work-create__file">
            <base-icon class="work-create__icon" icon="BookOpenText" :size="24" />
            <div>
              <strong>{{ book.fileName }}</strong>
              <p>{{ book.body.length.toLocaleString() }} 字 · 已识别 {{ book.parts.length }} 集</p>
            </div>
            <base-button size="sm" :loading="busy" @click="chooseFile">更换文件</base-button>
            <base-button variant="icon" aria-label="移除原稿" :disabled="busy" @click="book = undefined"
              ><base-icon icon="X" :size="16"
            /></base-button>
          </div>
          <button
            v-else
            type="button"
            class="work-create__drop"
            :class="{ 'is-over': dragging }"
            :disabled="busy"
            @click="chooseFile"
            @dragover.prevent="dragging = true"
            @dragleave="dragging = false"
            @drop.prevent="
              dragging = false;
              handleFile($event.dataTransfer?.files[0]);
            "
          >
            <base-icon class="work-create__icon" icon="Upload" :size="20" />
            <div>
              <strong>{{ busy ? '正在读取原稿…' : '点击上传或拖入完整小说' }}</strong>
              <p>支持 TXT、Markdown，也可以创建后逐集添加</p>
            </div>
          </button>
        </section>
      </template>
      <footer>
        <span>{{
          work
            ? '仅排版当前单集，不调用模型'
            : book
              ? '下一步可调整分集，也可稍后确认'
              : '作品自带旁白，创建后可在角色管理中选声'
        }}</span>
        <base-button variant="ghost" @click="handleBack">取消</base-button>
        <base-button variant="primary" :disabled="!canContinue" @click="handleNext()"
          >{{
            work
              ? work.episodes.length
                ? '开始制作'
                : '下一步 · 角色与音色'
              : book
                ? '下一步 · 确认分集'
                : '创建有声剧'
          }}<base-icon icon="ArrowRight" :size="14"
        /></base-button>
      </footer>
    </main>
    <base-dialog v-model="searchOpen" :title="missing ? '补充作者信息' : '核对作品资料'" align-center :width="490">
      <div v-if="missing" class="work-fields">
        <p>缺少作者信息，可能搜到同名小说。补充作者后再搜索会更准确。</p>
        <base-input
          v-model="searchAuthor"
          placeholder="请输入作者姓名（示例作者为幕声）"
          @keydown.enter.prevent="retry"
        />
      </div>
      <div v-else class="work-fields">
        <strong>《{{ title }}》 · {{ author }}</strong>
        <p>{{ summary || '演示资料库未找到匹配作品。仍可手动填写资料并继续创建。' }}</p>
        <small>原型仅演示本地查询，不上传原稿。示例为幕声《停摆的钟》。</small>
      </div>
      <template #footer>
        <base-button @click="searchOpen = false">取消</base-button>
        <base-button v-if="missing" variant="primary" :disabled="!searchAuthor.trim()" @click="retry"
          >重新搜索</base-button
        >
        <base-button v-else-if="summary" variant="primary" @click="accept">确认采用</base-button>
      </template>
    </base-dialog>
  </base-page>
</template>
<script setup lang="ts">
import { sampleSummary } from '@/engine/story-archive';
import CoverPicker from '@/views/drama-create/components/cover-picker/index.vue';
import RoleReview from '@/components/business/role-review/index.vue';
import BookReview from '@/components/business/book-review/index.vue';
import { toast } from '@/composables';
import { useWorkCreate } from './composables/use-work-create';
const {
  work,
  title,
  author,
  brief,
  research,
  cover,
  raw,
  book,
  reviewing,
  busy,
  canContinue,
  isCoverLoading,
  defaultCover,
  handleCover,
  handleUpload,
  handleFile,
  handleSample,
  handleBack,
  handleNext,
  chooseFile,
} = useWorkCreate();
const dragging = ref(false),
  searchOpen = ref(false),
  missing = ref(false),
  searchAuthor = ref('');
const summary = computed(() =>
  title.value.trim() === '停摆的钟' && author.value.trim() === '幕声' ? sampleSummary : ''
);
const search = () => {
  if (!title.value.trim()) return toast.info('请先填写作品名称');
  missing.value = !author.value.trim();
  searchAuthor.value = author.value;
  searchOpen.value = true;
};
const retry = () => {
  if (!searchAuthor.value.trim()) return;
  author.value = searchAuthor.value.trim();
  missing.value = false;
};
const accept = () => {
  if (!brief.value.trim()) brief.value = summary.value;
  research.value = summary.value;
  searchOpen.value = false;
};
</script>
<style lang="scss" src="./index.scss" scoped></style>
