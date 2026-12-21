import { ROLE_COLORS } from '@/constants';
import { toast, useAudioPlayer, useCoverImage } from '@/composables';
import { renderDramaSafeWorldBible } from '@/engine/novel-quality';
import { useAppStore } from '@/stores';
import { COVER_PRESETS, getMarkdownSummary, projectAvatar } from '@/utils';
import type {
  CharacterAgeGroup,
  CharacterGender,
  DramaCharacterDraft,
  DramaRole,
  SegmentedOption,
  SelectOption,
  SelectValue,
  VoiceActorOption,
} from '@/types';

/**
 * 新建有声剧的来源模式：引用本地原创小说，或使用创作者自备外部剧本
 */
export type DramaCreateSource = 'novel' | 'script';

/**
 * 管理新剧的两步草稿、角色匹配与提交。
 */
export const useDramaCreate = () => {
  const router = useRouter();
  const route = useRoute();
  const appStore = useAppStore();
  const { novels } = storeToRefs(appStore);
  const { getNovelById, buildDramaPaths, getVoiceActorById, createDramaWithCast } = appStore;
  const { currentTrack, playTrack, isTrackPlaying } = useAudioPlayer();

  const sourceTabOptions: readonly SegmentedOption<DramaCreateSource>[] = [
    { value: 'novel', label: '原创小说', icon: 'BookOpenText' },
    { value: 'script', label: '我有剧本', icon: 'FileText' },
  ];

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

  const writableNovels = computed(() => novels.value.filter((item) => item.stage !== 'ideating'));

  const createSource = ref<DramaCreateSource>(writableNovels.value.length > 0 ? 'novel' : 'script');
  const step = ref<1 | 2>(1);
  const title = ref('');
  const author = ref('');
  const linkedNovelId = ref<SelectValue>(null);
  const isWebResearchEnabled = ref(true);
  const chosenCover = ref('');
  const { loadCover, cancelCover, isCoverLoading } = useCoverImage();
  const hasTitleError = ref(false);
  const hasNovelError = ref(false);

  const isResearching = ref(false);
  const bibleSourceTag = ref('待补充');
  const worldBible = ref('');
  const isBibleOpen = ref(false);
  const characters = ref<DramaCharacterDraft[]>([]);

  const isVoicePickerOpen = ref(false);
  const editingCharacterId = ref('');

  let researchTimer: ReturnType<typeof setTimeout> | undefined;
  let autoFilledTitleFromNovel = '';
  let castSeedSignature = '';

  const hasUsableVoice = (voiceId?: string): boolean => {
    if (!voiceId) return false;
    const voice = getVoiceActorById(voiceId);
    if (!voice) return false;
    return voice.cloneMeta?.activationStatus !== 'expired' && voice.designMeta?.activationStatus !== 'expired';
  };

  const selectedNovel = computed(() =>
    createSource.value === 'novel' && typeof linkedNovelId.value === 'string'
      ? getNovelById(linkedNovelId.value)
      : undefined
  );

  const novelVoiceSummary = computed(() => {
    const novel = selectedNovel.value;
    if (!novel) {
      return { total: 0, bound: 0, missing: 0, allBound: false, finalChapterCount: 0 };
    }
    const total = novel.characters.length;
    const bound = novel.characters.filter((ch) => hasUsableVoice(ch.voiceId)).length;
    const finalChapterCount = novel.chapters.filter(
      (ch) => ch.status === 'final' && Boolean(ch.script && ch.script.cues.length > 0)
    ).length;
    return {
      total,
      bound,
      missing: Math.max(0, total - bound),
      allBound: total > 0 && bound === total,
      finalChapterCount,
    };
  });

  /**
   * 原创小说模式且该书所有角色均已绑定可用音色时，第一步即可直接跳过第二步创建有声剧
   */
  const canSkipStepTwo = computed(
    () => createSource.value === 'novel' && Boolean(selectedNovel.value) && novelVoiceSummary.value.allBound
  );

  // 关联小说时只继承默认封面，手动选择的本地图片或预设始终优先。
  const defaultCover = computed(() => {
    const novel = selectedNovel.value;
    return novel ? novel.coverUrl || projectAvatar(novel.id) : COVER_PRESETS[0].src;
  });
  const coverPreviewUrl = computed(() => chosenCover.value || defaultCover.value);
  const canResetCover = computed(() => Boolean(chosenCover.value));

  const editingCharacter = computed(() => characters.value.find((item) => item.id === editingCharacterId.value));

  const novelOptions = computed<SelectOption[]>(() =>
    writableNovels.value.map((novel) => {
      const boundCount = novel.characters.filter((ch) => hasUsableVoice(ch.voiceId)).length;
      const finalCount = novel.chapters.filter((ch) => ch.status === 'final').length;
      const voiceNote =
        novel.characters.length > 0 && boundCount === novel.characters.length
          ? `角色音色已齐备（${boundCount}/${novel.characters.length}）`
          : `已绑音色 ${boundCount}/${novel.characters.length}`;
      return {
        value: novel.id,
        label: novel.title,
        description: `已定稿 ${finalCount}/${novel.chapters.length} 章 · ${voiceNote}`,
      };
    })
  );

  const previewPaths = computed(() => buildDramaPaths(title.value || '未命名有声剧', 'draft'));

  const bibleFileName = computed(() => {
    const parts = previewPaths.value.bibleMdPath.split('\\');
    return parts[parts.length - 1] || '作品档案.md';
  });

  const bibleSummaryLine = computed(
    () => getMarkdownSummary(worldBible.value) || '暂未填写立意与风格说明，可点击右侧「预览 / 编辑」随时补充。'
  );

  const unboundCoreCount = computed(
    () =>
      characters.value.filter((item) => (item.roleType === 'narrator' || item.roleType === 'lead') && !item.voiceId)
        .length
  );

  const getBoundVoice = (voiceId: string): VoiceActorOption | undefined =>
    voiceId ? getVoiceActorById(voiceId) : undefined;

  const isCharacterVoicePlaying = (char: DramaCharacterDraft): boolean =>
    Boolean(char.voiceId && isTrackPlaying(char.voiceId));

  const getNamePlaceholder = (roleType: DramaRole, index: number): string => {
    if (roleType === 'narrator') return '旁白';
    if (roleType === 'lead') return index <= 1 ? '主角姓名' : '其他主角姓名';
    return '配角姓名';
  };

  const buildDefaultCast = (): DramaCharacterDraft[] => [
    {
      id: `draft-narrator-${Date.now()}`,
      name: '旁白',
      roleType: 'narrator',
      gender: 'male',
      ageGroup: 'middle',
      color: ROLE_COLORS[0],
      persona: '沉稳克制、具镜头感与叙事节奏',
      voiceId: 'voice-narrator-deep',
    },
    {
      id: `draft-lead-1-${Date.now()}`,
      name: '',
      roleType: 'lead',
      gender: 'male',
      ageGroup: 'young',
      color: ROLE_COLORS[1],
      persona: '第一主角性格与语气特征',
      voiceId: 'voice-male-lead-cold',
    },
    {
      id: `draft-lead-2-${Date.now()}`,
      name: '',
      roleType: 'lead',
      gender: 'female',
      ageGroup: 'young',
      color: ROLE_COLORS[2],
      persona: '女一性格与语气特征',
      voiceId: 'voice-female-lead-clear',
    },
  ];

  const buildNovelCast = (): DramaCharacterDraft[] => {
    const novel = selectedNovel.value;
    if (!novel || novel.characters.length === 0) {
      return buildDefaultCast();
    }
    return novel.characters.map((ch, idx) => {
      const isNarrator = ch.name.includes('旁白') || idx === 0;
      const isFemale = /女|娘|姐|妹|公主|夫人|姑娘/.test(`${ch.name}${ch.persona}${ch.relations}`);
      const roleType: DramaRole = isNarrator ? 'narrator' : idx <= 2 ? 'lead' : 'supporting';
      const gender: CharacterGender = isFemale ? 'female' : 'male';
      const ageGroup: CharacterAgeGroup = isNarrator ? 'middle' : 'young';
      const boundVoice = ch.voiceId && hasUsableVoice(ch.voiceId) ? getVoiceActorById(ch.voiceId) : undefined;
      return {
        id: `draft-novel-${ch.id}-${idx}`,
        name: ch.name,
        roleType,
        gender,
        ageGroup,
        color: ch.color || ROLE_COLORS[idx % ROLE_COLORS.length],
        persona: ch.persona,
        voiceId: boundVoice ? boundVoice.id : '',
      };
    });
  };

  const buildResearchResult = (): {
    /**
     * 可进一步编辑的作品档案草稿
     */
    markdown: string;
    /**
     * 依据检索结果预填的角色与配音草稿
     */
    cast: DramaCharacterDraft[];
  } => {
    const book = title.value.trim();
    const writer = author.value.trim();
    const authorLine = writer ? `原作者：${writer}` : '原作者：待补充';
    const markdown = [
      `# 《${book}》作品立意与导演档案`,
      '',
      `- ${authorLine}`,
      '- 检索方式：Agent 联网立意调研（创建时写入工程目录）',
      '',
      '## 作品立意与核心基调',
      `围绕《${book}》核心冲突展开，注重人物情绪反差、环境氛围留白与对话张力，旁白克制不抢戏，重场对白突出声线辨识度。`,
      '',
      '## 核心人物关系提示',
      '- 旁白：串联场景与心理描写，稳住全剧叙事节奏。',
      '- 主角与女一：声线形成明显频段与质感区分，避免群像对戏撞声。',
    ].join('\n');

    return {
      markdown,
      cast: buildDefaultCast(),
    };
  };

  const handleSourceChange = (nextSource: DramaCreateSource | null): void => {
    if (!nextSource) return;
    createSource.value = nextSource;
    hasTitleError.value = false;
    hasNovelError.value = false;
    if (nextSource === 'script') {
      linkedNovelId.value = null;
      if (autoFilledTitleFromNovel && title.value.trim() === autoFilledTitleFromNovel) {
        title.value = '';
      }
      autoFilledTitleFromNovel = '';
    }
  };

  const handleNovelChange = (nextVal: SelectValue): void => {
    hasNovelError.value = false;
    const novel = typeof nextVal === 'string' ? getNovelById(nextVal) : undefined;
    if (novel) {
      if (!title.value.trim() || title.value.trim() === autoFilledTitleFromNovel) {
        title.value = novel.title;
        autoFilledTitleFromNovel = novel.title;
        hasTitleError.value = false;
      }
      return;
    }
    if (autoFilledTitleFromNovel && title.value.trim() === autoFilledTitleFromNovel) {
      title.value = '';
    }
    autoFilledTitleFromNovel = '';
  };

  // 兼容携带 novelId 进入时自动切到「原创小说」并预选。
  const preselectedNovelId = typeof route.query.novelId === 'string' ? route.query.novelId : '';
  if (preselectedNovelId && getNovelById(preselectedNovelId)) {
    createSource.value = 'novel';
    linkedNovelId.value = preselectedNovelId;
    handleNovelChange(preselectedNovelId);
  }

  const handleClearCover = (): void => {
    cancelCover();
    // 只回收当前草稿自己创建的临时地址，关联小说仍持有它的封面。
    if (chosenCover.value.startsWith('blob:')) URL.revokeObjectURL(chosenCover.value);
    chosenCover.value = '';
  };

  const handleSelectPreset = (src: string): void => {
    if (src === coverPreviewUrl.value) {
      cancelCover();
      return;
    }
    handleClearCover();
    chosenCover.value = src;
  };

  const handleCoverSelected = async (file: File): Promise<void> => {
    const url = await loadCover(file);
    if (!url) return;
    handleClearCover();
    chosenCover.value = url;
  };

  const enterStepTwo = (mode: 'novel' | 'research' | 'manual'): void => {
    const signature = `${mode}:${title.value.trim()}:${author.value.trim()}:${String(linkedNovelId.value ?? '')}`;
    if (castSeedSignature !== signature || characters.value.length === 0) {
      if (mode === 'novel' && selectedNovel.value) {
        bibleSourceTag.value = '继承本地小说（防剧透）';
        worldBible.value = renderDramaSafeWorldBible(selectedNovel.value);
        characters.value = buildNovelCast();
      } else if (mode === 'research') {
        const researched = buildResearchResult();
        bibleSourceTag.value = 'Agent 联网生成';
        worldBible.value = researched.markdown;
        characters.value = researched.cast;
      } else {
        bibleSourceTag.value = '手动编写';
        worldBible.value = `# 《${title.value.trim()}》作品档案\n\n`;
        characters.value = buildDefaultCast();
      }
      castSeedSignature = signature;
    }
    step.value = 2;
  };

  const handlePreviousStep = (): void => {
    if (step.value === 2 && !isResearching.value) step.value = 1;
  };

  const isSubmitting = ref(false);

  const createDramaDirectlyFromNovel = async (): Promise<void> => {
    const novel = selectedNovel.value;
    if (!novel || isSubmitting.value) return;
    isSubmitting.value = true;
    try {
      const inheritedCast = buildNovelCast();
      const created = createDramaWithCast({
        title: title.value.trim() || novel.title,
        author: '',
        linkedNovelId: novel.id,
        coverUrl: coverPreviewUrl.value,
        enableWebResearch: false,
        worldBible: renderDramaSafeWorldBible(novel),
        characters: inheritedCast,
      });
      chosenCover.value = '';
      toast.success(`已创建《${created.title}》（已继承 ${inheritedCast.length} 位角色与音色）`);
      await router.push({ name: 'drama-detail', params: { dramaId: created.id } });
    } catch {
      toast.error('未能进入剧目，请检查剧目列表');
    } finally {
      isSubmitting.value = false;
    }
  };

  const handleNextStep = (): void => {
    if (isResearching.value || isCoverLoading.value || isSubmitting.value || step.value !== 1) return;

    if (createSource.value === 'novel') {
      if (!selectedNovel.value) {
        hasNovelError.value = true;
        return;
      }
      if (!title.value.trim()) {
        hasTitleError.value = true;
        return;
      }
      if (canSkipStepTwo.value) {
        void createDramaDirectlyFromNovel();
        return;
      }
      enterStepTwo('novel');
      return;
    }

    if (!title.value.trim()) {
      hasTitleError.value = true;
      return;
    }

    if (isWebResearchEnabled.value) {
      const signature = `research:${title.value.trim()}:${author.value.trim()}:`;
      if (castSeedSignature === signature && characters.value.length > 0) {
        step.value = 2;
        return;
      }
      isResearching.value = true;
      clearTimeout(researchTimer);
      researchTimer = setTimeout(() => {
        try {
          enterStepTwo('research');
        } catch {
          toast.error('检索失败，请重试或跳过检索');
        } finally {
          isResearching.value = false;
        }
      }, 650);
      return;
    }

    enterStepTwo('manual');
  };

  const handleSkipResearch = (): void => {
    clearTimeout(researchTimer);
    isResearching.value = false;
    enterStepTwo('manual');
  };

  const handleAddCharacterRow = (): void => {
    const nextIndex = characters.value.length;
    characters.value.push({
      id: `draft-extra-${Date.now()}-${nextIndex}`,
      name: '',
      roleType: 'supporting',
      gender: 'male',
      ageGroup: 'young',
      color: ROLE_COLORS[nextIndex % ROLE_COLORS.length],
      persona: '',
      voiceId: '',
    });
  };

  const handleRemoveCharacterRow = (id: string): void => {
    if (characters.value.length <= 1) return;
    characters.value = characters.value.filter((item) => item.id !== id);
  };

  const handleOpenVoicePicker = (char: DramaCharacterDraft): void => {
    editingCharacterId.value = char.id;
    isVoicePickerOpen.value = true;
  };

  const handleVoiceSelected = (voice: VoiceActorOption): void => {
    const target = characters.value.find((item) => item.id === editingCharacterId.value);
    if (!target) return;
    target.voiceId = voice.id;
  };

  const handlePreviewCharacterVoice = (char: DramaCharacterDraft): void => {
    const voice = getBoundVoice(char.voiceId);
    if (!voice) return;
    playTrack({
      id: voice.id,
      title: voice.label,
      subtitle: `${voice.provider} · ${voice.style}`,
      badge: voice.source === 'design' ? '我的音色' : voice.source === 'clone' ? '音色克隆' : '内置声音',
      duration: voice.designMeta?.previewDurationSec ?? voice.cloneMeta?.previewDurationSec ?? 12,
    });
  };

  const handleCancel = (): void => {
    void router.push({ name: 'dramas' });
  };

  const handleSubmit = async (): Promise<void> => {
    if (isSubmitting.value || step.value !== 2) return;
    const validCharacters = characters.value.filter((item) => item.name.trim().length > 0);
    if (validCharacters.length === 0) {
      toast.warning('请至少填写一个核心角色名称（如旁白或主角）');
      return;
    }

    isSubmitting.value = true;
    try {
      const created = createDramaWithCast({
        title: title.value,
        author: author.value,
        linkedNovelId: selectedNovel.value?.id,
        coverUrl: coverPreviewUrl.value,
        enableWebResearch: selectedNovel.value ? false : isWebResearchEnabled.value,
        worldBible: worldBible.value,
        characters: validCharacters,
      });

      // 创建成功后由剧目持有封面地址，离开向导时不再释放。
      chosenCover.value = '';
      toast.success(`已创建《${created.title}》，作品档案为 ${bibleFileName.value}`);
      await router.push({ name: 'drama-detail', params: { dramaId: created.id } });
    } catch {
      toast.error('未能进入剧目，请检查剧目列表');
    } finally {
      isSubmitting.value = false;
    }
  };

  onBeforeUnmount(() => {
    clearTimeout(researchTimer);
    handleClearCover();
  });

  return {
    sourceTabOptions,
    roleTypeOptions,
    genderOptions,
    ageGroupOptions,
    createSource,
    step,
    currentTrack,
    title,
    author,
    linkedNovelId,
    isWebResearchEnabled,
    coverPreviewUrl,
    hasTitleError,
    hasNovelError,
    isResearching,
    bibleSourceTag,
    worldBible,
    isBibleOpen,
    characters,
    isVoicePickerOpen,
    writableNovels,
    selectedNovel,
    novelVoiceSummary,
    canSkipStepTwo,
    editingCharacter,
    novelOptions,
    previewPaths,
    bibleFileName,
    bibleSummaryLine,
    unboundCoreCount,
    getBoundVoice,
    isCharacterVoicePlaying,
    getNamePlaceholder,
    handleSourceChange,
    handleNovelChange,
    canResetCover,
    handleSelectPreset,
    isCoverLoading,
    handleCoverSelected,
    handleClearCover,
    handlePreviousStep,
    handleNextStep,
    handleSkipResearch,
    handleAddCharacterRow,
    handleRemoveCharacterRow,
    handleOpenVoicePicker,
    handleVoiceSelected,
    handlePreviewCharacterVoice,
    handleCancel,
    isSubmitting,
    handleSubmit,
  };
};
