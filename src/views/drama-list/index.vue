<template>
  <div class="home-stage">
    <!-- 入口插画仅作装饰，标题与说明保留为可访问的文本。 -->
    <section class="entry-grid" aria-label="核心创作入口">
      <article
        v-for="card in entryCards"
        :key="card.id"
        role="button"
        tabindex="0"
        class="entry-card"
        :class="`entry-card--${card.id}`"
        @click="handleCardAction(card.id)"
        @keydown.enter.prevent="handleCardAction(card.id)"
        @keydown.space.prevent="handleCardAction(card.id)"
      >
        <div class="entry-card__bg" aria-hidden="true" />

        <div class="entry-card__content">
          <h2 class="entry-card__title">{{ card.title }}</h2>
          <p class="entry-card__desc">{{ card.desc }}</p>
          <span class="entry-card__cta">
            <span>{{ card.cta }}</span>
            <base-icon icon="ArrowRight" :size="14" :stroke-width="2.2" class="entry-card__arrow" aria-hidden="true" />
          </span>
        </div>
      </article>
    </section>

    <section v-if="hasProjects && !previewEmpty" class="projects-section" aria-label="本地作品">
      <header class="projects-bar">
        <base-segmented v-model="category" :options="categories" aria-label="作品类型" />
        <div class="projects-bar__right">
          <base-input
            v-model="keyword"
            type="search"
            clearable
            class="projects-bar__search"
            aria-label="搜索作品"
            placeholder="搜索作品"
          >
            <template #prefix>
              <base-icon icon="Search" :size="15" aria-hidden="true" />
            </template>
          </base-input>
          <base-button variant="ghost" size="xs" @click="previewEmpty = true">预览空态</base-button>
        </div>
      </header>

      <div v-if="!projects.length" class="search-empty">
        <base-empty size="sm" :title="emptyFilterTitle">
          <base-button variant="secondary" size="sm" @click="resetFilters">查看全部作品</base-button>
        </base-empty>
      </div>

      <div v-else class="project-grid">
        <article v-for="item in projects" :key="item.kind + ':' + item.id" class="project-card">
          <router-link class="project-card__link" :to="item.route">
            <base-poster :src="item.coverUrl">
              <span class="project-card__type">
                <base-icon
                  :icon="item.kind === 'drama' ? 'Headphones' : 'BookOpenText'"
                  :size="13"
                  aria-hidden="true"
                />
                {{ item.kind === 'drama' ? '有声剧' : '小说' }}
              </span>
            </base-poster>
            <div class="project-card__heading">
              <h2 :title="item.title">{{ item.title }}</h2>
            </div>
            <div class="project-card__meta u-tabular">
              <span>{{ item.detail }}</span>
              <span>{{ item.updatedAt }}</span>
            </div>
          </router-link>
          <button
            v-if="item.kind === 'drama'"
            type="button"
            class="project-card__delete"
            :aria-label="'删除有声剧《' + item.title + '》'"
            title="删除有声剧"
            @click="handleDeleteDrama(item.id, item.title)"
          >
            <base-icon icon="Trash2" :size="15" aria-hidden="true" />
          </button>
        </article>
      </div>
    </section>

    <!-- 空项目态：同色系清透极光大创建按钮 + 开放式悬浮磨砂玻璃科技空占位 -->
    <section v-else class="empty-workspace" aria-label="开始第一个有声剧项目">
      <button type="button" class="aurora-create-btn" @click="handleGoDramas">
        <span class="aurora-create-btn__sheen" aria-hidden="true" />
        <span class="aurora-create-btn__main">
          <span class="aurora-create-btn__plus">
            <base-icon icon="Plus" :size="17" :stroke-width="2.8" aria-hidden="true" />
          </span>
          <strong>开始创作</strong>
        </span>
        <span class="aurora-create-btn__sub">新建本地有声剧 · 支持自带文案或选用已写好的本地小说</span>
      </button>

      <div class="projects-bar projects-bar--empty">
        <div class="projects-bar__heading">
          <h1 class="projects-bar__title">本地有声剧</h1>
        </div>

        <base-button variant="ghost" size="xs" title="恢复示例项目以预览卡片网格态" @click="restoreProjects">
          恢复示例项目
        </base-button>
      </div>

      <base-empty
        title="还没有本地有声剧"
        description="有声剧工程与配音资产将自动保存在本地，点击上方「开始创作」即可开演"
      />
    </section>
  </div>
</template>

<script setup lang="ts">
import { confirmDialog, toast } from '@/composables';
import { useAppStore } from '@/stores/app';

type EntryCardId = 'drama' | 'novel-original' | 'novel-remix';

interface EntryCardItem {
  id: EntryCardId;
  title: string;
  desc: string;
  cta: string;
}

const router = useRouter();
const appStore = useAppStore();

const categories = [
  { value: 'all', label: '全部' },
  { value: 'novel', label: '小说' },
  { value: 'drama', label: '有声剧' },
] as const;
const category = ref<(typeof categories)[number]['value']>('all');
const keyword = ref('');
const previewEmpty = ref(false);
const hasProjects = computed(() => Boolean(appStore.dramas.length || appStore.novels.length));

const projects = computed(() => {
  const dramas = appStore.dramas.map((drama) => ({
    kind: 'drama',
    id: drama.id,
    title: drama.title,
    coverUrl: drama.coverUrl,
    updatedAt: drama.updatedAt,
    detail: [
      drama.sourceType === 'novel' ? '关联小说' : '自带文案',
      drama.episodes.length + ' 集',
      drama.characters.length + ' 角色',
    ].join(' · '),
    searchText: drama.description,
    route: { name: 'drama-detail', params: { dramaId: drama.id } },
  }));
  const novels = appStore.novels.map((novel) => ({
    kind: 'novel',
    id: novel.id,
    title: novel.title,
    coverUrl: novel.coverUrl,
    updatedAt: novel.updatedAt,
    detail: [
      novel.mode === 'original' ? '原创' : '同人改编',
      novel.chapters.length + ' 章',
      novel.characters.length + ' 角色',
    ].join(' · '),
    searchText: novel.genre,
    route: { name: 'novel-editor', params: { novelId: novel.id } },
  }));
  const query = keyword.value.trim().toLowerCase();
  return [...dramas, ...novels].filter(
    (item) =>
      (category.value === 'all' || item.kind === category.value) &&
      (item.title.toLowerCase().includes(query) || item.searchText.toLowerCase().includes(query))
  );
});

const emptyFilterTitle = computed(() => {
  if (keyword.value.trim()) return '没有找到匹配的作品';
  return category.value === 'novel' ? '还没有小说' : '还没有有声剧';
});

const resetFilters = (): void => {
  category.value = 'all';
  keyword.value = '';
};

const handleDeleteDrama = async (dramaId: string, title: string): Promise<void> => {
  const confirmed = await confirmDialog({
    title: '删除有声剧',
    message: `确定删除《${title}》吗？该操作仅移除当前本地示例剧目。`,
    type: 'danger',
    confirmText: '删除',
  });
  if (!confirmed) return;
  appStore.deleteDrama(dramaId);
  toast.success(`已删除《${title}》`);
};

const restoreProjects = (): void => {
  if (!hasProjects.value) appStore.restoreSampleProjects();
  previewEmpty.value = false;
};

const entryCards: readonly EntryCardItem[] = [
  {
    id: 'drama',
    title: '有声剧制作',
    desc: '给角色配音，\n为场景拟音',
    cta: '开始制作',
  },
  {
    id: 'novel-original',
    title: 'AI 原创小说',
    desc: '从一句灵感，\n写出第一章',
    cta: '开始创作',
  },
  {
    id: 'novel-remix',
    title: 'AI 小说同人改编',
    desc: '沿用原作，\n改写人物命运',
    cta: '开始改编',
  },
];

const handleGoDramas = (): void => {
  void router.push({ name: 'dramas' });
};

const handleCardAction = (cardId: EntryCardId): void => {
  if (cardId === 'drama') {
    handleGoDramas();
    return;
  }
  void router.push({ name: 'novels' });
};
</script>

<style lang="scss" scoped>
.home-stage {
  display: flex;
  flex-direction: column;
  width: 100%;
  max-width: 1080px;
  margin: 0 auto;
  padding: 4px 0 32px;
  gap: 18px;
}

/* 创作入口和作品卡片始终保持同一列宽。 */
.entry-grid,
.project-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 12px;

  @media (max-width: 1080px) {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  @media (max-width: 720px) {
    grid-template-columns: 1fr;
  }
}

.entry-card {
  position: relative;
  container-type: inline-size;
  width: 100%;
  aspect-ratio: 2.3;
  min-height: 168px;
  overflow: hidden;
  border-radius: var(--radius-xl);
  background-color: #9cdcff;
  color: #071f49;
  cursor: pointer;

  &--drama {
    background-color: #8be5de;

    .entry-card__bg {
      background-image: url('@/assets/images/home/entry-voice.webp');
      filter: hue-rotate(-26deg);
    }
  }

  &--novel-original {
    .entry-card__bg {
      background-image: url('@/assets/images/home/entry-writing.webp');
    }
  }

  &--novel-remix {
    background-color: #c3caff;

    .entry-card__bg {
      background-image: url('@/assets/images/home/entry-remix.webp');
      filter: hue-rotate(40deg);
    }
  }

  &__bg {
    position: absolute;
    inset: 0;
    background-size: cover;
    background-position: left center;
    background-repeat: no-repeat;
    pointer-events: none;
    transition: transform 420ms var(--ease-out);
  }

  &__content {
    position: relative;
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    justify-content: center;
    height: 100%;
    padding: 0 clamp(16px, 4.4cqw, 26px);
  }

  &__title {
    font-size: clamp(18px, 4.6cqw, 25px);
    font-weight: 700;
    line-height: 1.25;
    letter-spacing: -0.02em;
  }

  &__desc {
    margin-top: clamp(7px, 1.7cqw, 10px);
    font-size: clamp(12px, 2.65cqw, 14px);
    line-height: 1.5;
    color: #193e66;
  }

  &__cta {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    margin-top: clamp(20px, 5cqw, 28px);
    padding: 0 16px;
    height: clamp(31px, 6.5cqw, 36px);
    border-radius: var(--radius-pill);
    border: 1px solid rgb(255 255 255 / 60%);
    background-color: rgb(255 255 255 / 55%);
    color: #0a2957;
    font-size: clamp(12px, 2.5cqw, 14px);
    font-weight: 600;
    transition:
      color var(--duration-fast) ease,
      background-color var(--duration-fast) ease;
  }

  &--drama &__cta {
    border-color: transparent;
    background-color: #092456;
    color: #fff;
  }

  &:is(:hover, :focus-visible) &__cta {
    background-color: var(--color-primary-hover);
    border-color: transparent;
    color: var(--color-primary-contrast);
  }

  &__arrow {
    transition: transform var(--duration-fast) ease;
  }

  &:is(:hover, :focus-visible) {
    .entry-card__bg {
      transform: scale(1.025);
    }

    .entry-card__arrow {
      transform: translateX(3px);
    }
  }

  /* 窄卡片的插画等比贴底，保留同人改编的两份稿件。 */
  @container (max-width: 385px) {
    &__bg {
      top: auto;
      width: 104%;
      aspect-ratio: 2.3;
      mask-image: linear-gradient(transparent, #000 20%), linear-gradient(90deg, transparent 35%, #000 51%);
      mask-composite: intersect;
    }
  }

  @container (max-width: 340px) {
    &__title {
      font-size: 17px;
    }

    &__desc {
      white-space: pre-line;
    }

    &__cta {
      margin-top: 16px;
      padding: 0 12px;
    }
  }

  @media (prefers-reduced-motion: reduce) {
    &__bg,
    &__cta,
    &__arrow {
      transition: none;
    }
  }
}

/* ==================== 本地作品与空态 ==================== */
.projects-section,
.empty-workspace {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.projects-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
  padding-top: 8px;

  &--empty {
    padding-top: 6px;
  }

  &__right {
    display: inline-flex;
    align-items: center;
    gap: 12px;
    flex-wrap: wrap;
  }

  &__heading {
    display: inline-flex;
    align-items: center;
    gap: 8px;
  }

  &__title {
    font-size: 16px;
    font-weight: 600;
    color: var(--text-primary);
  }

  &__search {
    width: clamp(160px, 20vw, 216px);
  }
}

.project-grid {
  row-gap: 26px;
}

.project-card {
  position: relative;
  min-width: 0;
  border-radius: var(--radius-xl);
  background-color: var(--bg-sidebar);

  &__link {
    display: block;
    padding: 10px 10px 14px;
    border-radius: inherit;

    &:is(:hover, :focus-visible) h2 {
      color: var(--color-primary);
    }
  }

  &__type,
  &__delete {
    position: absolute;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    color: #fff;
    background: rgb(8 13 23 / 55%);
    backdrop-filter: blur(12px);
    box-shadow: inset 0 0 0 1px rgb(255 255 255 / 12%);
  }

  &__type {
    top: 10px;
    left: 10px;
    gap: 5px;
    padding: 0 9px;
    height: 25px;
    border-radius: var(--radius-sm);
    font-size: var(--font-size-sm);
    font-weight: 500;
  }

  &__delete {
    top: 20px;
    right: 20px;
    width: 28px;
    height: 28px;
    border-radius: var(--radius-pill);
    transition: opacity var(--duration-fast) ease;
    &:hover {
      background: var(--status-danger-solid);
    }
  }

  @media (hover: hover) {
    &:not(:hover, :focus-within) &__delete {
      opacity: 0;
      pointer-events: none;
    }
  }

  &__heading,
  &__meta {
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 0 4px;
  }

  &__heading {
    margin-top: 10px;

    h2 {
      font-size: var(--font-size-lg);
      font-weight: 600;
      overflow: hidden;
      white-space: nowrap;
      text-overflow: ellipsis;
      transition: color var(--duration-fast) ease;
    }
  }

  &__meta {
    justify-content: space-between;
    margin-top: 4px;
    color: var(--text-secondary);
    font-size: var(--font-size-sm);
    flex-wrap: wrap;
    row-gap: 2px;
  }
}

.search-empty {
  border-radius: var(--radius-xl);
  background-color: var(--bg-surface);
  border: 1px solid var(--border-subtle);
}

/* ==================== 状态 2：与三卡同色系的清透极光大创建按钮 + 开放式悬浮磨砂玻璃科技空态 ==================== */
.aurora-create-btn {
  position: relative;
  width: 100%;
  height: 108px;
  border: none;
  border-radius: var(--radius-xl);
  background:
    radial-gradient(ellipse 52% 160% at 14% 72%, rgb(45 212 191 / 52%) 0%, transparent 72%),
    radial-gradient(ellipse 56% 165% at 52% 10%, rgb(56 189 248 / 56%) 0%, transparent 74%),
    radial-gradient(ellipse 50% 155% at 88% 76%, rgb(129 140 248 / 48%) 0%, transparent 74%),
    linear-gradient(96deg, #10353f 0%, #143559 52%, #242b5c 100%);
  box-shadow: none;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 7px;
  overflow: hidden;
  transition:
    filter var(--duration-fast) ease,
    transform var(--duration-normal) var(--ease-out);

  &:hover {
    filter: brightness(1.07);
    transform: translateY(-1px);

    .aurora-create-btn__sheen {
      transform: translateX(130%);
    }
  }

  &__sheen {
    position: absolute;
    inset: 0;
    width: 45%;
    background: linear-gradient(105deg, transparent 0%, rgb(255 255 255 / 14%) 50%, transparent 100%);
    transform: translateX(-140%);
    transition: transform 620ms var(--ease-out);
    pointer-events: none;
  }

  &__main {
    position: relative;
    z-index: 1;
    display: inline-flex;
    align-items: center;
    gap: 10px;

    strong {
      font-size: 18px;
      font-weight: 600;
      letter-spacing: 0.01em;
      color: #ffffff;
    }
  }

  &__plus {
    width: 24px;
    height: 24px;
    border-radius: 6px;
    background-color: #ffffff;
    color: #092456;
    display: grid;
    place-items: center;
    box-shadow: 0 2px 10px rgb(0 0 0 / 22%);
  }

  &__sub {
    position: relative;
    z-index: 1;
    font-size: var(--font-size-xs);
    color: rgb(255 255 255 / 80%);
  }
}

@media (prefers-reduced-motion: reduce) {
  .aurora-create-btn__sheen {
    transition: none;
  }
}
</style>
