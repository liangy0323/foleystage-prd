import type { EntryCardId, EntryCardItem, RecentWorkCard } from '@/types';
import dramaArt from '@/assets/images/home/studio-drama.svg';
import originalArt from '@/assets/images/home/studio-original.svg';
import voiceDesignArt from '@/assets/images/home/studio-voice-design.svg';
import { formatChapterHeading } from '@/engine/novel-quality';
import { useAppStore } from '@/stores';
import { studioAvatars } from '@/utils';

/**
 * 根据最近编辑记录生成创作入口、续作链接与工作室统计。
 */
export const useDramaList = () => {
  const router = useRouter();
  const appStore = useAppStore();
  const { dramas, novels, lastEdit, lastEditedUnit, createdNovels, createdDramas, voiceActors } = storeToRefs(appStore);

  const isPreviewEmpty = ref(false);
  const hasProjects = computed(() => Boolean(dramas.value.length || novels.value.length));

  const latest = <T extends Pick<RecentWorkCard, 'id'>>(items: T[]): T | undefined => {
    return items.reduce<T | undefined>((previous, item) => {
      if (!previous || (lastEdit.value[item.id] ?? 0) > (lastEdit.value[previous.id] ?? 0)) return item;
      return previous;
    }, undefined);
  };

  const recent = computed<RecentWorkCard[]>(() => {
    const writingNovels = novels.value.filter((item) => item.stage !== 'ideating');
    const novel = latest(writingNovels);
    const drama = latest(dramas.value);
    const items: RecentWorkCard[] = [];

    if (drama) {
      const latestEp = drama.episodes.find((ep) => ep.id === lastEditedUnit.value[drama.id]) ?? drama.episodes.at(-1);
      items.push({
        id: drama.id,
        type: 'drama',
        kind: '有声剧',
        title: drama.title,
        coverUrl: drama.coverUrl,
        updatedAt: drama.updatedAt,
        latestUnit: latestEp ? latestEp.title : '暂无单集',
        route: { name: 'drama-detail', params: { dramaId: drama.id } },
        quickRoute: latestEp
          ? { name: 'episode', params: { dramaId: drama.id, episodeId: latestEp.id } }
          : { name: 'drama-detail', params: { dramaId: drama.id } },
        quickLabel: latestEp ? '继续制作' : '进入剧目',
      });
    }

    if (novel) {
      const latestChapter =
        novel.chapters.find((chapter) => chapter.id === lastEditedUnit.value[novel.id]) ?? novel.chapters.at(-1);
      const detailRoute = {
        name: 'novel-detail',
        params: { novelId: novel.id },
      };
      const editorRoute = {
        name: 'novel-editor',
        params: { novelId: novel.id },
        query: latestChapter ? { chapter: latestChapter.id } : undefined,
      };
      items.push({
        id: novel.id,
        type: 'novel',
        kind: '小说',
        title: novel.title,
        coverUrl: novel.coverUrl,
        updatedAt: novel.updatedAt,
        latestUnit: latestChapter ? formatChapterHeading(latestChapter.index, latestChapter.title) : '暂未新建章节',
        route: detailRoute,
        quickRoute: editorRoute,
        quickLabel: '继续写作',
      });
    }

    return items.sort((a, b) => (lastEdit.value[b.id] ?? 0) - (lastEdit.value[a.id] ?? 0));
  });

  const totals = computed(
    () =>
      [
        { name: 'novels', art: studioAvatars.novel, label: '累计创作小说', value: createdNovels.value, unit: '本' },
        { name: 'dramas', art: studioAvatars.drama, label: '累计创作有声剧', value: createdDramas.value, unit: '部' },
        {
          name: 'voice-clone',
          art: studioAvatars.voice,
          label: '我的个人音色',
          value: voiceActors.value.filter((actor) => actor.source === 'design' || actor.source === 'clone').length,
          unit: '个',
        },
      ] as const
  );

  const entryCards: readonly EntryCardItem[] = [
    {
      id: 'drama',
      art: dramaArt,
      title: '有声剧制作',
      desc: '给角色配音，为场景拟音',
      cta: '开始制作',
    },
    {
      id: 'novel-original',
      art: originalArt,
      title: 'AI 原创小说',
      desc: '从一句灵感，写出第一章',
      cta: '开始创作',
    },
    {
      id: 'voice-clone',
      art: voiceDesignArt,
      title: '音色设计',
      desc: '文字捏出专属声线，或录制干声复刻',
      cta: '开始设计',
    },
  ];

  const handleCardAction = (cardId: EntryCardId): void => {
    if (cardId === 'drama') {
      void router.push({ name: 'drama-create' });
      return;
    }
    if (cardId === 'voice-clone') {
      void router.push({ name: 'voice-clone', query: { action: 'design' } });
      return;
    }
    void router.push({ name: 'novel-create' });
  };

  return { dramas, novels, isPreviewEmpty, hasProjects, recent, totals, entryCards, handleCardAction };
};
