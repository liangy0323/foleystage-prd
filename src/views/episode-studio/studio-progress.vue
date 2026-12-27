<template>
  <section class="studio-progress" :aria-label="heading">
    <div class="studio-progress__body">
      <div class="studio-progress__orb" aria-hidden="true">
        <base-crystal-loading v-if="!paused && !complete" :canvas-size="240" />
        <span v-else class="studio-progress__mark">
          <base-icon :icon="complete ? 'Check' : 'Pause'" :size="36" />
        </span>
      </div>
      <h2 aria-live="polite">{{ heading }}</h2>
      <p class="studio-progress__title" :title="title">{{ title }}</p>

      <div class="studio-progress__card">
        <header class="studio-progress__head">
          <base-icon icon="AudioLines" :size="18" />
          <strong>{{ task.phase }}</strong>
          <span class="studio-progress__count u-tabular">已完成 {{ index }} / {{ tasks.length }} 项</span>
          <span class="studio-progress__clock u-tabular"><base-icon icon="Clock" :size="13" />{{ elapsed }}</span>
        </header>
        <div
          class="studio-progress__track"
          role="progressbar"
          aria-label="总任务进度"
          aria-valuemin="0"
          :aria-valuemax="tasks.length"
          :aria-valuenow="index"
        >
          <span :style="{ width: percent + '%' }" />
        </div>
        <div class="studio-progress__window">
          <ol
            class="studio-progress__list"
            :style="{ transform: 'translateY(calc(-1 * var(--row-height) * ' + offset + '))' }"
          >
            <li
              v-for="(item, i) in tasks"
              :key="i"
              class="studio-progress__row"
              :class="{ 'studio-progress__row--current': i === index, 'studio-progress__row--done': i < index }"
              :aria-current="i === index ? 'step' : undefined"
              :aria-hidden="i < offset || i >= offset + 5"
            >
              <base-icon v-if="i < index" icon="Check" :size="14" />
              <span v-else class="studio-progress__dot" />
              <span class="studio-progress__label">{{ item.label }}</span>
              <span class="studio-progress__detail" :title="item.detail">{{ item.detail }}</span>
              <span v-if="i === index && !paused" class="studio-progress__wave" aria-hidden="true"
                ><i v-for="n in 5" :key="n"
              /></span>
            </li>
          </ol>
        </div>
        <footer class="studio-progress__footer">
          <span :title="note">{{ note }}</span>
          <span>本地演示</span>
        </footer>
      </div>

      <div class="studio-progress__actions">
        <button
          v-if="!paused && !complete"
          type="button"
          class="studio-progress__stop"
          :aria-label="stopLabel"
          :title="stopLabel"
          @click="handleStop"
        >
          <base-icon icon="Square" :size="13" fill="currentColor" />
        </button>
        <template v-else>
          <base-button @click="emit('back')">{{ preview ? '返回作品列表' : '返回作品空间' }}</base-button>
          <base-button variant="primary" @click="handleResume">
            <base-icon :icon="complete ? 'RotateCcw' : 'Play'" :size="14" />
            {{ complete ? '重新演示' : mode === 'prepare' ? '继续准备' : '继续演示' }}
          </base-button>
        </template>
      </div>
    </div>
  </section>
</template>

<script setup lang="ts">
import type { StudioTask } from './composables/use-studio-progress';

const props = defineProps<{
  title: string;
  note: string;
  mode: 'prepare' | 'record' | 'remix' | 'export';
  tasks: StudioTask[];
  preview?: boolean;
}>();
const emit = defineEmits<{ complete: []; stop: []; back: [] }>();
const paused = ref(false);
const ms = ref(0);
const index = ref(0);
const complete = computed(() => index.value >= props.tasks.length);
const task = computed(() => props.tasks[Math.min(index.value, props.tasks.length - 1)]!);
const offset = computed(() => Math.max(0, Math.min(index.value - 3, props.tasks.length - 5)));
const elapsed = computed(() =>
  [Math.floor(ms.value / 60000), Math.floor(ms.value / 1000) % 60].map((n) => String(n).padStart(2, '0')).join(':')
);
const stopLabel = computed(() => {
  if (props.mode === 'prepare') return '停止准备';
  return props.mode === 'export' ? '取消导出' : '停止后续制作';
});
const heading = computed(() => {
  if (complete.value) return props.mode === 'prepare' ? '本集剧本已准备好' : '演示已完成';
  if (paused.value) return props.mode === 'prepare' ? '本集准备已暂停' : '演示已暂停';
  if (props.mode === 'prepare') return '正在准备本集剧本';
  if (props.mode === 'export') return '正在导出成片';
  if (task.value.phase === '配音检查') return '正在检查配音条件';
  if (task.value.phase === '独立音效') return '正在准备独立音效';
  return task.value.phase === '人声合成' ? '正在生成配音' : '正在完成混音';
});

// 用同一时钟驱动演示任务和计时，暂停时间不计入进度。
const completedMs = ref(0);
const percent = computed(() => {
  const fraction = complete.value ? 0 : (ms.value - completedMs.value) / task.value.duration;
  return ((index.value + fraction) / props.tasks.length) * 100;
});
let timer: ReturnType<typeof setInterval> | undefined;
const stopTimer = () => clearInterval(timer);
const handleStop = () => {
  stopTimer();
  if (props.mode === 'prepare' || props.preview) paused.value = true;
  else emit('stop');
};
const handleResume = () => {
  stopTimer();
  if (complete.value) {
    ms.value = 0;
    index.value = 0;
    completedMs.value = 0;
  }
  paused.value = false;
  const started = performance.now() - ms.value;
  timer = setInterval(() => {
    ms.value = performance.now() - started;
    while (!complete.value && ms.value >= completedMs.value + task.value.duration) {
      completedMs.value += task.value.duration;
      index.value++;
    }
    if (complete.value) {
      stopTimer();
      emit('complete');
    }
  }, 100);
};
onMounted(handleResume);
onBeforeUnmount(stopTimer);
</script>

<style lang="scss" src="./studio-progress.scss" scoped />
