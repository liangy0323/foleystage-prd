import { confirmDialog, toast, useAudioPlayer } from '@/composables';
import {
  countNovelChars,
  formatChapterHeading,
  formatNovelExportText,
  formatNovelPlanExportText,
  formatNovelWordCount,
  getChapterDisplayStatus,
  parseBookMarkdownPatch,
} from '@/engine/novel-quality';
import { useAppStore } from '@/stores';
import type {
  CharacterAgeGroup,
  CharacterGender,
  NovelChapter,
  NovelCharacter,
  SegmentedOption,
  VoiceActorOption,
} from '@/types';
import { buildSuggestedVoicePrompt } from '@/views/novel-create/composables/use-novel-create';
import { downloadTextFile } from '@/views/novel-list/composables/use-novel-list';

export type NovelDetailTab = 'chapters' | 'cast' | 'book';

const inferGender = (ch: NovelCharacter): CharacterGender =>
  /女|娘|姐|妹|公主|夫人|姑娘|她/.test(`${ch.name}${ch.persona}${ch.relations}`) ? 'female' : 'male';

const inferAge = (ch: NovelCharacter): CharacterAgeGroup => {
  if (/老|爷|翁|长老|师父/.test(`${ch.name}${ch.persona}${ch.relations}`)) return 'elder';
  if (/少|童|弟|妹/.test(`${ch.name}${ch.persona}${ch.relations}`)) return 'youth';
  if (/掌柜|捕头|管事/.test(`${ch.name}${ch.persona}${ch.relations}`)) return 'middle';
  return 'young';
};

/**
 * PRD 2.0 §5.3 原创小说详情页状态管理：
 * 头部简介 + 底部「章节列表 / 角色与音色 / 作品大纲（book.md）」三分区
 */
export const useNovelDetail = () => {
  const route = useRoute();
  const router = useRouter();
  const appStore = useAppStore();
  const {
    getNovelById,
    getVoiceActorById,
    addNovelChapter,
    deleteNovelChapter,
    bindNovelCharacterVoice,
    updateNovelInfo,
  } = appStore;
  const { currentTrack, playTrack, isTrackPlaying } = useAudioPlayer();

  const novelId = computed(() => String(route.params.novelId ?? ''));
  const novel = computed(() => getNovelById(novelId.value));

  const activeTab = ref<NovelDetailTab>('chapters');
  const bookViewMode = ref<'preview' | 'source'>('preview');
  const bookViewOptions: readonly SegmentedOption<'preview' | 'source'>[] = [
    { value: 'preview', label: '预览', icon: 'Eye' },
    { value: 'source', label: '原文', icon: 'FileText' },
  ];
  const bookSourceDraft = ref('');
  const isVoicePickerOpen = ref(false);
  const isVoiceDesignOpen = ref(false);
  const activeCharId = ref('');

  watch(
    () => novel.value?.worldBible ?? '',
    (next) => {
      bookSourceDraft.value = next;
    },
    { immediate: true }
  );

  const isBookSourceDirty = computed(
    () => Boolean(novel.value) && bookSourceDraft.value !== (novel.value?.worldBible ?? '')
  );

  const activeChar = computed(() => novel.value?.characters.find((item) => item.id === activeCharId.value));

  const totalWords = computed(() =>
    (novel.value?.chapters ?? []).reduce((sum, ch) => sum + countNovelChars(ch.content), 0)
  );
  const totalWordsLabel = computed(() => formatNovelWordCount(totalWords.value));
  const finalChapterCount = computed(() => (novel.value?.chapters ?? []).filter((ch) => ch.status === 'final').length);

  const tabOptions = computed<ReadonlyArray<{ value: NovelDetailTab; label: string; count?: number }>>(() => [
    { value: 'chapters', label: '章节列表', count: novel.value?.chapters.length ?? 0 },
    { value: 'cast', label: '角色与音色', count: novel.value?.characters.length ?? 0 },
    { value: 'book', label: '作品大纲（book.md）' },
  ]);

  const chapterRows = computed(() =>
    (novel.value?.chapters ?? []).map((chapter) => ({
      chapter,
      heading: formatChapterHeading(chapter.index, chapter.title),
      status: getChapterDisplayStatus(chapter),
      wordCount: countNovelChars(chapter.content),
      hasScript: Boolean(chapter.script && chapter.script.cues.length > 0),
      hint: chapter.sceneCard?.turn?.trim() || chapter.content.trim().slice(0, 60) || '尚未动笔，点击进入单集编写台',
    }))
  );

  const getBoundVoice = (voiceId?: string): VoiceActorOption | undefined =>
    voiceId ? getVoiceActorById(voiceId) : undefined;

  const isCharVoicePlaying = (ch: NovelCharacter): boolean => Boolean(ch.voiceId && isTrackPlaying(ch.voiceId));

  const handleContinueWriting = (): void => {
    if (!novel.value) return;
    void router.push({ name: 'novel-editor', params: { novelId: novel.value.id } });
  };

  const handleOpenChapter = (chapterId: string): void => {
    if (!novel.value) return;
    void router.push({
      name: 'novel-editor',
      params: { novelId: novel.value.id },
      query: { chapter: chapterId },
    });
  };

  const handleAddChapter = (): void => {
    if (!novel.value) return;
    const created = addNovelChapter(novel.value.id);
    if (!created) return;
    toast.success(`已新建「${formatChapterHeading(created.index, created.title)}」`);
    handleOpenChapter(created.id);
  };

  const handleDeleteChapter = async (chapter: NovelChapter): Promise<void> => {
    if (!novel.value) return;
    if (novel.value.chapters.length <= 1) {
      toast.info('至少需保留 1 个章节');
      return;
    }
    const label = formatChapterHeading(chapter.index, chapter.title);
    const confirmed = await confirmDialog({
      title: '删除章节',
      message: `确定删除「${label}」吗？删除后其余章节序号将自动顺排，不会影响已有声剧快照。`,
      type: 'danger',
      confirmText: '确认删除',
    });
    if (!confirmed) return;
    if (deleteNovelChapter(novel.value.id, chapter.id)) {
      toast.success(`已删除「${label}」`);
    }
  };

  const handleExportChapter = (chapter: NovelChapter): void => {
    if (!novel.value) return;
    const heading = formatChapterHeading(chapter.index, chapter.title);
    const md = `# ${heading}\n\n${chapter.content.trim() || '（本章暂未动笔）'}\n`;
    downloadTextFile(`${novel.value.title}_${heading.replace(/\s+/g, '')}.md`, md);
    toast.success(`已导出「${heading}」`);
  };

  const handleExportNovel = (targetNovel = novel.value, format: 'txt' | 'md' = 'md'): void => {
    if (!targetNovel) return;
    const safeName = targetNovel.title.replace(/[<>:"/\\|?*]/g, '').trim() || '原创小说';
    downloadTextFile(`${safeName}.${format}`, formatNovelExportText(targetNovel, format, true));
    toast.success(`已导出《${targetNovel.title}》.${format}`);
  };

  const handleExportPlan = (): void => {
    if (!novel.value) return;
    const safeName = novel.value.title.replace(/[<>:"/\\|?*]/g, '').trim() || '原创小说';
    downloadTextFile(`${safeName}_book_大纲.md`, formatNovelPlanExportText(novel.value));
    toast.success(`已导出《${novel.value.title}》完整 book.md 与分章大纲`);
  };

  const handleOpenVoicePicker = (ch: NovelCharacter): void => {
    activeCharId.value = ch.id;
    isVoicePickerOpen.value = true;
  };

  const handleOpenVoiceDesign = (ch: NovelCharacter): void => {
    activeCharId.value = ch.id;
    isVoiceDesignOpen.value = true;
  };

  const handleVoiceSelected = (voice: VoiceActorOption): void => {
    if (!novel.value || !activeCharId.value) return;
    bindNovelCharacterVoice(novel.value.id, activeCharId.value, voice.id);
    toast.success(`已为「${activeChar.value?.name ?? '角色'}」绑定音色「${voice.label}」`);
  };

  const handlePreviewCharVoice = (ch: NovelCharacter): void => {
    const voice = getBoundVoice(ch.voiceId);
    if (!voice) return;
    playTrack({
      id: voice.id,
      title: voice.label,
      subtitle: `${voice.provider} · ${voice.style}`,
      badge: voice.source === 'design' ? '我的音色' : voice.source === 'clone' ? '音色克隆' : '内置声音',
      duration: voice.designMeta?.previewDurationSec ?? voice.cloneMeta?.previewDurationSec ?? 10,
    });
  };

  const handleSaveBookSource = (): void => {
    if (!novel.value || !isBookSourceDirty.value) return;
    const patch = parseBookMarkdownPatch(bookSourceDraft.value);
    updateNovelInfo(novel.value.id, patch);
    toast.success('已保存 book.md 修改');
  };

  const handleResetBookSource = (): void => {
    bookSourceDraft.value = novel.value?.worldBible ?? '';
  };

  return {
    router,
    novel,
    currentTrack,
    activeTab,
    tabOptions,
    bookViewMode,
    bookViewOptions,
    bookSourceDraft,
    isBookSourceDirty,
    totalWordsLabel,
    finalChapterCount,
    chapterRows,
    isVoicePickerOpen,
    isVoiceDesignOpen,
    activeChar,
    inferGender,
    inferAge,
    buildSuggestedVoicePrompt,
    getBoundVoice,
    isCharVoicePlaying,
    handleContinueWriting,
    handleOpenChapter,
    handleAddChapter,
    handleDeleteChapter,
    handleExportChapter,
    handleExportNovel,
    handleExportPlan,
    handleOpenVoicePicker,
    handleOpenVoiceDesign,
    handleVoiceSelected,
    handlePreviewCharVoice,
    handleSaveBookSource,
    handleResetBookSource,
  };
};
