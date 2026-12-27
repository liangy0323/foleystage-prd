<template>
  <studio-progress
    v-if="work && episode && returning && isPending(returning) && jobs.jobs.includes(returning)"
    :job="returning"
  />
  <episode-stage v-else-if="work && episode" :key="episode.id" :work="work" :episode="episode" />
  <base-empty v-else title="没有找到这一集"
    ><base-button @click="router.replace({ name: 'dramas' })">返回作品列表</base-button></base-empty
  >
</template>
<script setup lang="ts">
import EpisodeStage from './episode-stage.vue';
import StudioProgress from './studio-progress.vue';
import { useAppStore, useStudioTasks, isPending } from '@/stores';
const route = useRoute(),
  router = useRouter();
const { getDramaById, getEpisodeById } = useAppStore();
const work = computed(() => getDramaById(String(route.params.dramaId)));
const episode = computed(() => getEpisodeById(String(route.params.dramaId), String(route.params.episodeId)));
// 重返正在制作的单集只挂载进度，完成后再从最新版本进入导演台。
const jobs = useStudioTasks();
const returning = jobs.find(String(route.params.dramaId), String(route.params.episodeId));
if (returning && !isPending(returning)) jobs.cancel(returning);
</script>
