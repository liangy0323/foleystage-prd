<template>
  <router-view />
  <global-audio-player />
  <base-toast />
  <base-confirm />
</template>

<script setup lang="ts">
import GlobalAudioPlayer from '@/components/business/global-audio-player/index.vue';
</script>

<style lang="scss"></style>
