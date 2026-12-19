<template>
  <base-page>
    <template #header>
      <base-page-header
        :title="$route.meta.title"
        :meta="`本地共 ${isPreviewEmpty ? 0 : dramas.length + novels.length} 部作品`"
      >
        <template #actions>
          <base-button variant="ghost" size="xs" class="home-env-btn" @click="handleOpenStartupCheck">
            <base-icon icon="ShieldCheck" :size="13" aria-hidden="true" />
            <span>环境检测</span>
            <span v-if="missingCheckCount > 0" class="home-env-btn__dot" aria-hidden="true" />
          </base-button>
          <base-button v-if="hasProjects" variant="ghost" size="xs" @click="isPreviewEmpty = !isPreviewEmpty">
            {{ isPreviewEmpty ? '恢复示例项目' : '预览空态' }}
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

      <section v-if="recent.length && !isPreviewEmpty" class="home-section" aria-label="最近创作">
        <h2 class="home-section__title">最近创作</h2>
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
        <h2 class="home-section__title">工作室概况</h2>
        <div class="studio-overview">
          <div class="studio-overview__stats">
            <router-link
              v-for="item in totals"
              :key="item.name"
              class="studio-overview__stat"
              :to="{ name: item.name }"
            >
              <img class="studio-overview__icon" :src="item.art" alt="" draggable="false" />
              <span class="studio-overview__label">{{ item.label }}</span>
              <span class="studio-overview__count u-tabular">
                <strong>{{ isPreviewEmpty ? 0 : item.value }}</strong
                >{{ item.unit }}
              </span>
              <base-icon icon="ArrowUpRight" :size="15" class="studio-overview__arrow" aria-hidden="true" />
            </router-link>
          </div>
          <div class="studio-overview__activity">
            <creation-heatmap :demo="hasProjects && !isPreviewEmpty" :preview-empty="isPreviewEmpty" />
          </div>
        </div>
      </section>
    </div>
  </base-page>
</template>

<script setup lang="ts">
import CreationHeatmap from './components/creation-heatmap/index.vue';
import { useDramaList } from './composables/use-drama-list';
import { useSettingsStore } from '@/stores';
import { projectAvatar } from '@/utils';

const { dramas, novels, isPreviewEmpty, hasProjects, recent, totals, entryCards, handleCardAction } = useDramaList();
const settingsStore = useSettingsStore();
const { missingCheckCount } = storeToRefs(settingsStore);
const { openStartupCheck: handleOpenStartupCheck } = settingsStore;
</script>

<style lang="scss" src="./index.scss" scoped></style>
