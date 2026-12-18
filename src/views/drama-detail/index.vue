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
              <base-button v-else-if="activeTab === 'cast'" variant="secondary" size="sm" @click="addCharacterRow">
                <base-icon icon="UserPlus" :size="14" aria-hidden="true" />
                <span>添加角色</span>
              </base-button>
              <base-button
                v-else-if="activeTab === 'bible'"
                variant="primary"
                size="sm"
                :disabled="!isBibleDirty"
                @click="saveBible"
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
              <article v-for="ep in drama.episodes" :key="ep.id" class="episode-row" @click="openEpisode(ep.id)">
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
                  <base-button variant="primary" size="sm" @click="openEpisode(ep.id)">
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
                <base-button variant="primary" @click="addCharacterRow">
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
                    @blur="persistCast"
                  />
                  <base-select
                    v-model="char.roleType"
                    size="sm"
                    class="cast-row__role"
                    :options="roleTypeOptions"
                    aria-label="角色定位"
                    @change="persistCast"
                  />
                  <base-select
                    v-model="char.gender"
                    size="sm"
                    class="cast-row__gender"
                    :options="genderOptions"
                    aria-label="角色性别"
                    @change="persistCast"
                  />
                  <base-select
                    v-model="char.ageGroup"
                    size="sm"
                    class="cast-row__age"
                    :options="ageGroupOptions"
                    aria-label="角色年龄段"
                    @change="persistCast"
                  />
                  <base-input
                    v-model="char.persona"
                    size="sm"
                    class="cast-row__persona"
                    placeholder="性格、身份或说话风格"
                    aria-label="角色性格与风格"
                    @blur="persistCast"
                  />
                </div>

                <div class="cast-row__voice">
                  <button type="button" class="voice-trigger" @click="openVoicePicker(char)">
                    <span class="voice-trigger__info">
                      <span class="voice-trigger__label" :class="{ 'is-empty': !getBoundVoice(char.voiceId) }">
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
                    @click="removeCharacterRow(char.id)"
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

        <create-episode-dialog v-model="isCreateEpisodeOpen" :drama="drama" @created="openEpisode" />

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
import { confirmDialog, toast, useAudioPlayer } from '@/composables';
import { useAppStore } from '@/stores/app';
import type { DramaCharacterDraft, DramaEpisode, SelectOption, VoiceActorOption } from '@/types';

import CreateEpisodeDialog from './components/create-episode-dialog.vue';

const route = useRoute();
const router = useRouter();
const appStore = useAppStore();
const { playTrack, isTrackPlaying } = useAudioPlayer();

const ROLE_COLORS = ['#64748b', '#2dd4bf', '#f472b6', '#60a5fa', '#fbbf24', '#a78bfa', '#34d399'] as const;

const roleTypeOptions: readonly SelectOption[] = [
  { value: 'narrator', label: '旁白' },
  { value: 'lead', label: '主角' },
  { value: 'supporting', label: '配角' },
];

const genderOptions: readonly SelectOption[] = [
  { value: 'male', label: '男' },
  { value: 'female', label: '女' },
  { value: 'neutral', label: '中性' },
];

const ageGroupOptions: readonly SelectOption[] = [
  { value: 'youth', label: '少年' },
  { value: 'young', label: '青年' },
  { value: 'middle', label: '中年' },
  { value: 'elder', label: '老年' },
];

const dramaId = computed(() => String(route.params.dramaId ?? ''));
const drama = computed(() => appStore.getDramaById(dramaId.value));

const pageMeta = computed(() => {
  const project = drama.value;
  if (!project) return undefined;
  const source = project.sourceType === 'novel' ? '关联本地小说' : '自带文案';
  return `${source} · ${project.episodes.length} 章节`;
});

const activeTab = ref<'episodes' | 'cast' | 'bible'>('episodes');
const isCreateEpisodeOpen = ref(false);
const isVoicePickerOpen = ref(false);
const editingCharacterId = ref('');

const castDrafts = ref<DramaCharacterDraft[]>([]);
const bibleDraft = ref('');

const tabOptions = computed(
  () =>
    [
      { value: 'episodes', label: `章节列表 (${drama.value?.episodes.length ?? 0})` },
      { value: 'cast', label: `角色与配音 (${drama.value?.characters.length ?? 0})` },
      { value: 'bible', label: '作品档案' },
    ] as const
);

const dramaSummary = computed(() => {
  if (!drama.value) return '';
  if (drama.value.description.trim()) return drama.value.description.trim();
  const firstLine = drama.value.worldBible
    .split('\n')
    .map((line) => line.replace(/^#+\s*/, '').trim())
    .find((line) => line.length > 0 && !line.startsWith('《'));
  return firstLine || '暂无作品简介，可在「作品档案」中补充立意与背景说明。';
});

const isBibleDirty = computed(() => Boolean(drama.value && bibleDraft.value !== drama.value.worldBible));

const editingCharacter = computed(() => castDrafts.value.find((item) => item.id === editingCharacterId.value));

const syncDraftsFromStore = (): void => {
  if (!drama.value) {
    castDrafts.value = [];
    bibleDraft.value = '';
    return;
  }
  castDrafts.value = drama.value.characters.map((ch) => ({
    id: ch.id,
    name: ch.name,
    roleType: ch.roleType,
    gender: ch.gender,
    ageGroup: ch.ageGroup,
    color: ch.color,
    persona: ch.persona,
    voiceId: ch.voiceId,
  }));
  bibleDraft.value = drama.value.worldBible;
};

watch(dramaId, syncDraftsFromStore, { immediate: true });

const formatEpisodeStatus = (status: DramaEpisode['status']): string => {
  if (status === 'ready') return '已就绪';
  if (status === 'reviewing') return '制作中';
  return '草稿';
};

const getBoundVoice = (voiceId: string): VoiceActorOption | undefined =>
  voiceId ? appStore.getVoiceActorById(voiceId) : undefined;

const isCharacterVoicePlaying = (char: DramaCharacterDraft): boolean =>
  Boolean(char.voiceId && isTrackPlaying(char.voiceId));

const openEpisode = (episodeId: string): void => {
  if (!drama.value) return;
  void router.push({
    name: 'episode',
    params: { dramaId: drama.value.id, episodeId },
  });
};

const handleResyncChapter = async (episodeId: string, chapterId: string, title: string): Promise<void> => {
  if (!drama.value) return;
  const confirmed = await confirmDialog({
    title: '重拉最新小说章节',
    message: `确定从关联小说重新拉取最新正文覆盖「${title}」的当前文案快照吗？`,
    type: 'warning',
    confirmText: '重新拉取',
  });
  if (!confirmed) return;
  appStore.rebuildEpisodeFromChapter(drama.value.id, episodeId, chapterId);
  toast.success(`已重新同步「${title}」的正文快照`);
};

const handleDeleteEpisode = async (episodeId: string, title: string): Promise<void> => {
  if (!drama.value) return;
  const confirmed = await confirmDialog({
    title: '删除章节',
    message: `确定删除章节「${title}」吗？该章节下的台词与试听草稿将一并移除。`,
    type: 'danger',
    confirmText: '删除',
  });
  if (!confirmed) return;
  appStore.deleteEpisode(drama.value.id, episodeId);
  toast.success(`已删除「${title}」`);
};

const persistCast = (): void => {
  if (!drama.value) return;
  appStore.updateDramaCharacters(drama.value.id, castDrafts.value);
};

const addCharacterRow = (): void => {
  const nextIndex = castDrafts.value.length;
  castDrafts.value.push({
    id: `dc-${Date.now()}-${nextIndex}`,
    name: `新角色 ${nextIndex + 1}`,
    roleType: 'supporting',
    gender: 'male',
    ageGroup: 'young',
    color: ROLE_COLORS[nextIndex % ROLE_COLORS.length],
    persona: '',
    voiceId: '',
  });
  persistCast();
};

const removeCharacterRow = (id: string): void => {
  castDrafts.value = castDrafts.value.filter((item) => item.id !== id);
  persistCast();
};

const openVoicePicker = (char: DramaCharacterDraft): void => {
  editingCharacterId.value = char.id;
  isVoicePickerOpen.value = true;
};

const handleVoiceSelected = (voice: VoiceActorOption): void => {
  const target = castDrafts.value.find((item) => item.id === editingCharacterId.value);
  if (!target) return;
  target.voiceId = voice.id;
  persistCast();
  toast.success(`已为「${target.name || '角色'}」绑定配音：${voice.label}`);
};

const handlePreviewVoice = (char: DramaCharacterDraft): void => {
  const voice = getBoundVoice(char.voiceId);
  if (!voice) return;
  playTrack({
    id: voice.id,
    title: voice.label,
    subtitle: `${voice.provider} · ${voice.style}`,
    badge: voice.source === 'clone' ? '本地克隆' : '预置声库',
    duration: 12,
  });
};

const saveBible = (): void => {
  if (!drama.value) return;
  appStore.updateDramaBible(drama.value.id, bibleDraft.value);
  toast.success('作品档案已保存');
};
</script>

<style lang="scss" src="./index.scss" scoped></style>
