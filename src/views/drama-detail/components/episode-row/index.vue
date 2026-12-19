<template>
  <li class="episode-row" :class="{ 'episode-row--playing': playing }">
    <button
      v-if="props.track"
      class="episode-row__play"
      type="button"
      :aria-label="(playing ? '暂停试听' : '试听') + props.episode.title"
      :title="playing ? '暂停试听' : '试听本集（模拟）'"
      @click="player.playTrack(props.track)"
    >
      <span class="episode-row__number u-tabular">
        <template v-if="number">{{ number }}</template>
        <base-icon v-else icon="AudioWaveform" :size="16" aria-hidden="true" />
      </span>
      <base-icon
        class="episode-row__play-icon"
        :icon="playing ? 'Pause' : 'Play'"
        :size="15"
        fill="currentColor"
        aria-hidden="true"
      />
    </button>
    <span v-else class="episode-row__index u-tabular">
      <template v-if="number">{{ number }}</template>
      <base-icon v-else icon="FileText" :size="16" aria-hidden="true" />
    </span>
    <div class="episode-row__main">
      <div class="episode-row__top">
        <h2 class="episode-row__title">
          <router-link class="episode-row__link" :to="target" :title="props.episode.title">{{
            episodeDisplayTitle(props.episode.title)
          }}</router-link>
        </h2>
        <span class="episode-row__status" :data-status="props.episode.status">{{
          statusLabels[props.episode.status]
        }}</span>
        <span
          v-if="props.episode.sourceChapterTitle"
          class="episode-row__source"
          :title="props.episode.sourceChapterTitle"
        >
          <base-icon icon="BookOpenText" :size="13" aria-hidden="true" />来源：{{ props.episode.sourceChapterTitle }}
        </span>
      </div>
      <div class="episode-row__sub">
        <span class="episode-row__meta u-tabular"
          >{{ props.episode.sourceText.length.toLocaleString('zh-CN') }} 字 · {{ props.episode.lineCount }} 句 ·
          {{ props.episode.updatedAt }}</span
        >
        <span v-if="props.episode.sourceText" class="episode-row__snippet">{{
          props.episode.sourceText.slice(0, 100)
        }}</span>
      </div>
    </div>
    <div class="episode-row__audio u-tabular">
      <svg
        v-if="props.track"
        class="episode-row__wave"
        viewBox="0 0 90 28"
        aria-hidden="true"
        fill="none"
        stroke="currentColor"
        stroke-width="2.5"
        stroke-linecap="round"
      >
        <path
          d="M3 13v2 M7 11v6 M11 8v12 M15 12v4 M19 9v10 M23 5v18 M27 8v12 M31 12v4 M35 10v8 M39 7v14 M43 3v22 M47 6v16 M51 10v8 M55 11v6 M59 8v12 M63 5v18 M67 9v10 M71 12v4 M75 10v8 M79 8v12 M83 12v4 M87 13v2"
        />
      </svg>
      {{ props.track ? props.episode.durationText : '--:--' }}
    </div>
    <router-link class="episode-row__action" :to="target">
      {{ props.episode.status === 'draft' ? '进入制作' : '继续制作'
      }}<base-icon icon="ArrowRight" :size="14" aria-hidden="true" />
    </router-link>
    <base-button
      class="episode-row__more"
      variant="icon"
      size="sm"
      :aria-label="props.episode.title + '更多操作'"
      :popovertarget="menuId"
    >
      <base-icon icon="Ellipsis" :size="18" aria-hidden="true" />
    </base-button>
    <div :id="menuId" ref="menu" class="episode-row__menu" popover="auto">
      <button
        v-if="props.episode.sourceChapterId"
        type="button"
        title="拉取关联小说的最新正文，覆盖本集快照"
        @click="handleResync"
      >
        <base-icon icon="RefreshCw" :size="14" />重拉章节
      </button>
      <button type="button" class="episode-row__delete" @click="handleRemove">
        <base-icon icon="Trash2" :size="14" />删除剧集
      </button>
    </div>
  </li>
</template>

<script setup lang="ts">
import { useAudioPlayer } from '@/composables';
import { episodeDisplayTitle } from '@/utils';
import type { AudioPlayerTrack, DramaEpisode } from '@/types';

/**
 * 单集展示信息和可选试听音轨
 */
interface Props {
  /**
   * 当前剧集
   */
  episode: DramaEpisode;
  /**
   * 草稿或无时长时不可试听
   */
  track?: AudioPlayerTrack;
}
const props = defineProps<Props>();

/**
 * 由详情页统一确认后再修改数据
 */
interface Emits {
  /**
   * 移除当前集
   */
  remove: [];
  /**
   * 拉取关联小说指定章节
   */
  resync: [chapterId: string];
}
const emits = defineEmits<Emits>();
const player = useAudioPlayer();
const menuId = useId();
const menu = useTemplateRef<HTMLElement>('menu');
const statusLabels = { draft: '草稿', reviewing: '制作中', ready: '已就绪' };
const number = computed(() =>
  /^第\s*\d+\s*集$/u.test(props.episode.title) ? '' : String(props.episode.index).padStart(2, '0')
);
const playing = computed(() => props.track && player.isTrackPlaying(props.track.id));
const target = computed(() => ({
  name: 'episode',
  params: { dramaId: props.episode.dramaId, episodeId: props.episode.id },
}));

const handleResync = (): void => {
  menu.value?.hidePopover();
  if (props.episode.sourceChapterId) emits('resync', props.episode.sourceChapterId);
};

const handleRemove = (): void => {
  menu.value?.hidePopover();
  emits('remove');
};
</script>

<style lang="scss" src="./index.scss" scoped></style>
