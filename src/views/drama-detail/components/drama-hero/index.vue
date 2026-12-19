<template>
  <section class="drama-hero" aria-label="剧目信息">
    <div class="drama-hero__glow" aria-hidden="true">
      <img :src="props.drama.coverUrl || fallback" alt="" draggable="false" />
    </div>
    <base-poster :src="props.drama.coverUrl" :fallback="fallback" :alt="props.drama.title" class="drama-hero__poster" />
    <div class="drama-hero__info">
      <div class="drama-hero__source">
        <base-icon :icon="linkedNovel ? 'BookOpenText' : 'Headphones'" :size="14" aria-hidden="true" />
        {{ linkedNovel ? '关联小说' : '自带文案' }}
        <span v-if="props.drama.author" class="drama-hero__author" :title="props.drama.author">{{
          props.drama.author
        }}</span>
      </div>
      <h1 class="drama-hero__title" :title="props.drama.title">{{ props.drama.title }}</h1>
      <p v-if="props.drama.description" class="drama-hero__desc" :title="props.drama.description">
        {{ props.drama.description }}
      </p>
      <button v-else type="button" class="drama-hero__add" @click="handleEdit">
        <base-icon icon="Plus" :size="13" aria-hidden="true" /> 添加作品简介
      </button>
      <div class="drama-hero__meta u-tabular">
        <span><base-icon icon="Disc3" :size="14" aria-hidden="true" />{{ props.drama.episodes.length }} 集</span>
        <span><base-icon icon="Users" :size="14" aria-hidden="true" />{{ props.drama.characters.length }} 位角色</span>
        <span v-if="props.duration" title="总时长"
          ><base-icon icon="Clock" :size="14" aria-hidden="true" />{{ props.duration }}</span
        >
        <span>{{ props.drama.updatedAt }}</span>
      </div>
    </div>
    <div class="drama-hero__tools">
      <base-button variant="icon" size="sm" aria-label="编辑作品信息" title="编辑作品信息" @click="handleEdit">
        <base-icon icon="Pencil" :size="16" aria-hidden="true" />
      </base-button>
      <base-button
        v-if="props.drama.workspaceDir"
        variant="icon"
        size="sm"
        aria-label="查看工程目录"
        :title="props.drama.workspaceDir"
        @click="showPath = true"
      >
        <base-icon icon="FolderOpen" :size="17" aria-hidden="true" />
      </base-button>
      <drama-actions :drama="props.drama" detail @removed="router.replace({ name: 'dramas' })" />
    </div>

    <base-dialog v-model="showPath" title="本地工程目录" :width="480" align-center>
      <p class="drama-hero__path">{{ props.drama.workspaceDir }}</p>
      <template #footer>
        <base-button @click="showPath = false">关闭</base-button>
        <base-button variant="primary" @click="handleCopyPath"
          ><base-icon icon="Copy" :size="14" />复制路径</base-button
        >
      </template>
    </base-dialog>

    <base-dialog v-model="editing" title="编辑作品信息" :width="480" align-center>
      <div class="drama-info">
        <label>作品名称<base-input v-model="draft.title" autofocus placeholder="填写作品名称" /></label>
        <label>作者<base-input v-model="draft.author" placeholder="填写作者（选填）" /></label>
        <label>作品简介<textarea v-model="draft.description" rows="4" placeholder="用几句话介绍这个故事" /></label>
      </div>
      <template #footer>
        <base-button @click="editing = false">取消</base-button>
        <base-button variant="primary" :disabled="!draft.title.trim()" @click="handleSave">保存</base-button>
      </template>
    </base-dialog>
  </section>
</template>

<script setup lang="ts">
import DramaActions from '@/components/business/drama-actions/index.vue';
import { toast } from '@/composables';
import { useAppStore } from '@/stores';
import { projectAvatar } from '@/utils';
import type { DramaProject } from '@/types';

/**
 * 当前作品的概览
 */
interface Props {
  /**
   * 详情页选中的有声剧
   */
  drama: DramaProject;
  /**
   * 已制作剧集的合计时长
   */
  duration: string;
}
const props = defineProps<Props>();
const router = useRouter();
const { updateDramaInfo } = useAppStore();
const showPath = ref(false);
const editing = ref(false);
const draft = reactive({ title: '', author: '', description: '' });
const fallback = computed(() => projectAvatar(props.drama.id));
const linkedNovel = computed(() => props.drama.sourceType === 'novel');

const handleEdit = (): void => {
  const { title, author, description } = props.drama;
  Object.assign(draft, { title, author, description });
  editing.value = true;
};

const handleSave = (): void => {
  if (!draft.title.trim()) return;
  updateDramaInfo(props.drama.id, {
    title: draft.title.trim(),
    author: draft.author.trim(),
    description: draft.description.trim(),
  });
  editing.value = false;
  toast.success('作品信息已保存');
};

const handleCopyPath = async (): Promise<void> => {
  try {
    await navigator.clipboard.writeText(props.drama.workspaceDir);
    toast.success('已复制工程目录');
    showPath.value = false;
  } catch {
    toast.warning('无法访问剪贴板，请选中路径手动复制');
  }
};
</script>

<style lang="scss" src="./index.scss" scoped></style>
