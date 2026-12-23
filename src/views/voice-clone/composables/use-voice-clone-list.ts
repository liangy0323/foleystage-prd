import { useVoicePages } from './use-voice-pages';
import { confirmDialog, toast, useAudioPlayer } from '@/composables';
import { useAppStore } from '@/stores';
import type { VoiceActorOption } from '@/types';
import { matchesVoice, projectAvatar, voiceAgeOptions, voiceGenderOptions } from '@/utils';

const sources = [
  { value: 'design', label: '我的音色' },
  { value: 'preset', label: '内置声音' },
  { value: 'clone', label: '音色克隆' },
] as const;

/** 页签只区分音色来源，试听和编辑共享同一条档案。 */
export const useVoiceCloneList = () => {
  const route = useRoute();
  const router = useRouter();
  const app = useAppStore();
  const player = useAudioPlayer();
  const activeTab = ref<VoiceActorOption['source']>(
    route.query.action === 'design'
      ? 'design'
      : (sources.find((tab) => tab.value === route.query.tab)?.value ?? 'design')
  );
  const isDesignDialogOpen = ref(route.query.action === 'design');
  const editingVoice = ref<VoiceActorOption>();
  const isDetailOpen = ref(false);
  const ageOptions = [{ value: 'all', label: '年龄' }, ...voiceAgeOptions];
  const genderOptions = [{ value: 'all', label: '性别' }, ...voiceGenderOptions];
  const age = ref('all');
  const gender = ref('all');
  const keyword = ref('');
  const tabs = computed(() =>
    sources.map((tab) => ({ ...tab, count: app.voiceActors.filter((v) => v.source === tab.value).length }))
  );
  const voices = computed(() => app.voiceActors.filter((voice) => voice.source === activeTab.value));
  const filtered = computed(() =>
    voices.value.filter(
      (voice) =>
        (age.value === 'all' || voice.ageGroup === age.value) &&
        (gender.value === 'all' || voice.gender === gender.value) &&
        matchesVoice(voice, keyword.value)
    )
  );
  const { rows, hasMore, loadMore, selectedIds, selected, allSelected, toggleAll, resetPage } = useVoicePages(filtered);
  const batching = ref(false);
  const exitBatch = () => {
    batching.value = false;
    selectedIds.value.clear();
  };
  const beginBatch = () => {
    if (activeTab.value !== 'preset') batching.value = true;
  };

  /** 确认弹框仅使用当次选择快照。确认时还要核对来源、列表和绑定对象，避免跨页误删。 */
  const remove = async (single?: VoiceActorOption) => {
    const targets = single ? [single] : selected.value;
    if (!targets.length || targets.some((voice) => voice.source === 'preset')) return;
    const bindings = targets.flatMap((voice) => app.getVoiceBindings(voice.id));
    const examples = bindings
      .slice(0, 3)
      .map((item) => `《${item.dramaTitle}》·${item.characterName}`)
      .join('、');
    const impact = bindings.length
      ? `将解除${examples}${bindings.length > 3 ? '等' : ''}共 ${bindings.length} 处角色绑定。`
      : '';
    const confirmed = await confirmDialog({
      type: 'danger',
      title: single ? '删除音色' : '批量删除音色',
      message:
        (single ? `确定删除「${single.label}」吗？` : `确定删除已选的 ${targets.length} 个音色吗？`) +
        impact +
        '仅移除本地演示数据。',
      confirmText: '确认删除',
    });
    if (!confirmed) return;
    const current = new Set(single ? rows.value : selected.value);
    if (
      targets.some(
        (voice) => !current.has(voice) || voice.source !== activeTab.value || app.getVoiceActorById(voice.id) !== voice
      )
    )
      return;
    if (targets.some((voice) => player.isTrackActive(voice.id))) player.closePlayer();
    app.deletePersonalVoices(targets.map((voice) => voice.id));
    exitBatch();
    toast.success(single ? `已删除音色「${single.label}」` : `已删除 ${targets.length} 个音色`);
  };

  const reset = () => {
    age.value = 'all';
    gender.value = 'all';
    keyword.value = '';
  };
  watch(activeTab, () => {
    exitBatch();
    reset();
  });
  watch([activeTab, age, gender, keyword], resetPage);
  onBeforeUnmount(exitBatch);
  watch(isDesignDialogOpen, (open) => {
    if (!open && route.query.action === 'design') void router.replace({ query: { ...route.query, action: undefined } });
  });
  const openClone = () => {
    void router.push({ name: 'voice-clone-create' });
  };
  const openDetail = (voice: VoiceActorOption) => {
    editingVoice.value = voice;
    isDetailOpen.value = true;
  };
  const preview = (voice: VoiceActorOption) => {
    const meta = voice.designMeta ?? voice.cloneMeta;
    player.playTrack({
      id: voice.id,
      title: voice.label,
      subtitle: meta?.previewText || voice.style,
      badge: sources.find((tab) => tab.value === voice.source)?.label,
      coverUrl: meta?.coverUrl || projectAvatar(voice.id),
      duration: meta?.previewDurationSec ?? 10,
      audioUrl: meta?.previewAudioUrl,
    });
  };
  return {
    player,
    activeTab,
    tabs,
    isDesignDialogOpen,
    isDetailOpen,
    editingVoice,
    voices,
    rows,
    hasMore,
    loadMore,
    selectedIds,
    selected,
    allSelected,
    toggleAll,
    batching,
    beginBatch,
    exitBatch,
    remove,
    age,
    gender,
    ageOptions,
    genderOptions,
    keyword,
    reset,
    openClone,
    openDetail,
    preview,
  };
};
