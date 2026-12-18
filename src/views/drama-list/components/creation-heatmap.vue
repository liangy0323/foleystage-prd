<template>
  <section class="heatmap" aria-label="创作热力图">
    <div v-if="calendar.activeDays" class="heatmap__heading">
      <div class="heatmap__summary">
        <span class="heatmap__title">创作足迹</span>
        <span class="heatmap__days">
          近一年活跃 <strong class="u-tabular">{{ calendar.activeDays }}</strong> 天
        </span>
      </div>

      <div class="heatmap__meta">
        <span v-if="props.demo" class="heatmap__note">示例数据</span>
        <span class="heatmap__legend" aria-hidden="true">
          少
          <i v-for="level in [0, 1, 2, 3, 4]" :key="level" :data-level="level" />
          多
        </span>
      </div>
    </div>

    <div v-if="calendar.activeDays" class="heatmap__chart-wrap">
      <div class="heatmap__chart">
        <div class="heatmap__months" aria-hidden="true">
          <span v-for="month in calendar.months" :key="month.column" :style="{ gridColumn: month.column + 1 }">
            {{ month.label }}
          </span>
        </div>
        <div class="heatmap__week" aria-hidden="true">
          <span v-for="label in ['二', '四', '六']" :key="label">{{ label }}</span>
        </div>
        <div class="heatmap__grid" role="group" aria-label="每日创作记录，使用方向键浏览">
          <button
            v-for="(day, index) in calendar.days"
            :key="day.key"
            v-memo="[day, active === index, cursor === index]"
            class="heatmap__cell"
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
            @keydown="navigate($event, index)"
          >
            <span
              v-if="active === index"
              class="heatmap__tooltip"
              :class="{ 'is-start': day.column < 13, 'is-end': day.column > 39 }"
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
      class="heatmap__empty"
      size="sm"
      :image-width="90"
      title="暂无创作足迹"
      description="写下第一章或制作第一集，就能点亮第一格。"
    />
  </section>
</template>

<script setup lang="ts">
import { useAppStore } from '@/stores/app';
import { buildCalendar, localDateKey, sampleActivity } from '@/utils/studio-activity';

const props = defineProps<{ demo: boolean; previewEmpty: boolean }>();
const appStore = useAppStore();
const today = ref(new Date());
const demoBefore = localDateKey(today.value);
const active = ref<number | null>(null);

const calendar = computed(() => {
  return buildCalendar(today.value, (date) => {
    const key = localDateKey(date);
    const record = appStore.activity[key];
    if (!props.previewEmpty && record) return { chapters: record.chapters.size, episodes: record.episodes.size };
    if (props.demo && key < demoBefore) return sampleActivity(date);
    return { chapters: 0, episodes: 0 };
  });
});

const cursor = ref(calendar.value.days.length - 1);

function navigate(event: KeyboardEvent, index: number) {
  if (event.key === 'Escape') {
    active.value = null;
    return;
  }
  const delta = { ArrowLeft: -7, ArrowRight: 7, ArrowUp: -1, ArrowDown: 1 }[event.key];
  if (delta === undefined) return;
  event.preventDefault();
  const target = (event.currentTarget as HTMLElement).parentElement?.children[index + delta];
  if (target instanceof HTMLElement) target.focus();
}

let timer: ReturnType<typeof setTimeout>;
function refreshDay() {
  const now = new Date();
  today.value = now;
  const midnight = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
  timer = setTimeout(refreshDay, midnight.getTime() - now.getTime());
}
onMounted(refreshDay);
onBeforeUnmount(() => clearTimeout(timer));
</script>

<style lang="scss" scoped>
.heatmap {
  container-type: inline-size;
  display: flex;
  flex-direction: column;
  justify-content: center;
  width: 100%;

  min-width: 0;
  color: var(--text-secondary);

  font-size: var(--font-size-sm);
  --cell-0: #2f3032;
  --cell-1: #16443f;
  --cell-2: #187266;
  --cell-3: #1fa893;
  --cell-4: #2dd4bf;

  &__heading {
    display: flex;
    align-items: center;
    justify-content: space-between;
    flex-wrap: wrap;
    gap: 8px 16px;
    margin-bottom: 14px;
  }

  &__summary {
    display: flex;
    align-items: baseline;
    gap: 10px;
  }

  &__title {
    font-size: 15px;
    font-weight: 600;
    color: var(--text-primary);
  }

  &__days {
    font-size: var(--font-size-md);
    color: var(--text-secondary);

    strong {
      color: var(--color-primary);
      font-weight: 600;
    }
  }

  &__meta {
    display: inline-flex;
    align-items: center;
    gap: 12px;
  }

  &__note {
    font-size: var(--font-size-xs);
    color: #98989d;
  }

  &__legend {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    font-size: var(--font-size-xs);
    color: #98989d;

    i {
      width: 10px;
      height: 10px;
      border-radius: 2px;
    }

    i:first-of-type {
      margin-left: 2px;
    }

    i:last-of-type {
      margin-right: 2px;
    }
  }

  &__chart-wrap {
    width: 100%;
    overflow: visible;
  }

  &__chart {
    --cell-gap: clamp(2px, 0.37cqw, 5px);
    display: grid;
    grid-template-columns: 24px minmax(0, 1fr);
    row-gap: 8px;
  }

  &__months,
  &__grid {
    display: grid;
    grid-template-columns: repeat(53, minmax(0, 1fr));
    gap: var(--cell-gap);
    grid-column: 2;
    font-variant-numeric: tabular-nums;
  }

  &__months {
    font-size: var(--font-size-xs);
    color: #98989d;
    line-height: 1;

    span {
      white-space: nowrap;
    }
  }

  &__week {
    display: grid;
    grid-template-rows: repeat(7, minmax(0, 1fr));
    min-height: 0;
    gap: var(--cell-gap);
    font-size: var(--font-size-xs);
    color: #98989d;
    line-height: 1;
    align-items: center;

    span:nth-child(1) {
      grid-row: 2;
    }

    span:nth-child(2) {
      grid-row: 4;
    }

    span:nth-child(3) {
      grid-row: 6;
    }
  }

  &__grid {
    grid-row: 2;
    grid-template-rows: repeat(7, minmax(0, 1fr));
  }

  [data-level] {
    background-color: var(--cell-0);
    box-shadow: inset 0 0 0 1px rgb(255 255 255 / 3%);
  }

  @for $level from 1 through 4 {
    [data-level='#{$level}'] {
      background-color: var(--cell-#{$level});
    }
  }

  &__cell {
    position: relative;
    width: 100%;
    aspect-ratio: 1;
    min-width: 0;
    border-radius: 3px;
    cursor: default;

    &[aria-current] {
      box-shadow: inset 0 0 0 1.5px var(--color-primary);
    }

    &:hover,
    &:focus-visible,
    &:has(.heatmap__tooltip) {
      z-index: 2;
      outline: 1px solid #ffffff;
      outline-offset: 1px;
    }
  }

  &__tooltip {
    pointer-events: none;
    position: absolute;
    bottom: calc(100% + 8px);
    left: 50%;
    transform: translateX(-50%);
    display: grid;
    gap: 3px;
    padding: 8px 12px;
    width: max-content;
    font-size: var(--font-size-xs);
    line-height: 1.5;
    color: var(--text-secondary);
    background: #181818;
    border-radius: var(--radius-md);
    border: 1px solid var(--border-strong);
    box-shadow: var(--shadow-popover);
    text-align: left;

    strong {
      color: var(--text-primary);
      font-weight: 500;
    }

    &.is-start {
      left: -4px;
      transform: none;
    }

    &.is-end {
      left: auto;
      right: -4px;
      transform: none;
    }
  }

  &__empty {
    padding: 0;
  }

  @container (max-width: 620px) {
    &__months span:nth-child(even) {
      display: none;
    }

    &__chart {
      grid-template-columns: 18px minmax(0, 1fr);
    }
  }
}
</style>
