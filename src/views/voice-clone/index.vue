<template>
  <base-page>
    <template #header>
      <base-page-header
        :title="$route.meta.title"
        :meta="`个人音色 ${isPreviewEmpty ? 0 : personalVoiceCount} 个 · 内置系统音色 ${presetVoices.length} 个`"
      >
        <template #actions>
          <base-button v-if="isEmpty" variant="ghost" size="xs" @click="handleRestoreVoices">恢复示例列表</base-button>
          <template v-else>
            <base-button variant="ghost" size="xs" @click="isPreviewEmpty = true">预览空态</base-button>
            <base-button v-if="activeTab === 'clone'" variant="primary" size="sm" @click="handleCreateVoice">
              <base-icon icon="Plus" :size="15" aria-hidden="true" />
              <span>新建音色克隆</span>
            </base-button>
            <base-button v-else variant="primary" size="sm" @click="handleOpenDesignDialog">
              <base-icon icon="Sparkles" :size="15" aria-hidden="true" />
              <span>新建音色设计</span>
            </base-button>
          </template>
        </template>
      </base-page-header>
    </template>

    <section class="voice-hub" aria-label="音色设计工坊">
      <!-- 统一三 Tab：我的音色 / 内置声音 / 音色克隆 -->
      <header class="voice-tabs">
        <div class="voice-tabs__list" role="tablist" aria-label="音色库分类">
          <button
            v-for="tab in tabOptions"
            :key="tab.value"
            type="button"
            role="tab"
            class="voice-tabs__item"
            :aria-selected="activeTab === tab.value"
            @click="activeTab = tab.value"
          >
            <span>{{ tab.label }}</span>
            <span class="voice-tabs__count u-tabular">{{ tab.count }}</span>
          </button>
        </div>

        <div class="voice-tabs__extra">
          <base-button v-if="activeTab === 'design'" size="xs" variant="secondary" @click="handleCreateVoice">
            <base-icon icon="Mic" :size="13" aria-hidden="true" />
            <span>去参考干声克隆</span>
          </base-button>
          <label v-else-if="activeTab === 'preset'" class="voice-tabs__preset-filter">
            <base-switch v-model="onlyChineseNaturalPreset" aria-label="仅看中文自然演播声线" />
            <span>默认优先中文自然演播（已折叠 {{ hiddenPresetCount }} 个英文/播报腔）</span>
          </label>
        </div>
      </header>

      <div v-if="activeTab === 'preset'" class="voice-preset-banner">
        <base-icon icon="ShieldCheck" :size="15" aria-hidden="true" />
        <span>
          来自 MiniMax 官方系统音色库（经零计费只读接口 <code>POST /v1/get_voice</code> 拉取），<strong
            >¥0 建角费、无 7 天过期</strong
          >，可免费试听与直接绑定角色。
        </span>
      </div>

      <base-empty
        v-if="isEmpty"
        class="voice-hub__empty"
        :title="
          activeTab === 'design'
            ? '还没有文生设计音色'
            : activeTab === 'clone'
              ? '还没有个人克隆音色'
              : '暂未拉取到内置系统音色'
        "
        :description="
          activeTab === 'design'
            ? '用自然语言描述年龄、嗓音质地与语速，通过 MiniMax voice_design 捏出专属角色声线，本地永久留存 Prompt'
            : '上传 10 秒至 5 分钟清晰纯人声即可复刻专属角色音色，参考干声与试听缓存均保存在本地'
        "
      >
        <base-button v-if="activeTab === 'clone'" variant="primary" @click="handleCreateVoice">
          <base-icon icon="Plus" :size="15" aria-hidden="true" />
          <span>新建音色克隆</span>
        </base-button>
        <base-button v-else variant="primary" @click="handleOpenDesignDialog">
          <base-icon icon="Sparkles" :size="15" aria-hidden="true" />
          <span>新建音色设计</span>
        </base-button>
      </base-empty>

      <template v-else>
        <div class="voice-hub__tools">
          <base-input
            v-model="keyword"
            type="search"
            clearable
            aria-label="搜索音色"
            :placeholder="
              activeTab === 'design'
                ? '搜索音色名称、关联小说角色、人设 Prompt 或 Voice ID'
                : activeTab === 'preset'
                  ? '搜索 MiniMax 系统音色名称、风格或 voice_id'
                  : '搜索克隆音色名称、风格描述或 Voice ID'
            "
          >
            <template #prefix><base-icon icon="Search" :size="15" aria-hidden="true" /></template>
          </base-input>

          <base-select
            v-if="activeTab !== 'preset'"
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

        <!-- Tab 1：我的音色（voice_design） -->
        <template v-if="activeTab === 'design'">
          <base-empty v-if="!designRows.length" class="voice-hub__empty" size="sm" title="没有找到匹配的设计音色">
            <base-button variant="secondary" size="sm" @click="handleResetFilters">查看全部设计音色</base-button>
          </base-empty>

          <ul v-else class="voice-hub__list">
            <li
              v-for="{ voice, meta, status, statusLabel, bindingCount, track } in designRows"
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
                <div class="voice-row__head">
                  <strong class="voice-row__name" :title="voice.label">{{ voice.label }}</strong>
                  <span v-if="meta?.linkedCharacterName" class="voice-row__link-pill">
                    {{ meta.linkedNovelTitle ? `《${meta.linkedNovelTitle}》· ` : '' }}{{ meta.linkedCharacterName }}
                  </span>
                </div>

                <div class="voice-row__meta u-tabular">
                  <span class="voice-row__style" :title="meta?.prompt || voice.style">{{
                    meta?.prompt || voice.style
                  }}</span>
                  <span>{{ formatVoiceGender(voice.gender) }} · {{ formatVoiceAgeGroup(voice.ageGroup) }}</span>
                  <span>{{ bindingCount > 0 ? `已绑 ${bindingCount} 处` : '未绑定角色' }}</span>
                  <span v-if="meta">{{ meta.updatedAt }}</span>
                </div>
              </div>

              <div class="voice-row__status-wrap">
                <span class="voice-row__status" :class="`voice-row__status--${status.replace('_', '-')}`">
                  {{ statusLabel }}
                </span>
                <button
                  v-if="status === 'draft_trial'"
                  type="button"
                  class="voice-row__help"
                  aria-label="了解 7 天保留规则"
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
                @click="handleRedesignVoice(voice)"
              >
                原 Prompt 重建<base-icon icon="RefreshCw" :size="13" aria-hidden="true" />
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

              <base-button
                size="sm"
                variant="icon"
                class="voice-row__del"
                title="删除设计音色"
                aria-label="删除设计音色"
                @click="handleDeleteDesignedVoice(voice)"
              >
                <base-icon icon="Trash2" :size="14" aria-hidden="true" />
              </base-button>
            </li>
          </ul>
        </template>

        <!-- Tab 2：内置声音（MiniMax 300+ 系统音色） -->
        <template v-else-if="activeTab === 'preset'">
          <base-empty v-if="!presetRows.length" class="voice-hub__empty" size="sm" title="没有找到匹配的内置系统音色">
            <base-button variant="secondary" size="sm" @click="handleResetFilters">显示全部内置声音</base-button>
          </base-empty>

          <ul v-else class="voice-hub__list">
            <li v-for="{ voice, track } in presetRows" :key="voice.id" class="voice-row">
              <base-poster class="voice-row__cover" :fallback="projectAvatar(voice.id)">
                <button
                  v-if="track"
                  type="button"
                  class="voice-row__play"
                  :aria-pressed="player.isTrackPlaying(track.id)"
                  :aria-label="`试听内置声音「${voice.label}」`"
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
                <div class="voice-row__head">
                  <strong class="voice-row__name" :title="voice.label">{{ voice.label }}</strong>
                  <span v-if="voice.remoteVoiceId" class="voice-row__code">{{ voice.remoteVoiceId }}</span>
                </div>

                <div class="voice-row__meta u-tabular">
                  <span class="voice-row__style" :title="voice.style">{{ voice.style }}</span>
                  <span>{{ formatVoiceGender(voice.gender) }} · {{ formatVoiceAgeGroup(voice.ageGroup) }}</span>
                  <span>{{
                    voice.language === 'en' ? '英文' : voice.voiceCategory === 'broadcast' ? '播报腔' : '中文自然演播'
                  }}</span>
                </div>
              </div>

              <div class="voice-row__status-wrap">
                <span class="voice-row__status voice-row__status--activated">¥0 · 永久可用</span>
              </div>

              <button
                v-if="track"
                type="button"
                class="voice-row__action"
                :aria-pressed="player.isTrackPlaying(track.id)"
                @click="player.playTrack(track)"
              >
                <base-icon :icon="player.isTrackPlaying(track.id) ? 'Pause' : 'Play'" :size="13" aria-hidden="true" />
                {{ player.isTrackPlaying(track.id) ? '暂停试听' : '试听音色' }}
              </button>
            </li>
          </ul>
        </template>

        <!-- Tab 3：音色克隆（完整沿用现有实现） -->
        <template v-else>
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
        </template>
      </template>
    </section>

    <voice-design-dialog v-model="isDesignDialogOpen" />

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
import VoiceDesignDialog from '@/components/business/voice-design-dialog/index.vue';
import VoiceTrialHelpDialog from '@/components/business/voice-trial-help-dialog/index.vue';
import VoiceCloneActions from './components/voice-clone-actions/index.vue';
import VoiceCloneDetailDialog from './components/voice-clone-detail-dialog/index.vue';
import { useVoiceCloneList } from './composables/use-voice-clone-list';
import { formatAudioDuration, formatVoiceAgeGroup, formatVoiceGender, projectAvatar } from '@/utils';

const {
  activeTab,
  tabOptions,
  personalVoiceCount,
  presetVoices,
  player,
  isPreviewEmpty,
  isEmpty,
  statusOptions,
  statusFilter,
  genderOptions,
  genderFilter,
  onlyChineseNaturalPreset,
  hiddenPresetCount,
  keyword,
  designRows,
  presetRows,
  rows,
  editingVoice,
  isDetailOpen,
  isTrialHelpOpen,
  isDesignDialogOpen,
  handleResetFilters,
  handleRestoreVoices,
  handleOpenDesignDialog,
  handleCreateVoice,
  handleOpenDetail,
  handleOpenTrialHelp,
  handleRedesignVoice,
  handleDeleteDesignedVoice,
  handleRecloneVoice,
} = useVoiceCloneList();
</script>

<style lang="scss" src="./index.scss" scoped></style>
