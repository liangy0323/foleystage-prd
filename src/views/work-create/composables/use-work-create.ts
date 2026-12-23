import { initialArchive, withArchiveCast } from '@/engine/story-archive';
import { applyReviewedRoles } from '@/engine/role-suggestions';
import { confirmEpisodes, readManuscript, sampleBook, sampleChapter, suggestedTitle } from '@/engine/production';
import { useCoverImage, useProduction, toast } from '@/composables';
import { useAppStore } from '@/stores';
import { COVER_PRESETS } from '@/utils';
import type { Manuscript, DramaCharacter, DramaProject } from '@/types';

export const useWorkCreate = () => {
  const router = useRouter(),
    route = useRoute();
  const { getDramaById, createDramaWithCast } = useAppStore();
  const { produce } = useProduction();
  const { loadCover, isCoverLoading, cancelCover } = useCoverImage();
  const work = computed(() => getDramaById(String(route.params.dramaId)));
  const mode = ref<NonNullable<DramaProject['adaptation']>>('有声剧改编');
  const entry = route.query.scope === 'book' ? '整本导入' : route.query.scope === 'single' ? '单集制作' : '';
  const editingSplit = ref(false);
  const editingMode = ref(false);
  const split = ref(false);
  const fileName = ref('');
  const episodeTitle = ref('');
  const suggested = ref('');
  const title = ref(''),
    author = ref(''),
    brief = ref(''),
    research = ref(''),
    cover = ref('');
  const raw = ref(''),
    book = ref<Manuscript>(),
    reviewing = ref(false);
  const hasText = computed(() => !!raw.value.trim());
  const demo = computed(() => !work.value && raw.value === sampleChapter && mode.value === '有声剧改编');
  const parsed = computed(() => readManuscript(raw.value));
  const single = computed(() => !work.value && hasText.value && !split.value);
  const handleText = (text: string, name = '') => {
    raw.value = text;
    if (work.value) return;
    if (name || !text.trim()) fileName.value = name;
    book.value = undefined;
    if (!text.trim()) {
      if (title.value === suggested.value) title.value = '';
      suggested.value = '';
      editingSplit.value = false;
      split.value = false;
      editingMode.value = false;
      return;
    }
    if (!editingSplit.value) split.value = entry ? entry === '整本导入' : parsed.value.parts.length > 1;
    if (!editingMode.value) {
      mode.value = /^(?:旁白|[^\n。！？：:]{1,14})[：:]\s*\S/mu.test(text) ? '按剧本制作' : '有声剧改编';
    }
    if (!title.value.trim() || title.value === suggested.value)
      title.value = suggested.value =
        fileName.value.replace(/\.[^.]+$/, '') ||
        text.match(/^(?:#\s+|《)([^》\n]{1,36})(?:》|$)/mu)?.[1]?.trim() ||
        '';
  };
  watch([title, author], () => {
    if (!research.value) return;
    if (brief.value === research.value) brief.value = '';
    research.value = '';
  });
  // 查书结果经用户确认或读入原稿后即形成首版，建剧只把这份档案交给作品空间。
  const archive = ref('');
  watchEffect(() => {
    archive.value = initialArchive({
      book: split.value ? book.value : undefined,
      firstEpisode: single.value ? raw.value : undefined,
      research: research.value,
      description: brief.value,
    });
  });
  const file = useTemplateRef<HTMLInputElement>('file');
  const busy = ref(false);
  const canContinue = computed(
    () =>
      !busy.value &&
      !isCoverLoading.value &&
      (work.value ? !!raw.value.trim() : !!title.value.trim() && !route.params.dramaId)
  );
  const handleCover = (url = '') => {
    cancelCover();
    if (cover.value.startsWith('blob:')) URL.revokeObjectURL(cover.value);
    cover.value = url;
  };
  const handleUpload = async (image: File) => {
    const url = await loadCover(image);
    if (url) handleCover(url);
  };
  const handleFile = async (picked?: File) => {
    if (!picked || busy.value) return;
    if (file.value) file.value.value = '';
    if (!/\.(txt|md|markdown)$/i.test(picked.name)) return toast.info('请选择 TXT 或 Markdown 文件');
    busy.value = true;
    try {
      const body = new TextDecoder('utf-8', { fatal: true }).decode(await picked.arrayBuffer());
      if (!body.trim()) throw new Error();
      handleText(body, picked.name);
    } catch {
      toast.error('没有读到正文，请使用 UTF-8 编码的 TXT 或 Markdown 文件');
    } finally {
      busy.value = false;
    }
  };
  const handleSample = (full = false) => {
    editingMode.value = false;
    editingSplit.value = false;
    handleText(full ? sampleBook : sampleChapter, '停摆的钟.txt');
    mode.value = '有声剧改编';
  };
  const handleBack = () => {
    if (reviewing.value) {
      reviewing.value = false;
      return;
    }
    if (work.value) void router.push({ name: 'drama-detail', params: { dramaId: work.value.id } });
    else void router.push({ name: 'dramas' });
  };
  const handleNext = async (skip = false, roles: DramaCharacter[] = [], first = false) => {
    if (!canContinue.value) return;
    if (work.value) {
      if (!work.value.episodes.length && !reviewing.value) {
        reviewing.value = true;
        return;
      }
      busy.value = true;
      applyReviewedRoles(work.value.characters, roles);
      await produce(work.value, title.value, raw.value);
      busy.value = false;
      return;
    }
    if (split.value && hasText.value && !reviewing.value) {
      if (!book.value) {
        const manuscript = parsed.value;
        manuscript.fileName = fileName.value || title.value.trim();
        for (const part of manuscript.parts) part.title = suggestedTitle(part.title);
        book.value = manuscript;
      }
      reviewing.value = true;
      return;
    }
    busy.value = true;
    const target = createDramaWithCast({
      title: title.value,
      author: author.value,
      description: brief.value,
      worldBible: withArchiveCast(archive.value, roles),
      enableWebResearch: false,
      characters: roles,
      coverUrl: cover.value || COVER_PRESETS[0].src,
    });
    cover.value = '';
    if (hasText.value) target.adaptation = mode.value;
    if (single.value) {
      const part = parsed.value.parts[0];
      const name = part && part.title !== '未命名' ? suggestedTitle(part.title) : title.value.trim();
      await produce(target, episodeTitle.value.trim() || name, raw.value);
      return;
    }
    if (book.value) {
      target.manuscripts = [book.value];
      if (first) {
        const part = book.value.parts.find((item) => !item.excluded)!;
        await produce(target, part.title, book.value.body.slice(part.start, part.end), part);
        return;
      }
      if (skip) book.value.pendingReview = true;
      else confirmEpisodes(target, book.value);
    }
    await router.replace({ name: 'drama-detail', params: { dramaId: target.id } });
  };
  onBeforeUnmount(() => handleCover());
  return {
    work,
    entry,
    title,
    author,
    brief,
    research,
    cover,
    raw,
    episodeTitle,
    mode,
    editingMode,
    editingSplit,
    fileName,
    parsed,
    split,
    single,
    demo,
    hasText,
    handleText,
    book,
    reviewing,
    busy,
    canContinue,
    isCoverLoading,
    defaultCover: COVER_PRESETS[0].src,
    handleCover,
    handleUpload,
    handleFile,
    handleSample,
    handleBack,
    handleNext,
    chooseFile: () => file.value?.click(),
  };
};
