<template>
  <section class="creation-heatmap" aria-label="创作热力图">
    <div v-if="calendar.activeDays" class="creation-heatmap__heading">
      <div class="creation-heatmap__summary">
        <span class="creation-heatmap__title">创作足迹</span>
        <span class="creation-heatmap__days">
          近一年活跃 <strong class="u-tabular">{{ calendar.activeDays }}</strong> 天
        </span>
      </div>

      <div class="creation-heatmap__meta">
        <span v-if="props.demo" class="creation-heatmap__note">示例数据</span>
        <span class="creation-heatmap__legend" aria-hidden="true">
          少
          <i v-for="level in [0, 1, 2, 3, 4]" :key="level" :data-level="level" />
          多
        </span>
      </div>
    </div>

    <div v-if="calendar.activeDays" class="creation-heatmap__chart-wrap">
      <div class="creation-heatmap__chart">
        <div class="creation-heatmap__months" aria-hidden="true">
          <span v-for="month in calendar.months" :key="month.column" :style="{ gridColumn: month.column + 1 }">
            {{ month.label }}
          </span>
        </div>
        <div class="creation-heatmap__week" aria-hidden="true">
          <span v-for="label in ['二', '四', '六']" :key="label">{{ label }}</span>
        </div>
        <div class="creation-heatmap__grid" role="group" aria-label="每日创作记录，使用方向键浏览">
          <button
            v-for="(day, index) in calendar.days"
            :key="day.key"
            v-memo="[day, active === index, cursor === index]"
            class="creation-heatmap__cell"
            type="button"
            :data-level="day.level"
            :style="{ gridColumn: day.column + 1, gridRow: day.row + 1 }"
            :aria-label="day.date + '，' + day.detail"
            :aria-current="index === calendar.days.length - 1 ? 'date' : undefined"
            :tabindex="index === cursor ? 0 : -1"
            @pointerenter="active = index"
            @pointerleave="active = null"
            @focus="cursor = active = index"
            @click="active = index"
            @blur="active = null"
            @keydown="handleNavigate($event, index)"
          >
            <span
              v-if="active === index"
              class="creation-heatmap__tooltip"
              :class="{
                'creation-heatmap__tooltip--start': day.column < 13,
                'creation-heatmap__tooltip--end': day.column > 39,
              }"
              role="tooltip"
              aria-hidden="true"
            >
              <strong>{{ day.date }}</strong>
              <span>{{ day.detail }}</span>
            </span>
          </button>
        </div>
      </div>
    </div>

    <base-empty
      v-else
      class="creation-heatmap__empty"
      size="sm"
      :image-width="90"
      title="暂无创作足迹"
      description="写下第一场戏或制作第一集，就能点亮第一格。"
    />
  </section>
</template>

<script setup lang="ts">
import { useAppStore } from '@/stores';
import { buildCalendar, localDateKey, sampleActivity } from '@/utils';

/**
 * 父组件传入的展示与交互参数
 */
interface Props {
  /**
   * 是否补充过去日期的示例记录
   */
  demo: boolean;
  /**
   * 是否暂时隐藏真实创作记录
   */
  previewEmpty: boolean;
}

const props = defineProps<Props>();

const appStore = useAppStore();
const { activity } = storeToRefs(appStore);

const today = ref(new Date());
const demoBefore = localDateKey(today.value);
const active = ref<number | null>(null);

let timer: ReturnType<typeof setTimeout>;

const calendar = computed(() => {
  return buildCalendar(today.value, (date) => {
    const key = localDateKey(date);
    const record = activity.value[key];
    if (!props.previewEmpty && record) return { chapters: record.chapters.size, episodes: record.episodes.size };
    if (props.demo && key < demoBefore) return sampleActivity(date);
    return { chapters: 0, episodes: 0 };
  });
});

const cursor = ref(calendar.value.days.length - 1);

const handleNavigate = (event: KeyboardEvent, index: number): void => {
  if (event.key === 'Escape') {
    active.value = null;
    return;
  }
  const delta = { ArrowLeft: -7, ArrowRight: 7, ArrowUp: -1, ArrowDown: 1 }[event.key];
  if (delta === undefined) return;
  event.preventDefault();
  const target = (event.currentTarget as HTMLElement).parentElement?.children[index + delta];
  if (target instanceof HTMLElement) target.focus();
};
const refreshDay = (): void => {
  const now = new Date();
  today.value = now;
  const midnight = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
  timer = setTimeout(refreshDay, midnight.getTime() - now.getTime());
};

onMounted(refreshDay);
onBeforeUnmount(() => clearTimeout(timer));
</script>

<style lang="scss" src="./index.scss" scoped></style>
