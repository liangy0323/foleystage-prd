<template>
  <base-page>
    <template #header>
      <base-page-header
        :title="drama?.title ?? '有声剧详情'"
        :meta="pageMeta"
        back-label="返回有声剧列表"
        @back="router.push({ name: 'dramas' })"
      />
    </template>

    <div class="drama-detail">
      <div v-if="!drama" class="drama-detail__missing">
        <base-empty title="未找到该有声剧" description="该剧目可能已被移除或链接无效">
          <base-button variant="secondary" @click="router.push({ name: 'dramas' })">返回有声剧列表</base-button>
        </base-empty>
      </div>

      <template v-else>
        <!-- 顶部剧目概览：封面、名称、作者、详情 -->
        <section class="drama-hero" aria-label="剧目信息">
          <base-poster :src="drama.coverUrl" :alt="drama.title" class="drama-hero__poster">
            <span class="drama-hero__source">
              <base-icon
                :icon="drama.sourceType === 'novel' ? 'BookOpenText' : 'Headphones'"
                :size="13"
                aria-hidden="true"
              />
              {{ drama.sourceType === 'novel' ? '关联本地小说' : '自带文案' }}
            </span>
          </base-poster>

          <div class="drama-hero__info">
            <div class="drama-hero__title-row">
              <h1 class="drama-hero__title">{{ drama.title }}</h1>
              <span v-if="drama.author" class="drama-hero__author">作者：{{ drama.author }}</span>
            </div>

            <p class="drama-hero__desc">{{ dramaSummary }}</p>

            <div class="drama-hero__meta u-tabular">
              <span>{{ drama.episodes.length }} 个章节</span>
              <span class="drama-hero__dot" aria-hidden="true">·</span>
              <span>{{ drama.characters.length }} 个角色</span>
              <span class="drama-hero__dot" aria-hidden="true">·</span>
              <span>更新于 {{ drama.updatedAt }}</span>
              <span v-if="drama.workspaceDir" class="drama-hero__dot" aria-hidden="true">·</span>
              <span v-if="drama.workspaceDir" class="drama-hero__path" :title="drama.workspaceDir">
                {{ drama.workspaceDir }}
              </span>
            </div>
          </div>

          <div class="drama-hero__actions">
            <base-button variant="primary" @click="isCreateEpisodeOpen = true">
              <base-icon icon="Plus" :size="15" :stroke-width="2.2" aria-hidden="true" />
              <span>新建章节</span>
            </base-button>
          </div>
        </section>

        <!-- 下方导航：章节列表（默认）/ 角色与配音 / 作品档案 -->
        <section class="drama-body">
          <header class="drama-bar">
            <base-segmented v-model="activeTab" :options="tabOptions" aria-label="剧目内容分区" />

            <div class="drama-bar__right">
              <base-button
                v-if="activeTab === 'episodes' && drama.episodes.length > 0"
                variant="secondary"
                size="sm"
                @click="isCreateEpisodeOpen = true"
              >
                <base-icon icon="Plus" :size="14" aria-hidden="true" />
                <span>新建章节</span>
              </base-button>
              <base-button
                v-else-if="activeTab === 'cast'"
                variant="secondary"
                size="sm"
                @click="handleAddCharacterRow"
              >
                <base-icon icon="UserPlus" :size="14" aria-hidden="true" />
                <span>添加角色</span>
              </base-button>
              <base-button
                v-else-if="activeTab === 'bible'"
                variant="primary"
                size="sm"
                :disabled="!isBibleDirty"
                @click="handleSaveBible"
              >
                <base-icon icon="Check" :size="14" aria-hidden="true" />
                <span>保存档案</span>
              </base-button>
            </div>
          </header>

          <!-- Tab 1：章节列表 -->
          <div v-if="activeTab === 'episodes'" class="episodes-pane">
            <div v-if="drama.episodes.length === 0" class="episodes-pane__empty">
              <base-empty
                title="还没有章节"
                :description="
                  drama.sourceType === 'novel'
                    ? '从关联的本地小说中挑选一章导入，即可进入单集制作页开始配音与拟音'
                    : '新建第一个章节并粘贴正文，即可进入单集制作页开始配音与拟音'
                "
              >
                <base-button variant="primary" @click="isCreateEpisodeOpen = true">
                  <base-icon icon="Plus" :size="15" :stroke-width="2.2" aria-hidden="true" />
                  <span>新建章节</span>
                </base-button>
              </base-empty>
            </div>

            <div v-else class="episode-list">
              <article v-for="ep in drama.episodes" :key="ep.id" class="episode-row" @click="handleOpenEpisode(ep.id)">
                <div class="episode-row__index u-tabular">{{ String(ep.index).padStart(2, '0') }}</div>

                <div class="episode-row__main">
                  <div class="episode-row__top">
                    <h2 class="episode-row__title">{{ ep.title }}</h2>
                    <span class="episode-row__status" :data-status="ep.status">{{
                      formatEpisodeStatus(ep.status)
                    }}</span>
                    <span v-if="ep.sourceChapterTitle" class="episode-row__source"
                      >来源：{{ ep.sourceChapterTitle }}</span
                    >
                  </div>
                  <p class="episode-row__snippet">{{ ep.sourceText || '暂未填写正文内容' }}</p>
                </div>

                <div class="episode-row__meta u-tabular">
                  <span>{{ ep.sourceText.length }} 字</span>
                  <span>{{ ep.lineCount }} 句 · {{ ep.durationText }}</span>
                  <span class="episode-row__time">{{ ep.updatedAt }}</span>
                </div>

                <div class="episode-row__actions" @click.stop>
                  <base-button
                    v-if="drama.sourceType === 'novel' && ep.sourceChapterId"
                    variant="ghost"
                    size="sm"
                    title="从关联小说重新拉取该章最新正文覆盖本集快照"
                    @click="handleResyncChapter(ep.id, ep.sourceChapterId, ep.title)"
                  >
                    <base-icon icon="RefreshCw" :size="13" aria-hidden="true" />
                    <span>重拉章节</span>
                  </base-button>
                  <base-button variant="primary" size="sm" @click="handleOpenEpisode(ep.id)">
                    <span>进入制作</span>
                    <base-icon icon="ArrowRight" :size="14" aria-hidden="true" />
                  </base-button>
                  <base-button
                    variant="icon"
                    size="sm"
                    aria-label="删除章节"
                    title="删除章节"
                    @click="handleDeleteEpisode(ep.id, ep.title)"
                  >
                    <base-icon icon="Trash2" :size="14" aria-hidden="true" />
                  </base-button>
                </div>
              </article>
            </div>
          </div>

          <!-- Tab 2：角色与配音 -->
          <div v-else-if="activeTab === 'cast'" class="cast-pane">
            <div v-if="castDrafts.length === 0" class="cast-pane__empty">
              <base-empty title="还没有配置角色" description="先添加旁白、主角等核心角色并选定配音演员">
                <base-button variant="primary" @click="handleAddCharacterRow">
                  <base-icon icon="UserPlus" :size="15" aria-hidden="true" />
                  <span>添加第一个角色</span>
                </base-button>
              </base-empty>
            </div>

            <div v-else class="cast-list">
              <article v-for="char in castDrafts" :key="char.id" class="cast-row">
                <div class="cast-row__identity">
                  <span class="cast-row__dot" :style="{ backgroundColor: char.color }" aria-hidden="true" />
                  <base-input
                    v-model="char.name"
                    size="sm"
                    class="cast-row__name"
                    placeholder="角色名称"
                    aria-label="角色名称"
                    @blur="handlePersistCast"
                  />
                  <base-select
                    v-model="char.roleType"
                    size="sm"
                    class="cast-row__role"
                    :options="roleTypeOptions"
                    aria-label="角色定位"
                    @change="handlePersistCast"
                  />
                  <base-select
                    v-model="char.gender"
                    size="sm"
                    class="cast-row__gender"
                    :options="genderOptions"
                    aria-label="角色性别"
                    @change="handlePersistCast"
                  />
                  <base-select
                    v-model="char.ageGroup"
                    size="sm"
                    class="cast-row__age"
                    :options="ageGroupOptions"
                    aria-label="角色年龄段"
                    @change="handlePersistCast"
                  />
                  <base-input
                    v-model="char.persona"
                    size="sm"
                    class="cast-row__persona"
                    placeholder="性格、身份或说话风格"
                    aria-label="角色性格与风格"
                    @blur="handlePersistCast"
                  />
                </div>

                <div class="cast-row__voice">
                  <button type="button" class="voice-trigger" @click="handleOpenVoicePicker(char)">
                    <span class="voice-trigger__info">
                      <span
                        class="voice-trigger__label"
                        :class="{ 'voice-trigger__label--empty': !getBoundVoice(char.voiceId) }"
                      >
                        {{ getBoundVoice(char.voiceId)?.label ?? '选择配音演员' }}
                      </span>
                      <span v-if="getBoundVoice(char.voiceId)" class="voice-trigger__provider">
                        {{ getBoundVoice(char.voiceId)?.provider }}
                      </span>
                    </span>
                    <span class="voice-trigger__action">{{ getBoundVoice(char.voiceId) ? '更换' : '去选择' }}</span>
                  </button>

                  <base-button
                    variant="secondary"
                    size="sm"
                    class="cast-row__play"
                    :disabled="!getBoundVoice(char.voiceId)"
                    :aria-label="isCharacterVoicePlaying(char) ? '暂停试听' : '试听音色'"
                    :title="getBoundVoice(char.voiceId) ? '在右下角试听音色' : '请先选择配音演员'"
                    @click="handlePreviewVoice(char)"
                  >
                    <base-icon :icon="isCharacterVoicePlaying(char) ? 'Pause' : 'Play'" :size="14" aria-hidden="true" />
                  </base-button>

                  <base-button
                    variant="icon"
                    size="sm"
                    aria-label="移除角色"
                    title="移除角色"
                    @click="handleRemoveCharacterRow(char.id)"
                  >
                    <base-icon icon="Trash2" :size="14" aria-hidden="true" />
                  </base-button>
                </div>
              </article>
            </div>
          </div>

          <!-- Tab 3：作品档案（.md） -->
          <div v-else class="bible-pane">
            <div class="bible-pane__head">
              <div class="bible-pane__meta">
                <base-icon icon="FileText" :size="16" class="bible-pane__icon" aria-hidden="true" />
                <strong>作品立意与导演档案</strong>
                <span class="bible-pane__path">{{ drama.bibleMdPath }}</span>
              </div>
              <span v-if="isBibleDirty" class="bible-pane__dirty">有未保存修改</span>
            </div>

            <textarea
              v-model="bibleDraft"
              rows="14"
              class="bible-pane__editor"
              placeholder="记录本作品的核心立意、时代背景、文风基调与人物关系，后续每一集 AI 拆解剧本与导戏都会自动参考这份档案……"
            />
          </div>
        </section>

        <create-episode-dialog v-model="isCreateEpisodeOpen" :drama="drama" @created="handleOpenEpisode" />

        <voice-picker-dialog
          v-model="isVoicePickerOpen"
          :selected-voice-id="editingCharacter?.voiceId"
          :character-name="editingCharacter?.name"
          @select="handleVoiceSelected"
        />
      </template>
    </div>
  </base-page>
</template>

<script setup lang="ts">
import VoicePickerDialog from '@/components/business/voice-picker-dialog/index.vue';
import CreateEpisodeDialog from './components/create-episode-dialog/index.vue';
import { useDramaDetail } from './composables/use-drama-detail';

const {
  router,
  roleTypeOptions,
  genderOptions,
  ageGroupOptions,
  drama,
  pageMeta,
  activeTab,
  isCreateEpisodeOpen,
  isVoicePickerOpen,
  castDrafts,
  bibleDraft,
  tabOptions,
  dramaSummary,
  isBibleDirty,
  editingCharacter,
  formatEpisodeStatus,
  getBoundVoice,
  isCharacterVoicePlaying,
  handleOpenEpisode,
  handleResyncChapter,
  handleDeleteEpisode,
  handlePersistCast,
  handleAddCharacterRow,
  handleRemoveCharacterRow,
  handleOpenVoicePicker,
  handleVoiceSelected,
  handlePreviewVoice,
  handleSaveBible,
} = useDramaDetail();
</script>

<style lang="scss" src="./index.scss" scoped></style>
