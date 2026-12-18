<template>
  <base-page>
    <template #header>
      <base-page-header :title="$route.meta.title" />
    </template>

    <section class="route-placeholder" aria-label="音色克隆占位页">
      <h1 class="route-placeholder__title">音色克隆</h1>
      <p class="route-placeholder__desc">页面占位，功能待规划</p>
    </section>
  </base-page>
</template>

<script setup lang="ts"></script>

<style lang="scss" scoped>
.route-placeholder {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 8px;
  min-height: 360px;
  text-align: center;

  &__title {
    font-size: var(--font-size-display);
    font-weight: 600;
    color: var(--text-primary);
  }

  &__desc {
    font-size: var(--font-size-sm);
    color: var(--text-muted);
  }
}
</style>
