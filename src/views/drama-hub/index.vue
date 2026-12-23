<template>
  <base-page>
    <template #header>
      <base-page-header :title="$route.meta.title" :meta="`本地共 ${isEmpty ? 0 : dramas.length} 部`">
        <template #actions>
          <base-button v-if="isPreviewEmpty" variant="ghost" size="xs" @click="isPreviewEmpty = false"
            >返回列表</base-button
          >
          <template v-if="!isEmpty">
            <base-button variant="ghost" size="xs" @click="isPreviewEmpty = true">预览空态</base-button>
            <base-button variant="primary" size="sm" @click="handleCreateDrama">
              <base-icon icon="Plus" :size="15" aria-hidden="true" />新建有声剧
            </base-button>
          </template>
        </template>
      </base-page-header>
    </template>

    <base-empty
      v-if="isEmpty"
      class="drama-hub__empty"
      title="还没有本地有声剧"
      description="导入小说或剧本，开始制作第一集。"
    >
      <base-button variant="primary" @click="handleCreateDrama">
        <base-icon icon="Plus" :size="15" aria-hidden="true" />新建有声剧
      </base-button>
    </base-empty>

    <section v-else class="drama-hub" aria-label="本地有声剧">
      <div class="drama-hub__tools">
        <base-input
          v-model="keyword"
          type="search"
          clearable
          aria-label="搜索有声剧"
          placeholder="搜索剧名、剧集或简介"
        >
          <template #prefix><base-icon icon="Search" :size="15" aria-hidden="true" /></template>
        </base-input>
      </div>

      <base-empty v-if="!rows.length" class="drama-hub__empty" size="sm" title="没有找到匹配的有声剧">
        <base-button variant="secondary" size="sm" @click="handleResetFilters">查看全部有声剧</base-button>
      </base-empty>
      <ul v-else class="drama-hub__list">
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
              <span class="drama-row__episode" :title="episode?.title">{{
                episode?.title || (drama.episodes.length ? '共 ' + drama.episodes.length + ' 集' : '尚未创建剧集')
              }}</span>
              <span v-if="episode && episode.durationText !== '00:00'">{{ episode.durationText }}</span>
              <span>{{ drama.characters.length }} 个角色</span>
              <span>{{ drama.updatedAt }}</span>
            </div>
          </div>
          <router-link
            class="drama-row__action"
            :to="episode ? { name: 'episode', params: { dramaId: drama.id, episodeId: episode.id } } : detail"
          >
            {{ episode ? '继续制作' : '进入作品' }}<base-icon icon="ArrowRight" :size="14" aria-hidden="true" />
          </router-link>
          <drama-actions :drama="drama" />
        </li>
      </ul>
    </section>
  </base-page>
</template>

<script setup lang="ts">
import DramaActions from '@/components/business/drama-actions/index.vue';
import { useDramaHub } from './composables/use-drama-hub';
import { projectAvatar } from '@/utils';

const { dramas, player, isPreviewEmpty, isEmpty, keyword, rows, handleResetFilters, handleCreateDrama } = useDramaHub();
</script>

<style lang="scss" src="./index.scss" scoped></style>
