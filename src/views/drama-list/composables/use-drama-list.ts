import { toast } from '@/composables';
import type { EntryCardId, EntryCardItem } from '@/types';
import dramaArt from '@/assets/images/home/studio-drama.svg';
import originalArt from '@/assets/images/home/studio-original.svg';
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
      id: 'drama',
      art: dramaArt,
      title: '自带原稿',
      desc: '从已有小说或剧本开始制作',
      cta: '开始制作',
    },
    {
      id: 'novel-original',
      art: originalArt,
      title: '灵感原创',
      desc: '从一句灵感，写出第一集',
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
      void router.push({ name: 'drama-create', query: { from: 'import' } });
      return;
    }
    if (cardId === 'voice-clone') {
      void router.push({ name: 'voice-clone', query: { action: 'design' } });
      return;
    }
    toast.info('暂未规划');
  };

  return { isPreviewEmpty, hasProjects, recent, totals, entryCards, handleCardAction };
};
