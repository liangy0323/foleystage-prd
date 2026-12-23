<template>
  <role-review
    v-if="reviewing && (work || single)"
    :title="work?.title || title"
    :existing="work?.characters"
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
    @first="handleNext(false, [], true)"
    @confirm="handleNext(false, $event)"
  />
  <base-page v-else>
    <template #header>
      <base-page-header
        :title="work ? '新增单集' : entry || '新建有声剧'"
        :meta="work?.title"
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
          <base-button variant="ghost" size="sm" @click="handleSample()">填入示例</base-button
          ><base-button size="sm" @click="chooseFile">选择文件</base-button>
        </header>
        <base-input v-model="title" placeholder="本集标题（选填）" />
        <textarea v-model="raw" placeholder="粘贴本集小说原文或剧本，原稿将独立保留。" aria-label="单集原稿" />
      </section>
      <template v-else>
        <section class="app-card work-create__source">
          <header>
            <h2>{{ entry === '整本导入' ? '整本原稿' : entry ? '本集原稿' : '导入原稿' }}</h2>
            <template v-if="!hasText">
              <base-button v-if="entry !== '整本导入'" size="sm" variant="ghost" @click="handleSample()"
                ><base-icon icon="AudioLines" :size="15" />体验《停摆的钟》</base-button
              >
              <base-button v-if="entry !== '单集制作'" size="sm" variant="ghost" @click="handleSample(true)"
                >整本示例</base-button
              >
            </template>
            <base-button v-else size="sm" variant="ghost" @click="handleText('')">清空原稿</base-button>
          </header>
          <div
            class="work-create__paper"
            :class="{ 'is-over': dragging }"
            @dragover.prevent="dragging = true"
            @dragleave="dragging = false"
            @drop.prevent="
              dragging = false;
              handleFile($event.dataTransfer?.files[0]);
            "
          >
            <textarea
              :value="raw"
              :disabled="busy"
              aria-label="原稿正文"
              :placeholder="
                entry === '整本导入'
                  ? '粘贴或拖入整本原稿，下一步核对分集目录…'
                  : '在这里粘贴小说或剧本，也可以把文件拖进来…'
              "
              @input="handleText(($event.target as HTMLTextAreaElement).value)"
            />
            <div class="work-create__tools">
              <base-button size="sm" :loading="busy" @click="chooseFile"
                ><base-icon icon="Upload" :size="14" />{{ fileName ? '更换文件' : '选择文件' }}</base-button
              >
              <small>{{ fileName || 'TXT / Markdown' }}</small>
              <small v-if="hasText">{{ raw.length.toLocaleString() }} 字</small>
            </div>
          </div>
          <div class="work-create__options">
            <label>作品名称<em>*</em><base-input v-model="title" placeholder="输入剧名" clearable /></label>
            <label v-if="single"
              >首集标题<base-input v-model="episodeTitle" placeholder="选填，默认取章名或剧名" clearable
            /></label>
          </div>
          <div v-if="hasText" class="work-create__options">
            <div>
              制作范围
              <base-segmented
                :model-value="split ? 'book' : 'single'"
                :options="[
                  { label: '作为一集', value: 'single' },
                  { label: '确认分集 · ' + parsed.parts.length, value: 'book' },
                ]"
                aria-label="制作范围"
                @update:model-value="
                  split = $event === 'book';
                  editingSplit = true;
                "
              />
            </div>
            <div>
              制作方式
              <base-segmented
                :model-value="mode"
                :options="modes"
                aria-label="制作方式"
                @update:model-value="
                  mode = $event as typeof mode;
                  editingMode = true;
                "
              />
            </div>
          </div>
          <small v-if="hasText">{{
            demo ? '示例已备好三位角色、演播指导和配乐，可直接试制。' : descriptions[mode]
          }}</small>
        </section>
        <details class="app-card work-create__more">
          <summary>
            <base-icon icon="ChevronRight" :size="16" />更多作品信息<small>作者、封面、简介与联网搜索</small>
          </summary>
          <div class="work-create__info">
            <div class="work-fields">
              <header>
                <h2>作品资料</h2>
                <base-button size="sm" @click="search"><base-icon icon="Globe" :size="14" />联网搜索</base-button>
              </header>
              <label>作者<base-input v-model="author" placeholder="输入原作者姓名（选填）" clearable /></label>
              <label class="work-fields__intro"
                >作品简介<textarea v-model="brief" placeholder="简单介绍故事背景和主要人物（选填）" />
              </label>
            </div>
            <cover-picker
              :title="title"
              :author="author"
              :linked="false"
              :loading="isCoverLoading"
              :src="cover || defaultCover"
              :can-reset="!!cover"
              @select="handleCover"
              @upload="handleUpload"
              @reset="handleCover()"
            />
          </div>
        </details>
      </template>
      <footer>
        <span>{{
          work
            ? '仅排版当前单集，不调用模型'
            : hasText
              ? '原稿独立保留 · 离线演示，不上传正文'
              : '只填剧名也可以先创建，稍后逐集添加'
        }}</span>
        <base-button variant="ghost" @click="handleBack">取消</base-button>
        <base-button v-if="single" :disabled="!canContinue" @click="reviewing = true">先选角色与音色</base-button>
        <base-button variant="primary" :disabled="!canContinue" @click="handleNext()"
          >{{
            work
              ? work.episodes.length
                ? '开始制作'
                : '下一步 · 角色与音色'
              : single
                ? '创建并制作第 1 集'
                : hasText
                  ? '下一步 · 确认分集'
                  : '创建空作品'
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
  entry,
  title,
  author,
  brief,
  research,
  cover,
  raw,
  mode,
  episodeTitle,
  editingMode,
  editingSplit,
  fileName,
  parsed,
  split,
  single,
  demo,
  hasText,
  handleText,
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
const descriptions = {
  按剧本制作: '保留角色署名、台词和已有演播指导。',
  忠实演播: '保留正文措辞和顺序，按角色区分声音。',
  有声剧改编: '示例展示对白改编。其他原稿仅在本地排版，可在导演台编辑。',
};
const modes = Object.keys(descriptions).map((label) => ({ label, value: label }));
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
