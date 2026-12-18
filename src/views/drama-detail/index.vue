<template>
  <base-page>
    <template #header>
      <base-page-header title="有声剧详情" back-label="返回有声剧列表" @back="router.push({ name: 'dramas' })" />
    </template>

    <div class="drama-detail" :class="{ 'drama-detail--with-player': currentTrack }">
      <div v-if="!drama" class="drama-detail__missing">
        <base-empty title="未找到该有声剧" description="该剧目可能已被移除或链接无效">
          <base-button variant="secondary" @click="router.push({ name: 'dramas' })">返回有声剧列表</base-button>
        </base-empty>
      </div>

      <template v-else>
        <drama-hero :key="drama.id" :drama="drama" :duration="totalDuration" />
        <section class="drama-body">
          <header class="drama-bar">
            <div class="drama-bar__tabs" role="tablist" aria-label="剧目内容分区" @keydown="handleOptionNavigation">
              <button
                v-for="tab in tabOptions"
                :id="'tab-' + tab.value"
                :key="tab.value"
                class="drama-bar__tab"
                type="button"
                role="tab"
                :aria-selected="activeTab === tab.value"
                aria-controls="drama-content"
                :tabindex="activeTab === tab.value ? 0 : -1"
                @click="activeTab = tab.value"
              >
                {{ tab.label
                }}<span v-if="tab.count !== undefined" class="drama-bar__count u-tabular">{{ tab.count }}</span>
              </button>
            </div>
            <base-button
              v-if="activeTab === 'episodes' && episodeRows.length"
              variant="primary"
              size="sm"
              @click="isCreateEpisodeOpen = true"
            >
              <base-icon icon="Plus" :size="15" aria-hidden="true" />新建剧集
            </base-button>
            <base-button
              v-else-if="activeTab === 'cast' && castDrafts.length"
              variant="primary"
              size="sm"
              @click="handleAddCharacterRow"
            >
              <base-icon icon="UserPlus" :size="14" aria-hidden="true" />添加角色
            </base-button>
            <base-button v-else-if="activeTab === 'bible'" variant="primary" size="sm" @click="handleBibleAction">
              <base-icon :icon="isBibleDirty ? 'Check' : 'Pencil'" :size="14" aria-hidden="true" />{{
                isBibleDirty ? '保存档案' : '编辑档案'
              }}
            </base-button>
          </header>
          <div id="drama-content" class="drama-body__panel" role="tabpanel" :aria-labelledby="'tab-' + activeTab">
            <template v-if="activeTab === 'episodes'">
              <base-empty
                v-if="!episodeRows.length"
                class="drama-body__empty"
                :image-width="152"
                title="故事，正等待被听见"
                :description="
                  drama.sourceType === 'novel'
                    ? '从关联小说中选择一章，开始为角色配音、为场景拟音。'
                    : '粘贴或导入第一集正文，开始为角色配音、为场景拟音。'
                "
              >
                <base-button variant="primary" @click="isCreateEpisodeOpen = true">
                  <base-icon icon="Plus" :size="15" aria-hidden="true" />创建第一集
                </base-button>
              </base-empty>
              <ul v-else class="drama-body__list">
                <episode-row
                  v-for="{ episode, track } in episodeRows"
                  :key="episode.id"
                  :episode="episode"
                  :track="track"
                  @remove="handleDeleteEpisode(episode.id, episode.title)"
                  @resync="handleResyncChapter(episode.id, $event, episode.title)"
                />
              </ul>
            </template>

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
                    <voice-trigger :label="getBoundVoice(char.voiceId)?.label" @click="handleOpenVoicePicker(char)" />

                    <base-button
                      variant="secondary"
                      size="sm"
                      class="cast-row__play"
                      :disabled="!getBoundVoice(char.voiceId)"
                      :aria-label="isCharacterVoicePlaying(char) ? '暂停试听' : '试听音色'"
                      :title="getBoundVoice(char.voiceId) ? '在右下角试听音色' : '请先选择配音演员'"
                      @click="handlePreviewVoice(char)"
                    >
                      <base-icon
                        :icon="isCharacterVoicePlaying(char) ? 'Pause' : 'Play'"
                        :size="14"
                        aria-hidden="true"
                      />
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
                <div class="bible-pane__actions">
                  <span v-if="isBibleDirty" class="bible-pane__dirty">有未保存修改</span>
                  <base-button variant="secondary" size="sm" @click="handlePreviewBible">
                    <base-icon icon="BookOpen" :size="14" aria-hidden="true" />
                    预览 / 编辑
                  </base-button>
                </div>
              </div>

              <textarea
                v-model="bibleDraft"
                rows="14"
                class="bible-pane__editor"
                placeholder="记录本作品的核心立意、时代背景、文风基调与人物关系，后续每一集 AI 拆解剧本与导戏都会自动参考这份档案……"
              />
            </div>
          </div>
        </section>

        <markdown-drawer
          :start-editing="startEditing"
          v-model="isBibleOpen"
          v-model:content="bibleDraft"
          :title="drama.bibleMdPath.split('\\').pop() || '作品档案.md'"
          @save="handleSaveBible"
        />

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
import { handleOptionNavigation } from '@/utils';
import DramaHero from './components/drama-hero/index.vue';
import EpisodeRow from './components/episode-row/index.vue';
import MarkdownDrawer from '@/components/business/markdown-drawer/index.vue';
import VoicePickerDialog from '@/components/business/voice-picker-dialog/index.vue';
import VoiceTrigger from '@/components/business/voice-trigger/index.vue';
import CreateEpisodeDialog from './components/create-episode-dialog/index.vue';
import { useDramaDetail } from './composables/use-drama-detail';

const isBibleOpen = ref(false);

const {
  router,
  roleTypeOptions,
  genderOptions,
  ageGroupOptions,
  drama,
  currentTrack,
  episodeRows,
  totalDuration,
  activeTab,
  isCreateEpisodeOpen,
  isVoicePickerOpen,
  castDrafts,
  bibleDraft,
  tabOptions,
  isBibleDirty,
  editingCharacter,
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

const startEditing = ref(false);

const handlePreviewBible = (): void => {
  startEditing.value = false;
  isBibleOpen.value = true;
};

const handleBibleAction = (): void => {
  if (isBibleDirty.value) {
    handleSaveBible();
    return;
  }
  startEditing.value = true;
  isBibleOpen.value = true;
};

watch(
  () => drama.value?.id,
  () => {
    isBibleOpen.value = false;
  }
);
</script>

<style lang="scss" src="./index.scss" scoped></style>
