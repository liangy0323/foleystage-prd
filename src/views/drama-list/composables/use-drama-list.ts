import type { EntryCardId, EntryCardItem } from '@/types';
import bookArt from '@/assets/images/home/studio-book.svg';
import dramaArt from '@/assets/images/home/studio-drama.svg';
import voiceDesignArt from '@/assets/images/home/studio-voice-design.svg';
import { useAppStore, useAssetsStore } from '@/stores';
import { recentWorks, studioAvatars } from '@/utils';

/**
 * 根据最近编辑记录生成创作入口、续作链接与工作室统计。
 */
export const useDramaList = () => {
  const router = useRouter();
  const appStore = useAppStore();
  const assets = useAssetsStore();
  const { dramas, lastEdit, lastEditedUnit, voiceActors } = storeToRefs(appStore);

  const isPreviewEmpty = ref(false);
  const hasProjects = computed(() => Boolean(dramas.value.length));

  const recent = computed(() => recentWorks(dramas.value, lastEdit.value, lastEditedUnit.value));

  const totals = computed(
    () =>
      [
        { name: 'dramas', art: studioAvatars.drama, label: '我的有声剧', value: dramas.value.length, unit: '部' },
        {
          name: 'assets',
          art: studioAvatars.assets,
          label: '我的素材',
          bgm: assets.bgmItems.length,
          sfx: assets.sfxItems.length,
        },
        {
          name: 'voice-clone',
          art: studioAvatars.voice,
          label: '我的音色',
          value: voiceActors.value.filter((actor) => actor.source === 'design' || actor.source === 'clone').length,
          unit: '个',
        },
      ] as const
  );

  const entryCards: readonly EntryCardItem[] = [
    {
      id: 'book',
      art: bookArt,
      title: '整本导入',
      desc: '导入整本原稿，按章分集',
      cta: '导入原稿',
    },
    {
      id: 'single',
      art: dramaArt,
      title: '单集制作',
      desc: '粘贴一集剧本，直接配戏',
      cta: '开始制作',
    },
    {
      id: 'voice-clone',
      art: voiceDesignArt,
      title: '音色设计',
      desc: '设计专属声线，或复刻干声',
      cta: '开始设计',
    },
  ];

  const handleCardAction = (cardId: EntryCardId): void => {
    if (cardId !== 'voice-clone') {
      void router.push({ name: 'drama-create', query: { scope: cardId } });
      return;
    }
    void router.push({ name: 'voice-clone', query: { action: 'design' } });
  };

  return { isPreviewEmpty, hasProjects, recent, totals, entryCards, handleCardAction };
};
