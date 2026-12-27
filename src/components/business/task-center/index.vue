<template>
  <aside v-if="visible.length" ref="center" class="task-center" aria-label="后台任务" @keydown.esc="handleClose">
    <transition name="task-pop">
      <section v-if="open" id="task-panel" class="task-center__panel" aria-label="任务列表">
        <header class="task-center__header">
          <strong>任务中心</strong>
          <span v-if="pending.length">{{ pending.length }} 项未完成</span>
          <button class="task-center__icon" aria-label="关闭任务列表" @click="handleClose">
            <base-icon icon="X" :size="16" />
          </button>
        </header>
        <div class="task-center__list">
          <article
            v-for="job in sorted"
            :key="job.dramaId + '/' + job.episodeId"
            class="task-center__item"
            :class="'task-center__item--' + job.status"
          >
            <div class="task-center__row">
              <base-icon :icon="icons[job.mode]" :size="15" />
              <strong>{{ jobLabels[job.mode] }}</strong>
              <span class="task-center__state">{{ status[job.status] }}</span>
              <time class="u-tabular">{{ taskClock(job.elapsed) }}</time>
            </div>
            <button class="task-center__title" :title="job.title" @click="handleView(job)">{{ job.title }}</button>
            <template v-if="isPending(job)">
              <div
                class="task-center__track"
                role="progressbar"
                :aria-label="job.title"
                :aria-valuenow="job.percent"
                aria-valuemin="0"
                aria-valuemax="100"
              >
                <i :style="{ width: job.percent + '%' }" />
              </div>
              <div class="task-center__row">
                <span class="task-center__detail">{{
                  job.status === 'queued' ? '等待同类任务完成' : job.tasks[job.index]?.label
                }}</span>
                <span class="u-tabular">{{ job.percent }}%</span>
                <button
                  v-if="job.status !== 'queued'"
                  class="task-center__icon"
                  :aria-label="job.status === 'paused' ? '继续任务' : '暂停任务'"
                  :title="job.status === 'paused' ? '继续任务' : '暂停任务'"
                  @click="job.status === 'paused' ? jobs.resume(job) : jobs.pause(job)"
                >
                  <base-icon :icon="job.status === 'paused' ? 'Play' : 'Pause'" :size="13" />
                </button>
                <button
                  v-if="job.status !== 'running'"
                  class="task-center__link task-center__link--muted"
                  @click="jobs.cancel(job)"
                >
                  取消
                </button>
                <button class="task-center__link" @click="handleView(job)">查看进度</button>
              </div>
            </template>
            <div v-else class="task-center__row">
              <span class="task-center__detail">{{ job.error || result(job) }}</span>
              <button v-if="job.error" class="task-center__link task-center__link--muted" @click="jobs.cancel(job)">
                移除
              </button>
              <button class="task-center__link" @click="handleView(job)">
                {{ nextAction(job) }}
              </button>
            </div>
          </article>
        </div>
        <footer class="task-center__footer">
          <span>本地演示 · 刷新后任务列表清空</span>
          <button v-if="completed.length" class="task-center__link task-center__link--muted" @click="handleClear">
            清除已完成
          </button>
        </footer>
      </section>
    </transition>
    <transition name="task-pop">
      <button v-if="notice && !open" class="task-center__notice" role="status" @click="handleView(notice)">
        <base-icon :icon="notice.error ? 'CircleAlert' : 'CheckCircle2'" :size="17" />
        <span>{{ notice.title }} · {{ notice.error ? '需要处理' : result(notice) }}</span>
        <b>{{ nextAction(notice) }}</b>
      </button>
    </transition>
    <button
      ref="trigger"
      class="task-center__trigger"
      aria-label="任务中心"
      :aria-expanded="open"
      aria-controls="task-panel"
      :class="{ 'task-center__trigger--warning': attention }"
      @click="open = !open"
    >
      <svg class="task-center__ring" viewBox="0 0 48 48" aria-hidden="true">
        <circle cx="24" cy="24" r="22" pathLength="100" :stroke-dasharray="percent + ' 100'" />
      </svg>
      <base-crystal-loading :canvas-size="48" :animated="running" aria-hidden="true">
        <template #fallback><base-icon icon="ListChecks" :size="22" /></template>
      </base-crystal-loading>
      <span v-if="pending.length || attention" :key="pending.length" class="task-center__badge">{{
        pending.length || '!'
      }}</span>
      <span v-else class="task-center__badge task-center__badge--done" aria-hidden="true"
        ><base-icon icon="Check" :size="12" :stroke-width="3"
      /></span>
      <span v-if="!open" class="task-center__hint" aria-hidden="true">任务中心</span>
    </button>
  </aside>
</template>
<script setup lang="ts">
import { useStudioTasks, isPending, taskClock, jobLabels, useAppStore } from '@/stores';
import { toast } from '@/composables';
import type { StudioJob } from '@/types';

const jobs = useStudioTasks();
const { visible } = storeToRefs(jobs);
const router = useRouter();
const app = useAppStore();
const center = useTemplateRef<HTMLElement>('center');
const trigger = useTemplateRef<HTMLButtonElement>('trigger');
const open = ref(false);
const notice = shallowRef<StudioJob>();
const pending = computed(() => visible.value.filter(isPending));
const running = computed(() => pending.value.some((job) => job.status === 'running'));
const completed = computed(() => visible.value.filter((job) => job.status === 'done'));
const sorted = computed(() => [
  ...pending.value,
  ...visible.value.filter((job) => job.status === 'failed'),
  ...completed.value,
]);
const attention = computed(() => visible.value.some((job) => job.status === 'failed' || job.status === 'paused'));
const percent = computed(() =>
  pending.value.length ? pending.value.reduce((sum, j) => sum + j.percent, 0) / pending.value.length : 100
);
const icons = { prepare: 'FileText', record: 'AudioLines', remix: 'SlidersHorizontal', export: 'Download' } as const;
const status = { running: '进行中', paused: '已暂停', queued: '排队中', done: '已完成', failed: '需处理' };
const nextAction = (job: StudioJob) => {
  if (job.preview) return '查看演示';
  if (job.error) return '检查本集';
  return job.mode === 'prepare' ? '进入制作' : '查看本集';
};
const result = (job: StudioJob) =>
  job.preview
    ? '演示已完成'
    : job.mode === 'prepare'
      ? '剧本已就绪'
      : job.mode === 'export'
        ? '模拟导出完成，未写入文件'
        : '录音已就绪';
let timer: ReturnType<typeof setTimeout> | undefined;
watch(
  () => visible.value.filter((job) => !isPending(job)),
  (list, old) => {
    if (notice.value && !list.includes(notice.value)) notice.value = undefined;
    const next = list.find((job) => !old.includes(job));
    if (!next || open.value) return;
    notice.value = next;
    clearTimeout(timer);
    timer = setTimeout(() => {
      notice.value = undefined;
    }, 5500);
  }
);
watch(visible, (list) => {
  if (!list.length) open.value = false;
});
const handleClear = () => completed.value.forEach((job) => jobs.cancel(job));
const handleClose = () => {
  open.value = false;
  trigger.value?.focus();
};
const handleView = (job: StudioJob) => {
  open.value = false;
  notice.value = undefined;
  if (job.preview) return router.push({ name: 'prepare-preview', query: { mode: job.preview } });
  if (!app.getEpisodeById(job.dramaId, job.episodeId)) {
    jobs.cancel(job);
    toast.info('该单集已移除');
    return;
  }
  return router.push({ name: 'episode', params: { dramaId: job.dramaId, episodeId: job.episodeId } });
};
const handleOutside = (event: PointerEvent) => {
  if (!center.value?.contains(event.target as Node)) open.value = false;
};
onMounted(() => document.addEventListener('pointerdown', handleOutside));
onBeforeUnmount(() => {
  clearTimeout(timer);
  document.removeEventListener('pointerdown', handleOutside);
});
</script>
<style scoped lang="scss" src="./index.scss" />
