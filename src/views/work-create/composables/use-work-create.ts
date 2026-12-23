import { initialArchive, withArchiveCast } from '@/engine/story-archive';
import { applyReviewedRoles } from '@/engine/role-suggestions';
import { confirmEpisodes, readManuscript, sampleBook, suggestedTitle } from '@/engine/production';
import { useCoverImage, useProduction, toast } from '@/composables';
import { useAppStore } from '@/stores';
import { COVER_PRESETS } from '@/utils';
import type { Manuscript, DramaCharacter } from '@/types';

export const useWorkCreate = () => {
  const router = useRouter(),
    route = useRoute();
  const { getDramaById, createDramaWithCast } = useAppStore();
  const { produce } = useProduction();
  const { loadCover, isCoverLoading, cancelCover } = useCoverImage();
  const work = computed(() => getDramaById(String(route.params.dramaId)));
  const title = ref(''),
    author = ref(''),
    brief = ref(''),
    research = ref(''),
    cover = ref('');
  const raw = ref(''),
    book = ref<Manuscript>(),
    reviewing = ref(false);
  watch([title, author], () => {
    if (!research.value) return;
    if (brief.value === research.value) brief.value = '';
    research.value = '';
  });
  // 查书结果经用户确认或读入原稿后即形成首版，建剧只把这份档案交给作品空间。
  const archive = ref('');
  watchEffect(() => {
    archive.value = initialArchive({ book: book.value, research: research.value, description: brief.value });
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
  const importText = (body: string, name: string) => {
    if (work.value) {
      raw.value = body;
      return;
    }
    const parsed = readManuscript(body);
    parsed.fileName = name;
    for (const part of parsed.parts) part.title = suggestedTitle(part.title);
    book.value = parsed;
    if (!title.value.trim()) title.value = name.replace(/\.[^.]+$/, '');
  };
  const handleFile = async (picked?: File) => {
    if (!picked || busy.value) return;
    if (file.value) file.value.value = '';
    if (!/\.(txt|md|markdown)$/i.test(picked.name)) return toast.info('请选择 TXT 或 Markdown 文件');
    busy.value = true;
    try {
      const body = new TextDecoder('utf-8', { fatal: true }).decode(await picked.arrayBuffer());
      if (!body.trim()) throw new Error();
      importText(body, picked.name);
    } catch {
      toast.error('没有读到正文，请使用 UTF-8 编码的 TXT 或 Markdown 文件');
    } finally {
      busy.value = false;
    }
  };
  const handleSample = () => {
    if (work.value) {
      raw.value = sampleBook.slice(0, readManuscript(sampleBook).parts[0]!.end);
      return;
    }
    importText(sampleBook, '停摆的钟.txt');
  };
  const handleBack = () => {
    if (reviewing.value) {
      reviewing.value = false;
      return;
    }
    if (work.value) void router.push({ name: 'drama-detail', params: { dramaId: work.value.id } });
    else void router.push({ name: 'dramas' });
  };
  const handleNext = async (skip = false, roles: DramaCharacter[] = []) => {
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
    if (book.value && !reviewing.value) {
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
    if (book.value) {
      target.manuscripts = [book.value];
      if (skip) book.value.pendingReview = true;
      else confirmEpisodes(target, book.value);
    }
    await router.replace({ name: 'drama-detail', params: { dramaId: target.id } });
  };
  onBeforeUnmount(() => handleCover());
  return {
    work,
    title,
    author,
    brief,
    research,
    cover,
    raw,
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
