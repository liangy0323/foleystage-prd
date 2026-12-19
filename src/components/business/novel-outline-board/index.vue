<template>
  <div class="outline-board" aria-label="全书分章大纲脊柱">
    <ol class="outline-board__list">
      <li
        v-for="(chapter, idx) in props.chapters"
        :key="chapter.id"
        class="outline-row"
        :class="{
          'outline-row--active': props.mode === 'editor' && props.activeChapterId === chapter.id,
          'outline-row--expanded': expandedId === chapter.id,
          'outline-row--alert': Boolean(getDrift(chapter.id) || chapter.outlineStale),
        }"
      >
        <div class="outline-row__summary">
          <div class="outline-row__index u-tabular">第 {{ idx + 1 }} 章</div>

          <div class="outline-row__main">
            <div class="outline-row__head">
              <button
                type="button"
                class="outline-row__title-btn"
                :aria-expanded="expandedId === chapter.id"
                @click="handleToggleExpand(chapter.id)"
              >
                <strong class="outline-row__title">{{ chapter.title || '未命名章节' }}</strong>
              </button>

              <!-- 第一提示位：正文偏离 / 改纲提示优先于结构标签 -->
              <button
                v-if="getDrift(chapter.id)"
                type="button"
                class="outline-row__badge outline-row__badge--warning"
                :aria-expanded="driftInspectId === chapter.id"
                @click="handleToggleDriftInspect(chapter.id)"
              >
                <base-icon icon="AlertTriangle" :size="11" aria-hidden="true" />
                <span>正文已偏离 · 查看差异</span>
              </button>
              <span v-else-if="chapter.outlineStale" class="outline-row__badge outline-row__badge--warning">
                正文按旧纲 · 可复核
              </span>
              <span v-else-if="chapter.isKeyTurn" class="outline-row__badge outline-row__badge--primary">
                核心反转
              </span>
              <span v-else-if="chapter.role" class="outline-row__badge">
                {{ OUTLINE_ROLE_LABELS[chapter.role] }}
              </span>

              <span v-for="tag in getThreadTags(chapter.id)" :key="tag" class="outline-row__thread">
                {{ tag }}
              </span>
            </div>

            <button
              type="button"
              class="outline-row__turn"
              :class="{ 'outline-row__turn--empty': !chapter.sceneCard?.turn?.trim() }"
              :aria-expanded="expandedId === chapter.id"
              @click="handleToggleExpand(chapter.id)"
            >
              {{ chapter.sceneCard?.turn?.trim() || '点此展开填写本章变化与转折（可留空，不阻断写作）' }}
            </button>
          </div>

          <div class="outline-row__side">
            <span
              v-if="props.mode === 'editor'"
              class="outline-row__status"
              :class="`outline-row__status--${getChapterDisplayStatus(chapter).code}`"
            >
              {{ getChapterDisplayStatus(chapter).label }}
            </span>

            <div class="outline-row__controls">
              <base-button
                size="xs"
                variant="icon"
                title="上移本章"
                aria-label="上移本章"
                :disabled="idx === 0"
                @click="emits('move', chapter.id, 'up')"
              >
                <base-icon icon="ArrowUp" :size="13" aria-hidden="true" />
              </base-button>
              <base-button
                size="xs"
                variant="icon"
                title="下移本章"
                aria-label="下移本章"
                :disabled="idx === props.chapters.length - 1"
                @click="emits('move', chapter.id, 'down')"
              >
                <base-icon icon="ArrowDown" :size="13" aria-hidden="true" />
              </base-button>
              <base-button
                v-if="props.mode === 'editor'"
                size="xs"
                variant="secondary"
                @click="emits('write', chapter.id)"
              >
                写这一章
              </base-button>
              <base-button
                size="xs"
                variant="icon"
                :title="expandedId === chapter.id ? '收起章节编辑' : '展开编辑四字段'"
                :aria-label="expandedId === chapter.id ? '收起章节编辑' : '展开编辑四字段'"
                @click="handleToggleExpand(chapter.id)"
              >
                <base-icon :icon="expandedId === chapter.id ? 'ChevronDown' : 'Pencil'" :size="13" aria-hidden="true" />
              </base-button>
              <base-button
                v-if="props.chapters.length > 1"
                size="xs"
                variant="icon"
                title="删除本章"
                aria-label="删除本章"
                @click="emits('remove', chapter.id)"
              >
                <base-icon icon="Trash2" :size="13" aria-hidden="true" />
              </base-button>
            </div>
          </div>
        </div>

        <!-- 偏离差异对照条（点「查看差异」或展开时呈现） -->
        <div v-if="getDrift(chapter.id) && driftInspectId === chapter.id" class="outline-drift">
          <div class="outline-drift__head">
            <strong>
              <base-icon icon="AlertTriangle" :size="13" aria-hidden="true" />
              {{ getDrift(chapter.id)?.reason }}
            </strong>
            <base-button size="xs" variant="icon" aria-label="关闭差异对照" @click="driftInspectId = ''">
              <base-icon icon="X" :size="13" aria-hidden="true" />
            </base-button>
          </div>
          <div class="outline-drift__compare">
            <div class="outline-drift__cell">
              <span>原章纲计划</span>
              <p>{{ getDrift(chapter.id)?.originalPlan }}</p>
            </div>
            <div class="outline-drift__cell outline-drift__cell--evidence">
              <span>正文实际原句</span>
              <p>“{{ getDrift(chapter.id)?.evidenceExcerpt }}”</p>
            </div>
            <div class="outline-drift__cell outline-drift__cell--suggest">
              <span>建议更新转折与钩子</span>
              <p>{{ getDrift(chapter.id)?.suggestedTurn }} → {{ getDrift(chapter.id)?.suggestedExitHook }}</p>
            </div>
          </div>
          <div class="outline-drift__actions">
            <base-button size="xs" variant="ghost" @click="driftInspectId = ''">暂不处理</base-button>
            <base-button size="xs" variant="primary" @click="handleApplyDrift(chapter)"> 按正文更新本章纲 </base-button>
          </div>
        </div>

        <!-- 展开态：原位编辑纯章名、结构定位与 4 字段章纲卡 -->
        <div v-if="expandedId === chapter.id" class="outline-row__editor">
          <div class="outline-row__meta-edit">
            <label class="outline-row__field outline-row__field--title">
              <span>纯章名（不含“第 {{ idx + 1 }} 章”）</span>
              <input
                :value="chapter.title"
                type="text"
                placeholder="输入简短章名，如：错名销册"
                @input="handlePatch(chapter, { title: ($event.target as HTMLInputElement).value })"
              />
            </label>

            <div class="outline-row__roles" role="group" aria-label="章节结构定位">
              <button
                v-for="roleItem in roleList"
                :key="roleItem.value"
                type="button"
                class="outline-row__role-chip"
                :class="{ 'outline-row__role-chip--active': chapter.role === roleItem.value }"
                @click="
                  handlePatch(chapter, {
                    role: chapter.role === roleItem.value ? undefined : roleItem.value,
                  })
                "
              >
                {{ roleItem.label }}
              </button>
              <button
                type="button"
                class="outline-row__role-chip"
                :class="{ 'outline-row__role-chip--key': chapter.isKeyTurn }"
                @click="handlePatch(chapter, { isKeyTurn: !chapter.isKeyTurn })"
              >
                核心反转
              </button>
            </div>
          </div>

          <div class="outline-row__grid">
            <label class="outline-row__field">
              <span>本场目标</span>
              <input
                :value="chapter.sceneCard?.goal ?? ''"
                type="text"
                placeholder="视角人物本章当场可判定的具体目标"
                @input="handlePatchScene(chapter, 'goal', ($event.target as HTMLInputElement).value)"
              />
            </label>
            <label class="outline-row__field">
              <span>具体阻力</span>
              <input
                :value="chapter.sceneCard?.obstacle ?? ''"
                type="text"
                placeholder="阻止目标的具体人、物或规则阻力"
                @input="handlePatchScene(chapter, 'obstacle', ($event.target as HTMLInputElement).value)"
              />
            </label>
            <label class="outline-row__field">
              <span>变化与转折（总览常显）</span>
              <input
                :value="chapter.sceneCard?.turn ?? ''"
                type="text"
                placeholder="本章结束时局势、关系或认知发生了什么变化"
                @input="handlePatchScene(chapter, 'turn', ($event.target as HTMLInputElement).value)"
              />
            </label>
            <label class="outline-row__field">
              <span>离场钩子</span>
              <input
                :value="chapter.sceneCard?.exitHook ?? ''"
                type="text"
                placeholder="留给下一章的具体事件、动作或问题"
                @input="handlePatchScene(chapter, 'exitHook', ($event.target as HTMLInputElement).value)"
              />
            </label>
          </div>

          <div v-if="props.mode === 'editor' && chapter.outlineStale" class="outline-row__stale-bar">
            <span>已修改本章大纲；原正文保持不变，可手动复核或按新纲生成重写草稿。</span>
            <div class="outline-row__stale-actions">
              <base-button size="xs" variant="ghost" @click="emits('clear-stale', chapter.id)"
                >我已复核正文</base-button
              >
              <base-button size="xs" variant="secondary" @click="emits('rewrite-from-outline', chapter.id)">
                按新纲写本章草稿
              </base-button>
            </div>
          </div>
        </div>
      </li>
    </ol>

    <div class="outline-board__foot">
      <base-button size="sm" variant="secondary" @click="emits('add')">
        <base-icon icon="Plus" :size="13" aria-hidden="true" />
        <span>添加章节</span>
      </base-button>
      <slot name="footer-extra" />
    </div>
  </div>
</template>

<script setup lang="ts">
import { OUTLINE_ROLE_LABELS, getChapterDisplayStatus } from '@/engine/novel-quality';
import type {
  ChapterOutlineDriftReport,
  NovelChapter,
  NovelOutlineRole,
  NovelSceneCard,
  NovelThreadLink,
  OutlineBoardChapter,
} from '@/types';

/**
 * 父组件传入的章节列表与展示模式
 */
interface Props {
  /**
   * 纯线性章节大纲列表（必须具备稳定 id）
   */
  chapters: readonly OutlineBoardChapter[];
  /**
   * create 用于开书 Step 2，editor 用于写作台「全书大纲」透镜
   */
  mode?: 'create' | 'editor';
  /**
   * 写作台当前所在章节标识
   */
  activeChapterId?: string;
  /**
   * 按章节标识索引的正文偏离原章纲检测结果
   */
  driftMap?: Readonly<Record<string, ChapterOutlineDriftReport | null>>;
  /**
   * 可选核心伏笔埋设/回收链接
   */
  threads?: readonly NovelThreadLink[];
}

/**
 * 向上转发的章纲增删改序与写作动作
 */
interface Emits {
  /**
   * 更新单章纯章名、4 字段或结构标签
   */
  update: [
    chapterId: string,
    patch: Partial<Pick<NovelChapter, 'title' | 'sceneCard' | 'role' | 'isKeyTurn'>>,
    options?: { markStaleIfWritten?: boolean },
  ];
  /**
   * 上移或下移单章
   */
  move: [chapterId: string, direction: 'up' | 'down'];
  /**
   * 删除单章
   */
  remove: [chapterId: string];
  /**
   * 末尾新增一章
   */
  add: [];
  /**
   * 写作台模式：跳转到该章正文写作
   */
  write: [chapterId: string];
  /**
   * 清除改纲后的待复核提示
   */
  'clear-stale': [chapterId: string];
  /**
   * 按新纲在正文区生成重写草稿
   */
  'rewrite-from-outline': [chapterId: string];
}

const props = withDefaults(defineProps<Props>(), {
  mode: 'create',
  activeChapterId: '',
  driftMap: () => ({}),
  threads: () => [],
});
const emits = defineEmits<Emits>();

const expandedId = ref('');
const driftInspectId = ref('');

const roleList: ReadonlyArray<{ value: NovelOutlineRole; label: string }> = [
  { value: 'setup', label: '起势' },
  { value: 'escalate', label: '升级' },
  { value: 'twist', label: '反转' },
  { value: 'climax', label: '高潮' },
  { value: 'resolve', label: '收束' },
];

const getDrift = (chapterId: string): ChapterOutlineDriftReport | null => props.driftMap?.[chapterId] ?? null;

const getThreadTags = (chapterId: string): string[] => {
  const tags: string[] = [];
  const indexById = new Map(props.chapters.map((ch, i) => [ch.id, i + 1]));
  for (const thread of props.threads ?? []) {
    if (thread.setupChapterId === chapterId) {
      const payoffNo = thread.payoffChapterId ? indexById.get(thread.payoffChapterId) : undefined;
      tags.push(payoffNo ? `埋伏笔 → 第${payoffNo}章` : '埋伏笔');
    } else if (thread.payoffChapterId === chapterId) {
      const setupNo = indexById.get(thread.setupChapterId);
      tags.push(setupNo ? `回收第${setupNo}章伏笔` : '回收伏笔');
    }
  }
  return tags.slice(0, 2);
};

const handleToggleExpand = (chapterId: string): void => {
  expandedId.value = expandedId.value === chapterId ? '' : chapterId;
};

const handleToggleDriftInspect = (chapterId: string): void => {
  driftInspectId.value = driftInspectId.value === chapterId ? '' : chapterId;
};

const handlePatch = (
  chapter: OutlineBoardChapter,
  patch: Partial<Pick<NovelChapter, 'title' | 'sceneCard' | 'role' | 'isKeyTurn'>>
): void => {
  emits('update', chapter.id, patch);
};

const handlePatchScene = (chapter: OutlineBoardChapter, field: keyof NovelSceneCard, value: string): void => {
  const current: NovelSceneCard = {
    goal: chapter.sceneCard?.goal ?? '',
    obstacle: chapter.sceneCard?.obstacle ?? '',
    turn: chapter.sceneCard?.turn ?? '',
    exitHook: chapter.sceneCard?.exitHook ?? '',
  };
  emits('update', chapter.id, {
    sceneCard: {
      ...current,
      [field]: value,
    },
  });
};

const handleApplyDrift = (chapter: OutlineBoardChapter): void => {
  const drift = getDrift(chapter.id);
  if (!drift) return;
  const current: NovelSceneCard = {
    goal: chapter.sceneCard?.goal ?? '',
    obstacle: chapter.sceneCard?.obstacle ?? '',
    turn: drift.suggestedTurn,
    exitHook: drift.suggestedExitHook,
  };
  // 按正文反推更新本章纲，不把本章标成 stale。
  emits('update', chapter.id, { sceneCard: current }, { markStaleIfWritten: false });
  emits('clear-stale', chapter.id);
  driftInspectId.value = '';
};
</script>

<style lang="scss" src="./index.scss" scoped></style>
