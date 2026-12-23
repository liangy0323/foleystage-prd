<template>
  <episode-stage v-if="work && episode" :key="episode.id" :work="work" :episode="episode" />
  <base-empty v-else title="没有找到这一集"
    ><base-button @click="router.replace({ name: 'dramas' })">返回作品列表</base-button></base-empty
  >
</template>
<script setup lang="ts">
import EpisodeStage from './episode-stage.vue';
import { useAppStore } from '@/stores';
const route = useRoute(),
  router = useRouter();
const { getDramaById, getEpisodeById } = useAppStore();
const work = computed(() => getDramaById(String(route.params.dramaId)));
const episode = computed(() => getEpisodeById(String(route.params.dramaId), String(route.params.episodeId)));
</script>
