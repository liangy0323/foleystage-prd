<template>
  <base-page>
    <template #header>
      <base-page-header :title="$route.meta.title" :meta="`本地共 ${isEmpty ? 0 : dramas.length} 部`">
        <template #actions>
          <base-button v-if="archives.length" variant="ghost" size="xs" @click="showingArchive = true"
            >已归档 {{ archives.length }}</base-button
          >
          <base-button
            v-if="isEmpty && (isPreviewEmpty || !archives.length)"
            variant="ghost"
            size="xs"
            @click="handleRestoreDramas"
            >恢复示例列表</base-button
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

    <base-dialog
      v-model="showingCreate"
      title="新建有声剧"
      :width="660"
      align-center
      @opened="choices?.focus()"
      @keydown.tab="keepCreateFocus"
      @closed="restoreCreateFocus"
    >
      <div ref="choices" class="drama-start" tabindex="-1">
        <button type="button" class="app-card app-card--interactive drama-start__choice" @click="chooseSource('idea')">
          <img :src="ideaArt" alt="" />
          <strong>灵感原创</strong>
          <span>从一个想法或大纲写起</span>
        </button>
        <button
          type="button"
          class="app-card app-card--interactive drama-start__choice"
          @click="chooseSource('import')"
        >
          <img :src="bookArt" alt="" />
          <strong>自带原稿</strong>
          <span>导入整本小说，或稍后逐集添加</span>
        </button>
      </div>
    </base-dialog>

    <base-dialog v-model="showingArchive" title="已归档的作品" :width="480" align-center>
      <div v-for="{ work } in archives" :key="work.id" class="drama-hub__archive">
        <strong>{{ work.title }}</strong
        ><span>{{ work.episodes.length }} 集</span>
        <base-button size="sm" @click="handleRestore(work.id)">恢复作品</base-button>
      </div>
    </base-dialog>
    <base-empty
      v-if="isEmpty"
      class="drama-hub__empty"
      title="还没有本地有声剧"
      description="带来已有原稿，或从一个灵感写下第一集。"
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
        <base-select v-model="source" class="drama-hub__filter" :options="sources" :dropdown-min-width="136">
          <template #selected="{ option }">
            <span class="drama-hub__source">
              <base-icon icon="ListFilter" :size="16" aria-hidden="true" />
              {{ option.label }}
            </span>
          </template>
        </base-select>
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
          <span class="drama-row__source">{{ drama.sourceType === 'manual' ? '自带原稿' : '灵感原创' }}</span>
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
import ideaArt from '@/assets/images/home/studio-original.svg';
import bookArt from '@/assets/images/home/studio-drama.svg';
import DramaActions from '@/components/business/drama-actions/index.vue';
import { useDramaHub } from './composables/use-drama-hub';
import { projectAvatar } from '@/utils';

const {
  dramas,
  archives,
  showingArchive,
  showingCreate,
  choices,
  keepCreateFocus,
  restoreCreateFocus,
  chooseSource,
  handleRestore,
  player,
  isPreviewEmpty,
  isEmpty,
  sources,
  source,
  keyword,
  rows,
  handleResetFilters,
  handleRestoreDramas,
  handleCreateDrama,
} = useDramaHub();
</script>

<style lang="scss" src="./index.scss" scoped></style>
