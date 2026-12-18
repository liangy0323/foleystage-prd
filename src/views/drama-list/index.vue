<template>
  <base-page>
    <template #header>
      <base-page-header
        :title="$route.meta.title"
        :meta="`本地共 ${previewEmpty ? 0 : appStore.dramas.length + appStore.novels.length} 部作品`"
      >
        <template #actions>
          <base-button v-if="hasProjects" variant="ghost" size="xs" @click="previewEmpty = !previewEmpty">
            {{ previewEmpty ? '恢复示例项目' : '预览空态' }}
          </base-button>
        </template>
      </base-page-header>
    </template>

    <div class="home-stage">
      <!-- 顶部 3 个创作入口（直达各自新建流程） -->
      <section class="entry-grid" aria-label="核心创作入口">
        <article
          v-for="card in entryCards"
          :key="card.id"
          role="button"
          tabindex="0"
          class="entry-card"
          @click="handleCardAction(card.id)"
          @keydown.enter.prevent="handleCardAction(card.id)"
          @keydown.space.prevent="handleCardAction(card.id)"
        >
          <img class="entry-card__art" :src="card.art" alt="" draggable="false" />

          <div class="entry-card__content">
            <h2 class="entry-card__title">{{ card.title }}</h2>
            <p class="entry-card__desc">{{ card.desc }}</p>
            <span class="entry-card__cta">
              <span>{{ card.cta }}</span>
              <base-icon icon="ArrowUpRight" :size="14" aria-hidden="true" />
            </span>
          </div>
        </article>
      </section>

      <section v-if="recent.length && !previewEmpty" class="home-section" aria-label="最近创作">
        <h2>最近创作</h2>
        <div class="recent-grid">
          <article v-for="item in recent" :key="item.id" class="recent-card">
            <router-link :to="item.route" class="recent-card__main">
              <base-poster class="recent-card__cover" :src="item.coverUrl" :fallback="projectAvatar(item.id)" />
              <div class="recent-card__info">
                <div class="recent-card__title">
                  <strong :title="item.title">{{ item.title }}</strong>
                  <span class="recent-card__kind" :class="'recent-card__kind--' + item.type">{{ item.kind }}</span>
                </div>
                <div class="recent-card__meta">
                  <span :title="item.latestUnit">{{ item.latestUnit }}</span>
                  <span>{{ item.updatedAt }}</span>
                </div>
              </div>
            </router-link>
            <router-link
              class="recent-card__continue"
              :to="item.quickRoute"
              :aria-label="item.quickLabel + '《' + item.title + '》'"
            >
              {{ item.quickLabel }}
              <base-icon icon="ArrowRight" :size="15" aria-hidden="true" />
            </router-link>
          </article>
        </div>
      </section>

      <section class="home-section" aria-label="工作室概况">
        <h2>工作室概况</h2>
        <div class="studio">
          <div class="studio__stats">
            <router-link v-for="item in totals" :key="item.name" class="studio__stat" :to="{ name: item.name }">
              <img class="studio__icon" :src="item.art" alt="" draggable="false" />
              <span class="studio__label">{{ item.label }}</span>
              <span class="studio__count u-tabular">
                <strong>{{ previewEmpty ? 0 : item.value }}</strong
                >{{ item.unit }}
              </span>
              <base-icon icon="ArrowUpRight" :size="15" class="studio__arrow" aria-hidden="true" />
            </router-link>
          </div>
          <div class="studio__activity">
            <creation-heatmap :demo="hasProjects && !previewEmpty" :preview-empty="previewEmpty" />
          </div>
        </div>
      </section>
    </div>
  </base-page>
</template>

<script setup lang="ts">
import type { RouteLocationRaw } from 'vue-router';

import dramaArt from '@/assets/images/home/studio-drama.svg';
import originalArt from '@/assets/images/home/studio-original.svg';
import remixArt from '@/assets/images/home/studio-remix.svg';
import { useAppStore } from '@/stores/app';
import { projectAvatar, studioAvatars } from '@/utils/builtin-avatars';

import CreationHeatmap from './components/creation-heatmap.vue';

type EntryCardId = 'drama' | 'novel-original' | 'novel-remix';

interface EntryCardItem {
  id: EntryCardId;
  art: string;
  title: string;
  desc: string;
  cta: string;
}

interface RecentWorkCard {
  id: string;
  type: 'drama' | 'novel';
  kind: string;
  title: string;
  coverUrl?: string;
  updatedAt: string;
  latestUnit: string;
  route: RouteLocationRaw;
  quickRoute: RouteLocationRaw;
  quickLabel: string;
}

const router = useRouter();
const appStore = useAppStore();

const previewEmpty = ref(false);
const hasProjects = computed(() => Boolean(appStore.dramas.length || appStore.novels.length));

function latest<T extends { id: string }>(items: T[]): T | undefined {
  return items.reduce<T | undefined>((previous, item) => {
    if (!previous || (appStore.lastEdit[item.id] ?? 0) > (appStore.lastEdit[previous.id] ?? 0)) return item;
    return previous;
  }, undefined);
}

const recent = computed<RecentWorkCard[]>(() => {
  const novel = latest(appStore.novels);
  const drama = latest(appStore.dramas);
  const items: RecentWorkCard[] = [];

  if (drama) {
    const latestEp = drama.episodes.find((ep) => ep.id === appStore.lastEditedUnit[drama.id]) ?? drama.episodes.at(-1);
    items.push({
      id: drama.id,
      type: 'drama',
      kind: '有声剧',
      title: drama.title,
      coverUrl: drama.coverUrl,
      updatedAt: drama.updatedAt,
      latestUnit: latestEp ? latestEp.title : '暂无单集',
      route: { name: 'drama-detail', params: { dramaId: drama.id } },
      quickRoute: latestEp
        ? { name: 'episode', params: { dramaId: drama.id, episodeId: latestEp.id } }
        : { name: 'drama-detail', params: { dramaId: drama.id } },
      quickLabel: latestEp ? '继续制作' : '进入剧目',
    });
  }

  if (novel) {
    const latestChapter =
      novel.chapters.find((chapter) => chapter.id === appStore.lastEditedUnit[novel.id]) ?? novel.chapters.at(-1);
    const editorRoute = { name: 'novel-editor', params: { novelId: novel.id }, query: { chapter: latestChapter?.id } };
    items.push({
      id: novel.id,
      type: 'novel',
      kind: '小说',
      title: novel.title,
      coverUrl: novel.coverUrl,
      updatedAt: novel.updatedAt,
      latestUnit: latestChapter ? latestChapter.title : '暂未新建章节',
      route: editorRoute,
      quickRoute: editorRoute,
      quickLabel: '继续写作',
    });
  }

  return items.sort((a, b) => (appStore.lastEdit[b.id] ?? 0) - (appStore.lastEdit[a.id] ?? 0));
});

const totals = computed(
  () =>
    [
      { name: 'novels', art: studioAvatars.novel, label: '累计创作小说', value: appStore.createdNovels, unit: '本' },
      { name: 'dramas', art: studioAvatars.drama, label: '累计创作有声剧', value: appStore.createdDramas, unit: '部' },
      {
        name: 'voice-clone',
        art: studioAvatars.voice,
        label: '我的个人音色',
        value: appStore.voiceActors.filter((actor) => actor.source === 'clone').length,
        unit: '个',
      },
    ] as const
);

const entryCards: readonly EntryCardItem[] = [
  {
    id: 'drama',
    art: dramaArt,
    title: '有声剧制作',
    desc: '给角色配音，为场景拟音',
    cta: '开始制作',
  },
  {
    id: 'novel-original',
    art: originalArt,
    title: 'AI 原创小说',
    desc: '从一句灵感，写出第一章',
    cta: '开始创作',
  },
  {
    id: 'novel-remix',
    art: remixArt,
    title: 'AI 小说同人改编',
    desc: '沿用原作，改写人物命运',
    cta: '开始改编',
  },
];

const handleCardAction = (cardId: EntryCardId): void => {
  if (cardId === 'drama') {
    void router.push({ name: 'drama-create' });
    return;
  }
  void router.push({
    name: 'novels',
    query: { create: cardId === 'novel-original' ? 'original' : 'remix' },
  });
};
</script>

<style lang="scss" scoped>
.home-stage {
  container-type: inline-size;
  display: flex;
  flex-direction: column;
  width: 100%;
  padding: 12px clamp(0px, 3vw - 32px, 20px) 8px;
  gap: clamp(24px, 3vh, 32px);
}

.entry-grid {
  display: grid;
  gap: 16px;
  grid-template-columns: repeat(3, minmax(0, 1fr));

  @container (max-width: 725px) {
    grid-template-columns: 1fr;
  }
}

.entry-card {
  container-type: inline-size;
  display: flex;
  align-items: center;
  overflow: hidden;
  border-radius: 16px;
  border: 1px solid var(--border-default);
  background-color: #5b5e6d1a;
  color: var(--text-primary);
  cursor: pointer;
  transition:
    border-color var(--duration-fast) ease,
    background-color var(--duration-fast) ease;

  &__art {
    width: 40%;
    max-height: 180px;
    object-fit: contain;
    margin-left: 2%;
    transition: transform var(--duration-layout) var(--ease-out);
  }

  &__content {
    display: flex;
    flex: 1;
    flex-direction: column;
    margin: 0 4% 0 3%;
    min-height: clamp(166px, 37cqw, 194px);
    padding: clamp(20px, 5cqw, 28px) 0 clamp(16px, 4cqw, 24px);
  }

  &__title {
    font-size: clamp(17px, 4.2cqw, 21px);
    font-weight: 700;
    line-height: 1.35;
  }

  &__desc {
    margin: 8px 0;
    font-size: clamp(12px, 2.85cqw, 14px);
    line-height: 1.55;
    color: #cacace;
  }

  &__cta {
    display: inline-flex;
    align-self: flex-end;
    align-items: center;
    gap: 6px;
    margin-top: auto;
    padding: 0 14px;
    height: clamp(30px, 7cqw, 34px);
    border-radius: var(--radius-pill);
    border: 1px solid rgb(255 255 255 / 56%);
    font-size: clamp(12px, 2.35cqw, 13px);
    font-weight: 600;
    color: #ffffff;
    transition:
      color var(--duration-fast) ease,
      border-color var(--duration-fast) ease,
      background-color var(--duration-fast) ease;
  }

  &:is(:hover, :focus-visible) {
    border-color: var(--color-primary-border);
    background-color: var(--bg-panel);

    .entry-card__cta {
      color: var(--color-primary);
      border-color: var(--color-primary-border);
      background-color: var(--color-primary-soft);
    }

    @media (prefers-reduced-motion: no-preference) {
      .entry-card__art {
        transform: scale(1.025);
      }
    }
  }

  @container (max-width: 430px) {
    &__art {
      width: 42%;
    }

    &__content {
      margin: 0 3.5% 0 2.5%;
    }
  }
  @container (max-width: 296px) {
    &__art {
      width: 38%;
    }
    &__title {
      font-size: var(--font-size-lg);
    }
    &__desc {
      max-width: 8em;
      text-wrap: balance;
      word-break: keep-all;
    }
  }
}

.home-section {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 14px;
  h2 {
    font-size: var(--font-size-lg);
    font-weight: 600;
    color: var(--text-primary);
  }
}

.recent-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;
  @container (max-width: 725px) {
    grid-template-columns: 1fr;
  }
}

.recent-card,
.studio__stats,
.studio__activity {
  background-color: var(--bg-surface);
  border: 1px solid var(--border-subtle);
  border-radius: 16px;
}

.recent-card {
  display: flex;
  align-items: center;
  min-width: 0;
  container-type: inline-size;
  transition:
    border-color var(--duration-fast),
    background-color var(--duration-fast);

  &:hover,
  &:focus-within {
    border-color: var(--color-primary-border);
    background-color: var(--bg-panel);
  }

  &__main {
    display: flex;
    flex: 1;
    min-width: 0;
    align-items: center;
    gap: clamp(14px, 3cqw, 22px);
    padding: clamp(14px, 2.75cqw, 20px);
    border-radius: inherit;
  }
  &__cover {
    flex: none;
    --avatar-size: clamp(52px, 12cqw, 68px);
    width: var(--avatar-size);
    height: var(--avatar-size);
    aspect-ratio: 1;
    border-radius: var(--radius-xl);
  }
  &__info {
    min-width: 0;
    display: grid;
    gap: 8px;
  }
  &__title,
  &__meta {
    display: flex;
    align-items: center;
    min-width: 0;
    gap: 10px;
    white-space: nowrap;
  }
  &__title strong,
  &__meta span:first-child {
    overflow: hidden;
    text-overflow: ellipsis;
  }
  &__title strong {
    font-size: clamp(16px, 3cqw, 18px);
    color: var(--text-primary);
    font-weight: 600;
  }
  &__kind {
    padding: 2px 7px;
    font-size: var(--font-size-xs);
    line-height: 1.5;
    border-radius: 5px;
    &--drama {
      color: #65dfce;
      background: rgba(45, 212, 191, 0.1);
    }
    &--novel {
      color: #b3c3ff;
      background: rgba(138, 162, 255, 0.14);
    }
  }
  &__meta {
    font-size: var(--font-size-md);
    color: var(--text-secondary);
    gap: 0;
    span:last-child::before {
      content: '';
      display: inline-block;
      width: 1px;
      height: 11px;
      background: var(--border-strong);
      margin: 0 11px;
      vertical-align: -1px;
    }
  }
  &__continue {
    flex: none;
    display: inline-flex;
    gap: 7px;
    align-items: center;
    margin-right: clamp(16px, 3.6cqw, 28px);
    border-radius: var(--radius-pill);
    padding: 8px 15px;
    font-size: var(--font-size-md);
    font-weight: 500;
    color: var(--text-primary);
    background: var(--bg-hover);
    transition:
      color var(--duration-fast),
      background-color var(--duration-fast);
  }
  &:hover &__continue,
  &__continue:focus-visible {
    color: var(--color-primary);
    background-color: var(--color-primary-soft);
  }

  @container (max-width: 510px) {
    &__continue {
      padding: 7px 12px;
    }
  }
  @container (max-width: 470px) {
    &__meta span:last-child {
      display: none;
    }
  }
  @container (max-width: 365px) {
    &__continue {
      background: transparent;
      padding: 0;
      font-size: var(--font-size-xs);
    }
    &__cover {
      --avatar-size: 46px;
    }
    &__kind {
      display: none;
    }
  }
}

.studio {
  --studio-padding: clamp(22px, 2cqw, 32px);
  display: grid;
  grid-template-columns: clamp(268px, 28cqw, 460px) minmax(0, 1fr);
  gap: 16px;

  &__stats,
  &__activity {
    padding: var(--studio-padding);
  }
  &__activity {
    display: grid;
    align-items: center;
    justify-content: center;
    grid-template-columns: minmax(0, 1140px);
  }
  &__stats {
    display: grid;
    grid-template-rows: repeat(3, 1fr);
    gap: 8px;
  }
  &__stat {
    display: flex;
    align-items: center;
    min-width: 0;
    gap: clamp(10px, 1.1cqw, 18px);
    color: var(--text-secondary);
    font-size: var(--font-size-base);
    transition: color var(--duration-fast);
    &:hover,
    &:focus-visible {
      color: var(--text-primary);
      .studio__arrow {
        color: var(--color-primary);
      }
      .studio__icon {
        opacity: 1;
      }
    }
  }
  &__icon {
    flex: none;
    width: 32px;
    height: 32px;
    border-radius: 4px;
    object-fit: cover;
    filter: saturate(0.7);
    opacity: 0.78;
    transition: opacity var(--duration-fast);
  }
  &__label {
    flex: 1;
  }
  &__count {
    display: flex;
    align-items: baseline;
    gap: 7px;
    font-size: var(--font-size-md);
    strong {
      font-size: clamp(22px, 1.85cqw, 28px);
      line-height: 1;
      font-weight: 600;
      color: var(--text-primary);
    }
  }
  &__arrow {
    color: var(--text-muted);
  }

  @container (max-width: 960px) {
    grid-template-columns: minmax(0, 1fr);
    &__stats {
      grid-template-rows: auto;
      grid-template-columns: repeat(3, minmax(0, 1fr));
      gap: 24px;
    }
    &__arrow {
      display: none;
    }
    &__stat {
      font-size: var(--font-size-md);
    }
  }
  @container (max-width: 705px) {
    &__stats {
      grid-template-columns: 1fr;
      gap: 12px;
    }
  }
}
@media (max-height: 800px) {
  .home-stage {
    gap: 18px;
    padding-block: 8px 0;
  }
  .home-section {
    gap: 10px;
  }
  .studio {
    --studio-padding: 18px;
  }
  .entry-card__content {
    min-height: 156px;
    padding-block: 18px;
  }
  .entry-card__art {
    max-height: 144px;
  }
  .recent-card__main {
    padding-block: 12px;
  }
}
</style>
