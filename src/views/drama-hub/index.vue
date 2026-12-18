<template>
  <base-page>
    <template #header>
      <base-page-header :title="$route.meta.title" :meta="`本地共 ${empty ? 0 : appStore.dramas.length} 部`">
        <template #actions>
          <base-button v-if="empty" variant="ghost" size="xs" @click="restoreDramas">恢复示例列表</base-button>
          <template v-else>
            <base-button variant="ghost" size="xs" @click="previewEmpty = true">预览空态</base-button>
            <base-button variant="primary" size="sm" @click="createDrama">
              <base-icon icon="Plus" :size="15" aria-hidden="true" />新建有声剧
            </base-button>
          </template>
        </template>
      </base-page-header>
    </template>

    <base-empty
      v-if="empty"
      class="dramas-empty"
      title="还没有本地有声剧"
      description="新建一部有声剧开始创作，工程与音频资产均保存在本地"
    >
      <base-button variant="primary" @click="createDrama">
        <base-icon icon="Plus" :size="15" aria-hidden="true" />新建有声剧
      </base-button>
    </base-empty>

    <section v-else class="dramas" aria-label="本地有声剧">
      <div class="dramas__tools">
        <base-input
          v-model="keyword"
          type="search"
          clearable
          aria-label="搜索有声剧"
          placeholder="搜索剧名、剧集或简介"
        >
          <template #prefix><base-icon icon="Search" :size="15" aria-hidden="true" /></template>
        </base-input>
        <base-select v-model="source" class="dramas__filter" :options="sources" :dropdown-min-width="136">
          <template #selected="{ option }">
            <span class="dramas__source">
              <base-icon icon="ListFilter" :size="16" aria-hidden="true" />
              {{ option.label }}
            </span>
          </template>
        </base-select>
      </div>

      <base-empty v-if="!rows.length" class="dramas-empty" size="sm" title="没有找到匹配的有声剧">
        <base-button variant="secondary" size="sm" @click="resetFilters">查看全部有声剧</base-button>
      </base-empty>
      <ul v-else class="dramas__list">
        <li v-for="{ drama, episode, track, detail } in rows" :key="drama.id" class="drama-row">
          <base-poster class="drama-row__cover" :src="drama.coverUrl" :fallback="projectAvatar(drama.id)">
            <button
              v-if="track"
              type="button"
              class="drama-row__play"
              :aria-pressed="player.isTrackPlaying(track.id)"
              :aria-label="`试听《${drama.title}》${episode?.title}`"
              :title="player.isTrackPlaying(track.id) ? '暂停试听' : '试听本集（模拟）'"
              @click="player.playTrack(track)"
            >
              <base-icon
                :icon="player.isTrackPlaying(track.id) ? 'Pause' : 'Play'"
                :size="20"
                fill="currentColor"
                aria-hidden="true"
              />
            </button>
          </base-poster>
          <div class="drama-row__body">
            <router-link class="drama-row__title" :to="detail" :title="drama.title">{{ drama.title }}</router-link>
            <div class="drama-row__meta u-tabular">
              <span class="drama-row__episode" :title="episode?.title">{{ episode?.title || '尚未创建剧集' }}</span>
              <span v-if="episode && episode.durationText !== '00:00'">{{ episode.durationText }}</span>
              <span>{{ drama.characters.length }} 个角色</span>
              <span>{{ drama.updatedAt }}</span>
            </div>
          </div>
          <span class="drama-row__source">{{ drama.sourceType === 'novel' ? '关联小说' : '自带文案' }}</span>
          <router-link
            class="drama-row__action"
            :to="episode ? { name: 'episode', params: { dramaId: drama.id, episodeId: episode.id } } : detail"
          >
            {{ episode ? '继续制作' : '进入剧目' }}<base-icon icon="ArrowRight" :size="14" aria-hidden="true" />
          </router-link>
          <drama-actions :drama="drama" />
        </li>
      </ul>
    </section>
  </base-page>
</template>

<script setup lang="ts">
import { useAudioPlayer } from '@/composables';
import { useAppStore } from '@/stores/app';
import { projectAvatar } from '@/utils/builtin-avatars';

import DramaActions from './components/drama-actions.vue';

const appStore = useAppStore();
const router = useRouter();
const player = useAudioPlayer();
const previewEmpty = ref(false);
const empty = computed(() => previewEmpty.value || !appStore.dramas.length);
const sources = [
  { value: 'all', label: '全部来源' },
  { value: 'novel', label: '关联小说' },
  { value: 'manual', label: '自带文案' },
];
const source = ref('all');
const keyword = ref('');

const rows = computed(() => {
  const query = keyword.value.trim().toLowerCase();
  return appStore.dramas
    .filter((drama) => source.value === 'all' || drama.sourceType === source.value)
    .filter(
      (drama) =>
        !query ||
        [drama.title, drama.description, ...drama.episodes.map((ep) => ep.title)].some((text) =>
          text.toLowerCase().includes(query)
        )
    )
    .map((drama) => {
      const episode = drama.episodes.find((ep) => ep.id === appStore.lastEditedUnit[drama.id]) ?? drama.episodes.at(-1);
      const duration = episode?.durationText.split(':').reduce((seconds, part) => seconds * 60 + Number(part), 0) ?? 0;
      const track =
        episode && episode.status !== 'draft' && duration > 0
          ? {
              id: 'drama-preview-' + episode.id,
              title: drama.title,
              subtitle: episode.title,
              badge: '模拟试听',
              coverUrl: drama.coverUrl || projectAvatar(drama.id),
              duration,
            }
          : undefined;
      return { drama, episode, track, detail: { name: 'drama-detail', params: { dramaId: drama.id } } };
    })
    .sort((a, b) => (appStore.lastEdit[b.drama.id] ?? 0) - (appStore.lastEdit[a.drama.id] ?? 0));
});

const resetFilters = () => {
  keyword.value = '';
  source.value = 'all';
};

const restoreDramas = () => {
  if (!appStore.dramas.length) appStore.restoreSampleProjects();
  resetFilters();
  previewEmpty.value = false;
};

const createDrama = () => router.push({ name: 'drama-create' });
</script>

<style lang="scss" src="./index.scss" scoped></style>
