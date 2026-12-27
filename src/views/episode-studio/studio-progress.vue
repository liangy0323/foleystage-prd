<template>
  <section class="studio-progress" :aria-label="heading">
    <div class="studio-progress__body">
      <div ref="orb" class="studio-progress__orb" aria-hidden="true">
        <base-crystal-loading v-if="!paused && !complete && !queued" :canvas-size="240" />
        <span v-else class="studio-progress__mark">
          <base-icon :icon="complete ? 'Check' : queued ? 'Clock' : 'Pause'" :size="36" />
        </span>
      </div>
      <h2 aria-live="polite">{{ heading }}</h2>
      <p class="studio-progress__title" :title="job.title">{{ job.title }}</p>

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
          aria-valuemax="100"
          :aria-valuenow="percent"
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
              <span v-if="i === index && !paused && !queued" class="studio-progress__wave" aria-hidden="true"
                ><i v-for="n in 5" :key="n"
              /></span>
            </li>
          </ol>
        </div>
        <footer class="studio-progress__footer">
          <span :title="job.note">{{ job.note }}</span>
          <span>本地演示</span>
        </footer>
      </div>

      <div class="studio-progress__actions">
        <template v-if="!paused && !complete">
          <button
            type="button"
            class="studio-progress__stop"
            :aria-label="stopLabel"
            :title="stopLabel"
            @click="handleStop"
          >
            <base-icon icon="Square" :size="13" fill="currentColor" />
          </button>
          <button type="button" class="studio-progress__minimize" :disabled="leaving" @click="handleMinimize">
            <base-icon icon="Minimize2" :size="16" />后台运行
          </button>
        </template>
        <template v-else>
          <base-button @click="handleBack">{{ job.preview ? '返回作品列表' : '返回作品空间' }}</base-button>
          <base-button variant="primary" @click="complete ? emit('restart') : jobs.resume(job)">
            <base-icon :icon="complete ? 'RotateCcw' : 'Play'" :size="14" />
            {{ complete ? '重新演示' : mode === 'prepare' ? '继续准备' : '继续制作' }}
          </base-button>
        </template>
      </div>
      <p class="studio-progress__hint" v-if="!paused && !complete">右下角可查看进度，完成后会提醒你</p>
    </div>
  </section>
</template>

<script setup lang="ts">
import { useStudioTasks, taskClock, isPending } from '@/stores';
import type { StudioJob } from '@/types';
const props = defineProps<{ job: StudioJob }>();
const emit = defineEmits<{ stop: []; restart: [] }>();
const jobs = useStudioTasks();
const router = useRouter();
const orb = useTemplateRef<HTMLElement>('orb');
const leaving = ref(false);
const mode = computed(() => props.job.mode);
const tasks = computed(() => props.job.tasks);
const index = computed(() => props.job.index);
const percent = computed(() => props.job.percent);
const paused = computed(() => props.job.status === 'paused');
const queued = computed(() => props.job.status === 'queued');
const complete = computed(() => props.job.status === 'done');
const task = computed(() => tasks.value[Math.min(index.value, tasks.value.length - 1)]!);
const offset = computed(() => Math.max(0, Math.min(index.value - 3, tasks.value.length - 5)));
const elapsed = computed(() => taskClock(props.job.elapsed));
const stopLabel = computed(() =>
  mode.value === 'prepare' ? '停止准备' : mode.value === 'export' ? '取消导出' : '停止后续制作'
);
const heading = computed(() => {
  if (complete.value) return mode.value === 'prepare' ? '本集剧本已准备好' : '演示已完成';
  if (paused.value) return mode.value === 'prepare' ? '本集准备已暂停' : '任务已暂停';
  if (queued.value) return '等待前一个同类任务完成';
  if (mode.value === 'prepare') return '正在准备本集剧本';
  if (mode.value === 'export') return '正在导出成片';
  if (task.value.phase === '配音检查') return '正在检查配音条件';
  if (task.value.phase === '独立音效') return '正在准备独立音效';
  return task.value.phase === '人声合成' ? '正在生成配音' : '正在完成混音';
});
const handleStop = () => {
  if (mode.value === 'prepare' || props.job.preview) jobs.pause(props.job);
  else {
    jobs.cancel(props.job);
    emit('stop');
  }
};
const handleBack = () =>
  router.push(
    props.job.preview ? { name: 'dramas' } : { name: 'drama-detail', params: { dramaId: props.job.dramaId } }
  );
const handleMinimize = async () => {
  const node = orb.value;
  if (!node || leaving.value) return;
  leaving.value = true;
  if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
    const rect = node.getBoundingClientRect();
    const x = innerWidth - 48 - rect.x - rect.width / 2;
    const y = innerHeight - 48 - rect.y - rect.height / 2;
    await node.animate(
      [{ transform: 'scale(1)' }, { transform: 'translate(' + x + 'px,' + y + 'px) scale(.24)', opacity: 0.4 }],
      { duration: 400, easing: 'cubic-bezier(.5,0,.35,1)' }
    ).finished;
  }
  if (orb.value === node && isPending(props.job)) await handleBack();
  leaving.value = false;
};
onMounted(() => {
  jobs.setBackground(props.job, false);
});
onBeforeUnmount(() => {
  if (isPending(props.job)) jobs.setBackground(props.job, true);
  else if (props.job.preview) jobs.cancel(props.job);
});
</script>

<style lang="scss" src="./studio-progress.scss" scoped />
