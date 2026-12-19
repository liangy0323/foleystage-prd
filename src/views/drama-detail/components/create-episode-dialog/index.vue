<template>
  <base-dialog
    v-model="isOpen"
    :title="dialogTitle"
    :width="isLinkedNovel ? 860 : 760"
    align-center
    destroy-on-close
    @closed="handleResetForm"
  >
    <!-- 模式 A：创建剧目时已关联本地小说 -> 从小说章节挑选 + 右侧可微调正文快照 -->
    <div v-if="isLinkedNovel" class="episode-novel">
      <aside class="episode-novel__list" aria-label="本地小说章节列表">
        <div class="episode-novel__head">
          <strong>《{{ linkedNovel?.title }}》章节</strong>
          <span class="u-tabular">共 {{ linkedNovel?.chapters.length ?? 0 }} 章</span>
        </div>

        <div v-if="!linkedNovel || linkedNovel.chapters.length === 0" class="episode-novel__empty">
          <p>关联的小说还没有可导入的章节。</p>
        </div>

        <div v-else class="chapter-items">
          <button
            v-for="chapter in linkedNovel.chapters"
            :key="chapter.id"
            type="button"
            class="chapter-item"
            :class="{ 'chapter-item--selected': selectedChapterId === chapter.id }"
            @click="handleSelectChapter(chapter.id)"
          >
            <div class="chapter-item__top">
              <strong class="chapter-item__title">{{ formatChapterHeading(chapter.index, chapter.title) }}</strong>
              <span v-if="usedChapterIds.has(chapter.id)" class="chapter-item__used">已建集</span>
            </div>
            <span class="chapter-item__meta u-tabular">
              {{ chapter.content.trim().length > 0 ? `${chapter.content.trim().length} 字` : '仅大纲' }} ·
              {{ chapter.updatedAt }}
            </span>
          </button>
        </div>
      </aside>

      <div class="episode-novel__editor">
        <div class="field-item">
          <label class="field-label" for="ep-novel-title">剧集标题</label>
          <base-input id="ep-novel-title" v-model="episodeTitle" clearable placeholder="例如：第 1 集 · 破庙夜雨" />
        </div>

        <div class="field-item field-item--grow">
          <div class="field-label-row">
            <label class="field-label" for="ep-novel-text">本集正文快照（支持微调）</label>
            <span class="field-counter u-tabular">{{ sourceText.trim().length }} 字</span>
          </div>
          <textarea
            id="ep-novel-text"
            v-model="sourceText"
            rows="12"
            class="big-textarea"
            placeholder="选择左侧章节自动带入正文；修改此处仅影响本集有声剧，不会改动原小说内容……"
          />
          <p class="field-hint">
            单向快照机制：后续原小说修改不会覆盖本集；如需同步最新章节，可在剧集列表的更多操作中选择「重拉章节」。
          </p>
        </div>
      </div>
    </div>

    <!-- 模式 B：未关联本地小说 -> 大输入框直接粘贴或导入本地文本 -->
    <div v-else class="episode-manual">
      <div class="field-item">
        <label class="field-label" for="ep-manual-title">剧集标题</label>
        <base-input id="ep-manual-title" v-model="episodeTitle" clearable :placeholder="defaultTitlePlaceholder" />
      </div>

      <div class="field-item">
        <div class="field-label-row">
          <label class="field-label" for="ep-manual-text"> 粘贴本集正文 <span class="field-required">*</span> </label>
          <div class="field-tools">
            <span class="field-counter u-tabular">{{ sourceText.trim().length }} 字</span>
            <input
              ref="fileInputRef"
              type="file"
              accept=".txt,.md,text/plain,text/markdown"
              class="sr-only"
              @change="handleImportFile"
            />
            <base-button variant="ghost" size="xs" @click="handleTriggerFileImport">
              <base-icon icon="Upload" :size="13" aria-hidden="true" />
              <span>导入 .txt / .md</span>
            </base-button>
          </div>
        </div>

        <textarea
          id="ep-manual-text"
          v-model="sourceText"
          rows="13"
          class="big-textarea"
          :class="{ 'big-textarea--invalid': hasTextError }"
          placeholder="在此粘贴本集小说或剧本正文；创建后将直接进入单集导演台，由 AI 结合作品档案拆解台词、分配角色并规划拟音……"
          @input="hasTextError = false"
        />
        <p v-if="hasTextError" class="field-error">请先粘贴或导入本集正文内容</p>
      </div>
    </div>

    <template #footer="{ close }">
      <div class="ep-foot">
        <span class="ep-foot__hint">创建完成后将立即进入单集制作页（导演台）</span>
        <div class="ep-foot__actions">
          <base-button variant="secondary" @click="close">取消</base-button>
          <base-button variant="primary" @click="handleSubmit">
            <base-icon icon="Sparkles" :size="14" aria-hidden="true" />
            <span>创建并进入制作</span>
          </base-button>
        </div>
      </div>
    </template>
  </base-dialog>
</template>

<script setup lang="ts">
import { toast } from '@/composables';
import { formatChapterHeading } from '@/engine/novel-quality';
import { useAppStore } from '@/stores';
import { episodeDisplayTitle } from '@/utils';
import type { DramaProject } from '@/types';

const isOpen = defineModel<boolean>({ default: false });

/**
 * 父组件传入的展示与交互参数
 */
interface Props {
  /**
   * 本次操作所属的剧目
   */
  drama: DramaProject;
}

const props = defineProps<Props>();

/**
 * 对外通知的事件及参数顺序
 */
interface Emits {
  /**
   * 创建成功后传递单集标识
   */
  created: [episodeId: string];
}

const emits = defineEmits<Emits>();

const appStore = useAppStore();
const { getNovelById, createEpisode } = appStore;

const episodeTitle = ref('');
const sourceText = ref('');
const selectedChapterId = ref('');
const hasTextError = ref(false);
const fileInputRef = useTemplateRef<HTMLInputElement>('fileInputRef');

let importVersion = 0;

const linkedNovel = computed(() => (props.drama.linkedNovelId ? getNovelById(props.drama.linkedNovelId) : undefined));

const isLinkedNovel = computed(() => props.drama.sourceType === 'novel' && Boolean(linkedNovel.value));

const nextIndex = computed(() => props.drama.episodes.length + 1);

const defaultTitlePlaceholder = computed(() => `例如：第 ${nextIndex.value} 集 · 开篇`);

const dialogTitle = computed(() =>
  isLinkedNovel.value ? `新建剧集 · 从《${linkedNovel.value?.title}》选用` : '新建剧集 · 粘贴正文'
);

const usedChapterIds = computed(
  () => new Set(props.drama.episodes.map((ep) => ep.sourceChapterId).filter((id): id is string => Boolean(id)))
);

const selectedChapter = computed(() => linkedNovel.value?.chapters.find((item) => item.id === selectedChapterId.value));

const handleSelectChapter = (chapterId: string): void => {
  const chapter = linkedNovel.value?.chapters.find((item) => item.id === chapterId);
  if (!chapter) return;
  selectedChapterId.value = chapter.id;
  const subtitle = episodeDisplayTitle(chapter.title);
  const prefix = '第 ' + nextIndex.value + ' 集';
  episodeTitle.value = /^第\s*\d+\s*章$/u.test(subtitle) ? prefix : prefix + ' · ' + subtitle;
  sourceText.value = chapter.content;
  hasTextError.value = false;
};

const handleTriggerFileImport = (): void => {
  fileInputRef.value?.click();
};
const handleImportFile = async (event: Event): Promise<void> => {
  const input = event.currentTarget as HTMLInputElement;
  const file = input.files?.[0];
  if (!file) return;
  const version = ++importVersion;
  input.value = '';
  if (!/\.(txt|md)$/i.test(file.name)) {
    toast.warning('请选择 TXT 或 Markdown 文件');
    return;
  }
  try {
    const content = await file.text();
    if (version !== importVersion || !isOpen.value) return;
    sourceText.value = content.trim();
    if (!episodeTitle.value.trim()) {
      episodeTitle.value = file.name.replace(/\.(txt|md)$/i, '');
    }
    hasTextError.value = false;
    toast.success(`已导入 ${file.name}`);
  } catch {
    if (version === importVersion) toast.error('读取文本文件失败');
  }
};

const handleSubmit = (): void => {
  if (!isOpen.value) return;
  if (!sourceText.value.trim()) {
    hasTextError.value = true;
    toast.warning('请先填写或选择本集正文内容');
    return;
  }

  const created = createEpisode(props.drama.id, {
    title: episodeTitle.value.trim() || `第 ${nextIndex.value} 集`,
    sourceText: sourceText.value.trim(),
    sourceChapterId: selectedChapter.value?.id,
    sourceChapterTitle: selectedChapter.value
      ? formatChapterHeading(selectedChapter.value.index, selectedChapter.value.title)
      : undefined,
  });

  if (!created) {
    toast.error('剧目已不可用，请返回列表后重试');
    return;
  }
  toast.success(`已新建「${created.title}」`);
  isOpen.value = false;
  emits('created', created.id);
};

const handleResetForm = (): void => {
  episodeTitle.value = '';
  sourceText.value = '';
  selectedChapterId.value = '';
  hasTextError.value = false;
};

watch(
  [isOpen, sourceText, () => props.drama.id],
  () => {
    importVersion++;
  },
  { flush: 'sync' }
);

watch(isOpen, (isNowOpen) => {
  if (!isNowOpen) return;
  if (isLinkedNovel.value && linkedNovel.value?.chapters.length) {
    // 建集优先选中“有正文且未建集”的章节，其次“有正文”，最后才回退到第 1 章。
    const firstUnused =
      linkedNovel.value.chapters.find((ch) => ch.content.trim().length > 0 && !usedChapterIds.value.has(ch.id)) ??
      linkedNovel.value.chapters.find((ch) => ch.content.trim().length > 0) ??
      linkedNovel.value.chapters.find((ch) => !usedChapterIds.value.has(ch.id)) ??
      linkedNovel.value.chapters[0];
    if (firstUnused) {
      handleSelectChapter(firstUnused.id);
    }
  } else {
    episodeTitle.value = `第 ${nextIndex.value} 集`;
    sourceText.value = '';
    selectedChapterId.value = '';
  }
});

onBeforeUnmount(() => {
  importVersion++;
});
</script>

<style lang="scss" src="./index.scss" scoped></style>
