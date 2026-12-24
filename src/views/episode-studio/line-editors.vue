<template>
  <div
    :id="speakerMenu"
    ref="speaker"
    popover="auto"
    class="line-editor line-editor--speaker"
    role="dialog"
    aria-label="选择说话人"
    :class="{ 'line-editor--end': alignEnd }"
    @beforetoggle="resetSearch"
    @keydown.down="move($event, 1)"
    @keydown.up="move($event, -1)"
  >
    <div class="line-editor__search">
      <base-icon icon="Search" :size="15" />
      <input
        v-model="query"
        type="text"
        autofocus
        @keydown.enter="submitSearch"
        aria-label="搜索或新建角色"
        placeholder="搜索角色，或输入新角色名"
      />
    </div>
    <div v-if="matches.length" class="line-editor__list">
      <button
        v-for="role in matches"
        :key="role.id"
        type="button"
        class="line-editor__option"
        :aria-pressed="selected === role.id"
        @click="assign(role.id)"
      >
        <img :src="portraits.get(role.id)" :class="{ 'line-editor__narrator': role.roleType === 'narrator' }" alt="" />
        <span class="line-editor__name"
          >{{ role.name }}{{ role.roleType === 'narrator' && role.name !== '旁白' ? ' · 旁白' : '' }}</span
        >
        <small v-if="role.voiceId">{{ role.voiceLabel }}</small>
        <base-icon v-if="selected === role.id" icon="Check" :size="14" />
      </button>
    </div>
    <button v-if="canAdd" type="button" class="line-editor__create" @click="add">
      <base-icon icon="UserPlus" :size="15" /><span>新建「{{ query.trim() }}」并使用</span>
    </button>
  </div>
  <form
    :id="guideMenu"
    ref="guide"
    popover="auto"
    role="dialog"
    aria-label="补充演播指导"
    class="line-editor line-editor--guide"
    @submit.prevent="save"
    @beforetoggle="resetDirection"
  >
    <header>
      <base-icon icon="AudioLines" :size="15" />演播指导<small>第 {{ index + 1 }} 句</small>
    </header>
    <textarea
      v-model="direction"
      rows="3"
      autofocus
      aria-label="补充演播指导"
      placeholder="说说这句的语气、重音或停顿…"
      @keydown.enter.exact="submitDirection"
    />
    <small v-if="hint">{{ hint }}</small>
    <footer>
      <base-button variant="ghost" size="xs" @click="guide?.hidePopover()">取消</base-button>
      <base-button variant="primary" type="submit" size="xs" :disabled="!direction.trim()">确认指导</base-button>
    </footer>
  </form>
</template>

<script setup lang="ts">
import type { DramaCharacter } from '@/types';

const props = defineProps<{
  speakerMenu: string;
  guideMenu: string;
  roles: DramaCharacter[];
  portraits: Map<string, string>;
  selected?: string;
  index: number;
  delivery?: string;
  hint?: string;
}>();
const emit = defineEmits<{ assign: [id: string]; add: [name: string]; delivery: [direction: string] }>();
const speaker = useTemplateRef<HTMLElement>('speaker');
const guide = useTemplateRef<HTMLFormElement>('guide');
const alignEnd = ref(false);
const query = ref('');
const direction = ref('');
const matches = computed(() => {
  const search = query.value.trim().toLowerCase();
  return props.roles.filter(
    (role) =>
      role.name.toLowerCase().includes(search) ||
      role.aliases?.toLowerCase().includes(search) ||
      (role.roleType === 'narrator' && '旁白'.includes(search))
  );
});
const canAdd = computed(
  () =>
    query.value.trim() &&
    query.value.trim() !== '旁白' &&
    !props.roles.some(
      (role) =>
        role.name === query.value.trim() || role.aliases?.split(/[，,、]/).some((a) => a.trim() === query.value.trim())
    )
);
const resetSearch = (event: ToggleEvent) => {
  if (event.newState !== 'open') return;
  query.value = '';
  alignEnd.value = event.source?.getAttribute('data-align') === 'end';
};
const resetDirection = (event: ToggleEvent) => {
  if (event.newState === 'open')
    void nextTick(() => {
      direction.value = props.delivery ?? '';
    });
};
const assign = (id: string) => {
  speaker.value?.hidePopover();
  if (props.selected !== id) emit('assign', id);
};
const add = () => {
  if (!canAdd.value) return;
  speaker.value?.hidePopover();
  emit('add', query.value.trim());
};
const move = (event: KeyboardEvent, step: number) => {
  if (event.isComposing || !speaker.value) return;
  event.preventDefault();
  const items = Array.from(speaker.value.querySelectorAll<HTMLElement>('input, button'));
  const index = items.indexOf(event.target as HTMLElement);
  items[(index + step + items.length) % items.length]?.focus();
};
const submitSearch = (event: KeyboardEvent) => {
  if (event.isComposing || !query.value.trim()) return;
  event.preventDefault();
  if (matches.value.length === 1) assign(matches.value[0]!.id);
};
const save = () => {
  if (!direction.value.trim()) return;
  guide.value?.hidePopover();
  emit('delivery', direction.value.trim());
};
const submitDirection = (event: KeyboardEvent) => {
  if (event.isComposing) return;
  event.preventDefault();
  save();
};
</script>
<style lang="scss" src="./line-editors.scss" scoped></style>
