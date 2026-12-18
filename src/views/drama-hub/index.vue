<template>
  <base-page>
    <template #header>
      <base-page-header :title="$route.meta.title" :meta="`本地共 ${appStore.dramas.length} 部`" />
    </template>

    <div class="dramas-stage">
      <!-- 状态 1：空状态（base-empty + 新建按钮） -->
      <section v-if="!hasDramas || previewEmpty" class="dramas-empty-wrap" aria-label="暂无有声剧">
        <div class="dramas-empty-wrap__bar">
          <base-button variant="ghost" size="xs" title="恢复示例有声剧以预览列表态" @click="restoreDramas">
            恢复示例列表
          </base-button>
        </div>

        <div class="dramas-empty-wrap__center">
          <base-empty title="还没有本地有声剧" description="新建一部有声剧开始创作，工程与音频资产均保存在本地">
            <base-button variant="primary" @click="handleCreateDrama">
              <base-icon icon="Plus" :size="15" :stroke-width="2.2" aria-hidden="true" />
              <span>新建有声剧</span>
            </base-button>
          </base-empty>
        </div>
      </section>

      <!-- 状态 2：有数据（复用首页作品卡片网格风格） -->
      <section v-else class="dramas-section" aria-label="本地有声剧">
        <header class="dramas-bar">
          <base-input
            v-model="keyword"
            type="search"
            clearable
            class="dramas-bar__search"
            aria-label="搜索有声剧"
            placeholder="搜索有声剧"
          >
            <template #prefix>
              <base-icon icon="Search" :size="15" aria-hidden="true" />
            </template>
          </base-input>

          <div class="dramas-bar__right">
            <base-button variant="ghost" size="xs" @click="previewEmpty = true">预览空态</base-button>
            <base-button variant="primary" size="sm" @click="handleCreateDrama">
              <base-icon icon="Plus" :size="15" :stroke-width="2.2" aria-hidden="true" />
              <span>新建有声剧</span>
            </base-button>
          </div>
        </header>

        <div v-if="!filteredDramas.length" class="search-empty">
          <base-empty size="sm" title="没有找到匹配的有声剧">
            <base-button variant="secondary" size="sm" @click="keyword = ''">查看全部有声剧</base-button>
          </base-empty>
        </div>

        <div v-else class="project-grid">
          <article v-for="item in filteredDramas" :key="item.id" class="project-card">
            <router-link class="project-card__link" :to="item.route">
              <base-poster :src="item.coverUrl">
                <span class="project-card__type">
                  <base-icon icon="Headphones" :size="13" aria-hidden="true" />
                  {{ item.sourceLabel }}
                </span>
              </base-poster>
              <div class="project-card__heading">
                <h2 :title="item.title">{{ item.title }}</h2>
              </div>
              <div class="project-card__meta u-tabular">
                <span>{{ item.detail }}</span>
                <span>{{ item.updatedAt }}</span>
              </div>
            </router-link>
            <button
              type="button"
              class="project-card__delete"
              :aria-label="'删除有声剧《' + item.title + '》'"
              title="删除有声剧"
              @click="handleDeleteDrama(item.id, item.title)"
            >
              <base-icon icon="Trash2" :size="15" aria-hidden="true" />
            </button>
          </article>
        </div>
      </section>
    </div>
  </base-page>
</template>

<script setup lang="ts">
import { confirmDialog, toast } from '@/composables';
import { useAppStore } from '@/stores/app';

const router = useRouter();
const appStore = useAppStore();

const keyword = ref('');
const previewEmpty = ref(false);
const hasDramas = computed(() => appStore.dramas.length > 0);

const filteredDramas = computed(() => {
  const query = keyword.value.trim().toLowerCase();
  return appStore.dramas
    .map((drama) => ({
      id: drama.id,
      title: drama.title,
      coverUrl: drama.coverUrl,
      sourceLabel: drama.sourceType === 'novel' ? '关联小说' : '自带文案',
      detail: [drama.episodes.length + ' 集', drama.characters.length + ' 角色'].join(' · '),
      updatedAt: drama.updatedAt,
      searchText: drama.description,
      route: { name: 'drama-detail', params: { dramaId: drama.id } },
    }))
    .filter(
      (item) => !query || item.title.toLowerCase().includes(query) || item.searchText.toLowerCase().includes(query)
    );
});

const restoreDramas = (): void => {
  if (!hasDramas.value) {
    appStore.restoreSampleProjects();
  }
  previewEmpty.value = false;
};

const handleCreateDrama = (): void => {
  void router.push({ name: 'drama-create' });
};

const handleDeleteDrama = async (dramaId: string, title: string): Promise<void> => {
  const confirmed = await confirmDialog({
    title: '删除有声剧',
    message: `确定删除《${title}》吗？该操作仅移除当前本地示例剧目。`,
    type: 'danger',
    confirmText: '删除',
  });
  if (!confirmed) return;
  appStore.deleteDrama(dramaId);
  toast.success(`已删除《${title}》`);
};
</script>

<style lang="scss" scoped>
.dramas-stage {
  flex: 1;
  display: flex;
  flex-direction: column;
  width: 100%;
  padding: 4px 0 32px;
}

.dramas-empty-wrap {
  flex: 1;
  display: flex;
  flex-direction: column;

  &__bar {
    display: flex;
    justify-content: flex-end;
  }

  &__center {
    flex: 1;
    display: flex;
    align-items: center;
    justify-content: center;
    min-height: 360px;
  }
}

.dramas-section {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.dramas-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;

  &__search {
    width: clamp(180px, 22vw, 240px);
  }

  &__right {
    display: inline-flex;
    align-items: center;
    gap: 10px;
    flex-wrap: wrap;
  }
}

.project-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(300px, 1fr));
  gap: 26px 12px;
}

.project-card {
  position: relative;
  min-width: 0;
  border-radius: var(--radius-xl);
  background-color: var(--bg-surface);

  &__link {
    display: block;
    padding: 10px 10px 14px;
    border-radius: inherit;

    &:is(:hover, :focus-visible) h2 {
      color: var(--color-primary);
    }
  }

  &__type,
  &__delete {
    position: absolute;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    color: #fff;
    background: rgb(8 13 23 / 55%);
    backdrop-filter: blur(12px);
    box-shadow: inset 0 0 0 1px rgb(255 255 255 / 12%);
  }

  &__type {
    top: 10px;
    left: 10px;
    gap: 5px;
    padding: 0 9px;
    height: 25px;
    border-radius: var(--radius-sm);
    font-size: var(--font-size-sm);
    font-weight: 500;
  }

  &__delete {
    top: 20px;
    right: 20px;
    width: 28px;
    height: 28px;
    border-radius: var(--radius-pill);
    transition: opacity var(--duration-fast) ease;

    &:hover {
      background: var(--status-danger-solid);
    }
  }

  @media (hover: hover) {
    &:not(:hover, :focus-within) &__delete {
      opacity: 0;
      pointer-events: none;
    }
  }

  &__heading,
  &__meta {
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 0 4px;
  }

  &__heading {
    margin-top: 10px;

    h2 {
      font-size: var(--font-size-lg);
      font-weight: 600;
      overflow: hidden;
      white-space: nowrap;
      text-overflow: ellipsis;
      transition: color var(--duration-fast) ease;
    }
  }

  &__meta {
    justify-content: space-between;
    margin-top: 4px;
    color: var(--text-secondary);
    font-size: var(--font-size-sm);
    flex-wrap: wrap;
    row-gap: 2px;
  }
}

.search-empty {
  border-radius: var(--radius-xl);
  background-color: var(--bg-surface);
  border: 1px solid var(--border-subtle);
}
</style>
