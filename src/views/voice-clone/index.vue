<template>
  <base-page>
    <template #header>
      <base-page-header :title="$route.meta.title" :meta="`本地共 ${isEmpty ? 0 : clonedVoices.length} 个个人音色`">
        <template #actions>
          <base-button v-if="isEmpty" variant="ghost" size="xs" @click="handleRestoreVoices">恢复示例列表</base-button>
          <template v-else>
            <base-button variant="ghost" size="xs" @click="isPreviewEmpty = true">预览空态</base-button>
            <base-button variant="primary" size="sm" @click="handleCreateVoice">
              <base-icon icon="Plus" :size="15" aria-hidden="true" />新建音色克隆
            </base-button>
          </template>
        </template>
      </base-page-header>
    </template>

    <base-empty
      v-if="isEmpty"
      class="voice-hub__empty"
      title="还没有个人克隆音色"
      description="上传 10 秒至 5 分钟的清晰纯人声即可在 MiniMax 复刻专属角色音色，参考干声与试听缓存均保存在本地"
    >
      <base-button variant="primary" @click="handleCreateVoice">
        <base-icon icon="Plus" :size="15" aria-hidden="true" />新建音色克隆
      </base-button>
    </base-empty>

    <section v-else class="voice-hub" aria-label="个人克隆音色列表">
      <div class="voice-hub__tools">
        <base-input
          v-model="keyword"
          type="search"
          clearable
          aria-label="搜索克隆音色"
          placeholder="搜索音色名称、风格描述或 Voice ID"
        >
          <template #prefix><base-icon icon="Search" :size="15" aria-hidden="true" /></template>
        </base-input>

        <base-select
          v-model="statusFilter"
          class="voice-hub__filter"
          :options="statusOptions"
          :dropdown-min-width="136"
        >
          <template #selected="{ option }">
            <span class="voice-hub__filter-label">
              <base-icon icon="ListFilter" :size="16" aria-hidden="true" />
              {{ option.label }}
            </span>
          </template>
        </base-select>

        <base-select
          v-model="genderFilter"
          class="voice-hub__gender"
          :options="genderOptions"
          :dropdown-min-width="124"
        />
      </div>

      <base-empty v-if="!rows.length" class="voice-hub__empty" size="sm" title="没有找到匹配的克隆音色">
        <base-button variant="secondary" size="sm" @click="handleResetFilters">查看全部克隆音色</base-button>
      </base-empty>

      <ul v-else class="voice-hub__list">
        <li
          v-for="{ voice, meta, status, statusLabel, boundDramaCount, track } in rows"
          :key="voice.id"
          class="voice-row"
        >
          <base-poster class="voice-row__cover" :src="meta?.coverUrl" :fallback="projectAvatar(voice.id)">
            <button
              v-if="track"
              type="button"
              class="voice-row__play"
              :aria-pressed="player.isTrackPlaying(track.id)"
              :aria-label="`试听音色「${voice.label}」`"
              :title="player.isTrackPlaying(track.id) ? '暂停试听' : '试听复刻音色'"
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

          <div class="voice-row__body">
            <button type="button" class="voice-row__title" :title="voice.label" @click="handleOpenDetail(voice)">
              {{ voice.label }}
            </button>

            <div class="voice-row__meta u-tabular">
              <span class="voice-row__style" :title="voice.style">{{ voice.style }}</span>
              <span>{{ formatVoiceGender(voice.gender) }} · {{ formatVoiceAgeGroup(voice.ageGroup) }}</span>
              <span v-if="meta">干声 {{ formatAudioDuration(meta.sourceDurationSec) }}</span>
              <span>{{ boundDramaCount > 0 ? `已用于 ${boundDramaCount} 部剧` : '未绑定剧目' }}</span>
              <span v-if="meta">{{ meta.updatedAt }}</span>
            </div>
          </div>

          <div class="voice-row__status-wrap">
            <span class="voice-row__status" :class="`voice-row__status--${status.replace('_', '-')}`">{{
              statusLabel
            }}</span>
            <button
              v-if="status === 'draft_trial'"
              type="button"
              class="voice-row__help"
              aria-label="了解试听中音色 7 天保留规则"
              title="为什么只保留 7 天？"
              @click.stop="handleOpenTrialHelp"
            >
              <base-icon icon="CircleHelp" :size="14" aria-hidden="true" />
            </button>
          </div>

          <button
            v-if="status === 'expired'"
            type="button"
            class="voice-row__action"
            @click="handleRecloneVoice(voice)"
          >
            重新复刻<base-icon icon="ArrowRight" :size="14" aria-hidden="true" />
          </button>
          <button
            v-else-if="track"
            type="button"
            class="voice-row__action"
            :aria-pressed="player.isTrackPlaying(track.id)"
            @click="player.playTrack(track)"
          >
            <base-icon :icon="player.isTrackPlaying(track.id) ? 'Pause' : 'Play'" :size="13" aria-hidden="true" />
            {{ player.isTrackPlaying(track.id) ? '暂停试听' : '试听音色' }}
          </button>

          <voice-clone-actions :voice="voice" @edit="handleOpenDetail" @reclone="handleRecloneVoice" />
        </li>
      </ul>
    </section>

    <voice-clone-detail-dialog
      v-model="isDetailOpen"
      :voice="editingVoice"
      @help-trial="handleOpenTrialHelp"
      @reclone="handleRecloneVoice"
    />

    <voice-trial-help-dialog v-model="isTrialHelpOpen" />
  </base-page>
</template>

<script setup lang="ts">
import VoiceTrialHelpDialog from '@/components/business/voice-trial-help-dialog/index.vue';
import VoiceCloneActions from './components/voice-clone-actions/index.vue';
import VoiceCloneDetailDialog from './components/voice-clone-detail-dialog/index.vue';
import { useVoiceCloneList } from './composables/use-voice-clone-list';
import { formatAudioDuration, formatVoiceAgeGroup, formatVoiceGender, projectAvatar } from '@/utils';

const {
  clonedVoices,
  player,
  isPreviewEmpty,
  isEmpty,
  statusOptions,
  statusFilter,
  genderOptions,
  genderFilter,
  keyword,
  rows,
  editingVoice,
  isDetailOpen,
  isTrialHelpOpen,
  handleResetFilters,
  handleRestoreVoices,
  handleCreateVoice,
  handleOpenDetail,
  handleOpenTrialHelp,
  handleRecloneVoice,
} = useVoiceCloneList();
</script>

<style lang="scss" src="./index.scss" scoped></style>
