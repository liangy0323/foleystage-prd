<template>
  <section class="novel-hero" aria-label="小说简介概览">
    <div class="novel-hero__glow" aria-hidden="true">
      <img :src="props.novel.coverUrl || fallback" alt="" draggable="false" />
    </div>

    <base-poster :src="props.novel.coverUrl" :fallback="fallback" :alt="props.novel.title" class="novel-hero__poster" />

    <div class="novel-hero__info">
      <div class="novel-hero__source">
        <base-icon icon="BookOpenText" :size="14" aria-hidden="true" />
        <span>原创小说</span>
        <span class="novel-hero__tag">{{ props.novel.genre }}</span>
        <span class="novel-hero__pov">{{ props.novel.pov === 'first' ? '第一人称' : '第三人称有限' }}</span>
      </div>

      <h1 class="novel-hero__title" :title="props.novel.title">{{ props.novel.title }}</h1>

      <p v-if="heroSummary" class="novel-hero__desc" :title="heroSummary">{{ heroSummary }}</p>
      <button v-else type="button" class="novel-hero__add" @click="handleEdit">
        <base-icon icon="Plus" :size="13" aria-hidden="true" />
        <span>补充作品立意与简介</span>
      </button>

      <div class="novel-hero__meta u-tabular">
        <span
          ><base-icon icon="FileText" :size="14" aria-hidden="true" />{{ props.novel.chapters.length }} 章（定稿
          {{ props.finalCount }}）</span
        >
        <span><base-icon icon="Feather" :size="14" aria-hidden="true" />{{ props.wordCountLabel }}</span>
        <span><base-icon icon="Users" :size="14" aria-hidden="true" />{{ props.novel.characters.length }} 位角色</span>
        <span>{{ props.novel.updatedAt }}</span>
      </div>
    </div>

    <div class="novel-hero__right">
      <div class="novel-hero__tools">
        <base-button variant="icon" size="sm" aria-label="编辑小说信息" title="编辑小说信息" @click="handleEdit">
          <base-icon icon="Pencil" :size="16" aria-hidden="true" />
        </base-button>
        <base-button
          v-if="props.novel.workspaceDir"
          variant="icon"
          size="sm"
          aria-label="查看本地目录"
          :title="props.novel.workspaceDir"
          @click="showPath = true"
        >
          <base-icon icon="FolderOpen" :size="17" aria-hidden="true" />
        </base-button>
        <novel-actions
          :novel="props.novel"
          detail
          @export="(item, format) => emits('export', item, format)"
          @removed="router.replace({ name: 'novels' })"
        />
      </div>

      <div class="novel-hero__ctas">
        <base-button variant="primary" size="sm" @click="emits('write')">
          <base-icon icon="Feather" :size="14" aria-hidden="true" />
          <span>继续写作</span>
        </base-button>
      </div>
    </div>

    <base-dialog v-model="showPath" title="本地原稿目录" :width="480" align-center>
      <p class="novel-hero__path">{{ props.novel.workspaceDir }}</p>
      <template #footer>
        <base-button @click="showPath = false">关闭</base-button>
        <base-button variant="primary" @click="handleCopyPath">
          <base-icon icon="Copy" :size="14" aria-hidden="true" />
          <span>复制路径</span>
        </base-button>
      </template>
    </base-dialog>

    <base-dialog v-model="editing" title="编辑小说基础信息" :width="500" align-center>
      <div class="novel-hero-edit">
        <label>
          <span>作品名称</span>
          <base-input v-model="draft.title" autofocus placeholder="填写小说书名" />
        </label>
        <label>
          <span>题材分类</span>
          <base-input v-model="draft.genre" placeholder="例如：古风悬疑" />
        </label>
        <label>
          <span>核心立意</span>
          <textarea v-model="draft.theme" rows="2" placeholder="用一句话概括这部小说的核心立意" />
        </label>
        <label>
          <span>故事主线</span>
          <textarea v-model="draft.premise" rows="3" placeholder="主角核心目标、最大阻碍与推进" />
        </label>
      </div>
      <template #footer>
        <base-button @click="editing = false">取消</base-button>
        <base-button variant="primary" :disabled="!draft.title.trim()" @click="handleSave">保存</base-button>
      </template>
    </base-dialog>
  </section>
</template>

<script setup lang="ts">
import { toast } from '@/composables';
import { useAppStore } from '@/stores';
import type { NovelProject } from '@/types';
import { projectAvatar } from '@/utils';
import NovelActions from '@/views/novel-list/components/novel-actions/index.vue';

/**
 * 小说详情头部简介区入参
 */
interface Props {
  /**
   * 当前查看的原创小说
   */
  novel: NovelProject;
  /**
   * 格式化后的全书字数
   */
  wordCountLabel: string;
  /**
   * 已定稿章节数量
   */
  finalCount: number;
}

/**
 * 向上转发的主操作事件
 */
interface Emits {
  /**
   * 进入单集编写台（默认最新一集）
   */
  write: [];
  /**
   * 导出全书稿件
   */
  export: [novel: NovelProject, format: 'txt' | 'md'];
}

const props = defineProps<Props>();
const emits = defineEmits<Emits>();

const router = useRouter();
const { updateNovelInfo } = useAppStore();

const showPath = ref(false);
const editing = ref(false);
const draft = reactive({ title: '', genre: '', theme: '', premise: '' });

const fallback = computed(() => projectAvatar(props.novel.id));
const heroSummary = computed(() => props.novel.theme?.trim() || props.novel.premise?.trim() || '');

const handleEdit = (): void => {
  Object.assign(draft, {
    title: props.novel.title,
    genre: props.novel.genre,
    theme: props.novel.theme ?? '',
    premise: props.novel.premise ?? '',
  });
  editing.value = true;
};

const handleSave = (): void => {
  if (!draft.title.trim()) return;
  updateNovelInfo(props.novel.id, {
    title: draft.title.trim(),
    genre: draft.genre.trim() || props.novel.genre,
    theme: draft.theme.trim(),
    premise: draft.premise.trim(),
  });
  editing.value = false;
  toast.success('小说信息已保存');
};

const handleCopyPath = async (): Promise<void> => {
  if (!props.novel.workspaceDir) return;
  try {
    await navigator.clipboard.writeText(props.novel.workspaceDir);
    toast.success('已复制本地原稿目录');
    showPath.value = false;
  } catch {
    toast.warning('无法访问剪贴板，请手动选中复制');
  }
};
</script>

<style lang="scss" src="./index.scss" scoped></style>
