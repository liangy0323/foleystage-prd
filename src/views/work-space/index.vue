<template>
  <role-review
    v-if="work && extracting"
    :title="work.title"
    :existing="work.characters"
    :excerpts="excerpts"
    :scope="excerpts.length === 1 ? '第一集原稿' : '前 ' + excerpts.length + ' 集原稿'"
    action="加入角色管理"
    retry
    @back="finishExtraction([])"
    @confirm="finishExtraction"
  />
  <book-review
    v-else-if="work && reviewing && pending"
    :existing="work.characters"
    v-model="reviewing"
    :title="work.title"
    resume
    @back="reviewing = undefined"
    @confirm="finishReview"
  />
  <base-page v-else-if="work" @reach-bottom="limit += 50">
    <template #header>
      <base-page-header
        title="作品空间"
        :meta="saveStatus"
        back-label="返回有声剧列表"
        @back="router.push({ name: 'dramas' })"
      >
        <template #actions>
          <base-button size="sm" @click="showCast = true"><base-icon icon="Users" :size="14" />角色管理</base-button>
          <base-button variant="primary" size="sm" @click="handleNew"
            ><base-icon icon="Plus" :size="14" />新增单集</base-button
          >
        </template>
      </base-page-header>
    </template>
    <section class="work-space">
      <drama-hero :drama="work" :duration="duration" />
      <div class="work-space__bar">
        <base-segmented v-model="tab" :options="tabs" aria-label="作品空间" />
        <template v-if="tab === 'episodes' && work.episodes.length">
          <base-input
            v-model="keyword"
            class="work-space__search"
            clearable
            placeholder="搜索集数或标题"
            aria-label="搜索集数或标题"
            ><template #prefix><base-icon icon="Search" :size="14" /></template
          ></base-input>
          <base-select v-model="filter" class="work-space__filter" :options="filters" aria-label="剧集状态" />
        </template>
      </div>
      <section v-if="tab === 'episodes'">
        <div v-if="pending" class="work-space__continue">
          <base-icon icon="BookOpenText" :size="22" />
          <div>
            <strong>{{ pending.fileName || '完整原稿' }} · 待确认分集</strong>
            <p>已保留完整原稿和 {{ pending.parts.length }} 条分集建议</p>
          </div>
          <base-button size="sm" variant="primary" @click="resumeReview">继续确认分集</base-button>
        </div>
        <base-empty
          v-if="!work.episodes.length && !pending"
          title="还没有剧集"
          description="拿到第一集原稿后，可以随时添加。"
        >
          <base-button size="sm" @click="handleNew"><base-icon icon="Plus" :size="14" />添加第一集</base-button>
        </base-empty>
        <base-empty v-else-if="work.episodes.length && !matches.length" title="没有找到符合条件的剧集">
          <base-button
            size="sm"
            @click="
              keyword = '';
              filter = 'all';
            "
            >清空筛选</base-button
          >
        </base-empty>
        <button
          v-for="ep in matches.slice(0, limit)"
          :key="ep.id"
          class="app-card app-card--interactive work-space__episode"
          type="button"
          @click="open(work, ep.id)"
        >
          <b class="u-tabular">第 {{ ep.index }} 集</b>
          <div>
            <strong>{{ episodeDisplayTitle(ep.title) }}</strong>
            <p>{{ ep.sourceText.length.toLocaleString() }} 字 · {{ excerpt(ep) }}</p>
          </div>
          <small :class="{ 'is-ready': stateOf(ep) === 'ready' }"
            >{{ labels[stateOf(ep)] }}{{ ep.durationText !== '00:00' ? ' · ' + ep.durationText : '' }}</small
          >
          <span class="work-space__action"
            >{{ ep.planned ? '开始制作' : '继续制作' }}<base-icon icon="ArrowRight" :size="14"
          /></span>
        </button>
        <p v-if="matches.length > 50" class="work-space__count">
          已显示 {{ Math.min(limit, matches.length) }} / {{ matches.length }} 集
        </p>
      </section>
      <story-partner
        v-else-if="tab === 'outline'"
        :key="work.id"
        v-model:chat="work.outlineChat"
        :work="work"
        @accept="app.updateDramaBible(work.id, $event)"
      />
      <section v-else>
        <div v-if="pending" class="work-space__continue">
          <strong>{{ pending.fileName }} · 待确认分集</strong
          ><base-button variant="primary" size="sm" @click="resumeReview">继续确认分集</base-button>
        </div>
        <div v-else-if="work.manuscripts?.length && book && part">
          <div class="work-space__continue">
            <base-select
              v-model="bookIndex"
              :options="
                work.manuscripts.map((item, i) => ({
                  label: '原稿 ' + (i + 1) + ' · ' + item.body.length + ' 字',
                  value: i,
                }))
              "
              aria-label="选择原稿"
              @update:model-value="index = 0"
            />
            <base-button size="sm" variant="primary" @click="handleProduce(book, part)">{{
              part.episodeId ? '打开本集' : '制作这一集'
            }}</base-button>
          </div>
          <reading-plan v-model="work.manuscripts[bookIndex]!" v-model:index="index" />
        </div>
        <base-empty
          v-else
          title="还没有导入的原稿"
          description="整本导入后可在这里管理分集，单集原文可在导演台对照。"
        />
      </section>
    </section>
    <base-dialog v-model="showCast" title="角色管理" :width="1024" align-center>
      <work-cast :title="work.title" v-model="work.characters" :sources="auditionSources" @change="markEdit(work.id)" />
      <template v-if="excerpts.length" #footer>
        <base-button size="sm" @click="extracting = true"
          ><base-icon icon="Users" :size="14" />从原稿提取角色</base-button
        >
      </template>
    </base-dialog>
  </base-page>
  <base-empty v-else title="没有找到这部作品"
    ><base-button @click="router.replace({ name: 'dramas' })">返回作品列表</base-button></base-empty
  >
</template>
<script setup lang="ts">
import RoleReview from '@/components/business/role-review/index.vue';
import BookReview from '@/components/business/book-review/index.vue';
import { mixChanged } from '@/engine/performance';
import { confirmEpisodes, recordingScope } from '@/engine/production';
import DramaHero from '@/views/drama-detail/components/drama-hero/index.vue';
import StoryPartner from '@/components/business/story-partner/index.vue';
import { applyReviewedRoles } from '@/engine/role-suggestions';
import WorkCast from '@/components/business/work-cast/index.vue';
import ReadingPlan from '@/components/business/reading-plan/index.vue';
import { useProduction } from '@/composables';
import { useAppStore } from '@/stores';
import { formatDramaDuration, episodeDisplayTitle, getEpisodeTrack } from '@/utils';
import type { Manuscript, ReadingPart, DramaEpisode, DramaCharacter } from '@/types';

const route = useRoute(),
  router = useRouter();
const { produce, open } = useProduction();
const app = useAppStore();
const { saveStatus } = storeToRefs(app);
const { getDramaById, markEdit } = app;
const work = computed(() => getDramaById(String(route.params.dramaId)));
const tab = ref('episodes');
const bookIndex = ref(0),
  index = ref(0);
const book = computed(() => work.value?.manuscripts?.[bookIndex.value]);
const part = computed(() => book.value?.parts[index.value]);
const tabs = computed(() => [
  { label: '剧集 ' + (work.value?.episodes.length ?? 0), value: 'episodes' },
  { label: '故事档案', value: 'outline' },
  ...(work.value?.manuscripts?.length ? [{ label: '原稿目录', value: 'books' }] : []),
]);
const duration = computed(() => {
  const current = work.value;
  const total = current?.episodes.reduce((sum, ep) => sum + (getEpisodeTrack(current, ep)?.duration ?? 0), 0);
  return total ? formatDramaDuration(total) : '';
});
const showCast = ref(false);
const extracting = ref(false);
const excerpts = computed(() => work.value?.episodes.slice(0, 3).map((ep) => ep.sourceText.slice(0, 4000)) ?? []);
const auditionSources = computed(
  () => work.value?.episodes.slice(0, 3).map((ep, i) => ep.production?.lines ?? excerpts.value[i]!) ?? []
);
const finishExtraction = (roles: DramaCharacter[]) => {
  if (work.value && roles.length) {
    applyReviewedRoles(work.value.characters, roles);
    markEdit(work.value.id);
  }
  extracting.value = false;
  showCast.value = true;
};
const pending = computed(() => work.value?.manuscripts?.find((item) => item.pendingReview));
const reviewing = ref<Manuscript>();
const resumeReview = () => {
  if (pending.value) reviewing.value = structuredClone(toRaw(pending.value));
};
const finishReview = (roles: DramaCharacter[]) => {
  if (!work.value || !reviewing.value || !pending.value) return;
  Object.assign(pending.value, reviewing.value);
  confirmEpisodes(work.value, pending.value);
  applyReviewedRoles(work.value.characters, roles);
  markEdit(work.value.id);
  reviewing.value = undefined;
  tab.value = 'episodes';
  filter.value = 'all';
  keyword.value = '';
};
const handleNew = () => router.push({ name: 'episode-create', params: { dramaId: work.value?.id } });
const limit = ref(50),
  keyword = ref(''),
  filter = ref('all');
const labels = { planned: '未开始', draft: '待配音', ready: '已生成', changed: '待更新' };
const filters = [
  { label: '全部状态', value: 'all' },
  ...Object.entries(labels).map(([value, label]) => ({ value, label })),
];
const stateOf = (ep: DramaEpisode): keyof typeof labels => {
  if (ep.planned) return 'planned';
  const p = ep.production,
    take = p?.takes[p.selected];
  if (p && take && (recordingScope(p.lines, take).length || mixChanged(p.lines, take) || p.trials?.length))
    return 'changed';
  return take || ep.durationText !== '00:00' ? 'ready' : 'draft';
};
const excerpt = (ep: DramaEpisode) =>
  ep.sourceText
    .slice(0, 170)
    .replace(/^\s*(?:#+\s*)?第[\d零〇一二三四五六七八九十百千万两\s]+[章节回集卷][^\r\n]*[\r\n]+/u, '')
    .trim();
const matches = computed(() => {
  const q = keyword.value.trim().toLowerCase();
  return (
    work.value?.episodes.filter(
      (ep) =>
        (filter.value === 'all' || filter.value === stateOf(ep)) &&
        (!q || ep.title.toLowerCase().includes(q) || String(ep.index) === q)
    ) ?? []
  );
});
watch([keyword, filter, tab], () => {
  limit.value = 50;
});
const handleProduce = (book: Manuscript, part: ReadingPart) => {
  if (!work.value) return;
  const text = book.body.slice(part.start, part.end);
  void produce(work.value, part.title, text, part);
};
</script>
<style lang="scss" src="./index.scss" scoped></style>
