import type { ComputedRef } from 'vue';

/** 全选只记录当时已加载的 ID，不会选中新追加的条目。 */
export const useLibraryPages = <T extends { id: string }>(
  filtered: ComputedRef<T[]>,
  pageSize: number,
  canSelect: (item: T) => boolean = () => true
) => {
  const limit = ref(pageSize);
  const rows = computed(() => filtered.value.slice(0, limit.value));
  const hasMore = computed(() => rows.value.length < filtered.value.length);
  const selectedIds = ref(new Set<string>());
  const selected = computed(() => rows.value.filter((item) => canSelect(item) && selectedIds.value.has(item.id)));
  const allSelected = computed(() => rows.value.length > 0 && selected.value.length === rows.value.length);

  const loadMore = () => {
    if (hasMore.value) limit.value += pageSize;
  };

  const toggleAll = () => {
    selectedIds.value = allSelected.value
      ? new Set()
      : new Set(rows.value.filter((item) => canSelect(item)).map((item) => item.id));
  };

  const resetPage = () => {
    limit.value = pageSize;
    selectedIds.value.clear();
  };

  return { rows, hasMore, loadMore, resetPage, selectedIds, selected, allSelected, toggleAll };
};
