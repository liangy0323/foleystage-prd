<template>
  <aside class="novel-assistant" aria-label="设定档案与章节体检">
    <header class="novel-assistant__head">
      <div class="novel-assistant__tabs" role="tablist" aria-label="助手面板分区">
        <button
          type="button"
          role="tab"
          class="novel-assistant__tab"
          :class="{ 'novel-assistant__tab--active': activeTab === 'assistant' }"
          :aria-selected="activeTab === 'assistant'"
          @click="activeTab = 'assistant'"
        >
          <span>体检与版本</span>
          <span v-if="warningCount > 0" class="novel-assistant__badge u-tabular">{{ warningCount }}</span>
        </button>
        <button
          type="button"
          role="tab"
          class="novel-assistant__tab"
          :class="{ 'novel-assistant__tab--active': activeTab === 'book' }"
          :aria-selected="activeTab === 'book'"
          @click="activeTab = 'book'"
        >
          <span>book.md 档案</span>
        </button>
      </div>
      <base-button variant="icon" size="xs" title="收起右侧面板" aria-label="收起右侧面板" @click="emits('close')">
        <base-icon icon="PanelRightClose" :size="15" aria-hidden="true" />
      </base-button>
    </header>

    <div v-if="activeTab === 'assistant'" class="novel-assistant__body">
      <section class="novel-assistant__section">
        <div class="novel-assistant__section-head">
          <h3 class="novel-assistant__heading">词句与听觉体检</h3>
          <span class="novel-assistant__tag">本地零调用</span>
        </div>
        <div class="novel-metrics">
          <div class="novel-metrics__item">
            <span class="novel-metrics__label">对白占比</span>
            <strong class="novel-metrics__value u-tabular">{{ props.lintReport.dialogueRatio }}%</strong>
          </div>
          <div class="novel-metrics__item">
            <span class="novel-metrics__label">套话 / 千字</span>
            <strong
              class="novel-metrics__value u-tabular"
              :class="{ 'novel-metrics__value--warning': props.lintReport.clichePerThousand > 0 }"
            >
              {{ props.lintReport.clichePerThousand }}
            </strong>
          </div>
          <div class="novel-metrics__item">
            <span class="novel-metrics__label">独有素材</span>
            <strong class="novel-metrics__value u-tabular">
              {{ props.lintReport.uniqueDetailsUsed }}/{{ props.lintReport.uniqueDetailsTotal }}
            </strong>
          </div>
          <div class="novel-metrics__item">
            <span class="novel-metrics__label">可听声景</span>
            <strong
              class="novel-metrics__value"
              :class="props.lintReport.hasSoundCue ? 'novel-metrics__value--ok' : 'novel-metrics__value--warning'"
            >
              {{ props.lintReport.hasSoundCue ? '已具备' : '待补充' }}
            </strong>
          </div>
        </div>

        <div v-if="props.lintReport.issues.length > 0" class="novel-issues">
          <button
            v-for="issue in props.lintReport.issues"
            :key="issue.id"
            type="button"
            class="novel-issue"
            :class="`novel-issue--${issue.severity}`"
            @click="emits('focus-issue', issue)"
          >
            <div class="novel-issue__head">
              <base-icon
                :icon="issue.severity === 'warning' ? 'AlertTriangle' : 'Info'"
                :size="13"
                aria-hidden="true"
              />
              <span class="novel-issue__title">{{ issue.title }}</span>
              <span class="novel-issue__loc u-tabular">第 {{ issue.paragraphIndex }} 段</span>
            </div>
            <p v-if="issue.excerpt" class="novel-issue__excerpt">“{{ issue.excerpt }}”</p>
            <p class="novel-issue__tip">{{ issue.suggestion }}</p>
          </button>
        </div>
        <p v-else class="novel-assistant__pass">
          <base-icon icon="CheckCircle2" :size="14" aria-hidden="true" />
          <span>本章未命中高频套话与听觉硬规则告警</span>
        </p>
      </section>

      <section class="novel-assistant__section">
        <div class="novel-assistant__section-head">
          <h3 class="novel-assistant__heading">深度审校与一致性</h3>
        </div>
        <div class="novel-assistant__actions">
          <base-button size="sm" variant="secondary" @click="emits('run-narrative-review')">
            <base-icon icon="Sparkles" :size="13" aria-hidden="true" />
            <span>叙述层审校</span>
          </base-button>
          <base-button size="sm" variant="secondary" @click="emits('run-full-audit')">
            <base-icon icon="ShieldCheck" :size="13" aria-hidden="true" />
            <span>全文一致性体检</span>
          </base-button>
        </div>

        <div v-if="props.hasRunNarrativeReview && props.narrativeReviews.length > 0" class="novel-audit-list">
          <div v-for="item in props.narrativeReviews" :key="item.id" class="novel-audit-card">
            <span class="novel-audit-card__tag">{{ item.ruleLabel }}</span>
            <p class="novel-audit-card__excerpt">“{{ item.excerpt }}”</p>
            <p class="novel-audit-card__detail">{{ item.advice }}</p>
          </div>
        </div>

        <div v-if="props.fullBookAudit" class="novel-audit-summary">
          <div class="novel-audit-summary__head">
            <span>{{ props.fullBookAudit.memoryModeLabel }}</span>
            <span class="u-tabular">窗口占用 ~{{ props.fullBookAudit.windowUsagePercent }}%</span>
          </div>
          <div
            v-for="finding in props.fullBookAudit.findings"
            :key="finding.id"
            class="novel-audit-card"
            :class="{ 'novel-audit-card--warning': finding.severity === 'warning' }"
          >
            <strong class="novel-audit-card__title">{{ finding.title }}</strong>
            <p class="novel-audit-card__detail">{{ finding.detail }}</p>
          </div>
        </div>
      </section>

      <details class="novel-versions">
        <summary class="novel-versions__summary">
          <span class="novel-versions__label">
            <base-icon icon="History" :size="14" aria-hidden="true" />
            <span>本章版本快照（{{ versions.length }}）</span>
          </span>
          <base-icon icon="ChevronDown" :size="14" aria-hidden="true" />
        </summary>
        <div class="novel-versions__list">
          <div v-if="versions.length === 0" class="novel-versions__empty">保存快照、采纳草稿或定稿后自动留痕</div>
          <div v-for="ver in versions" :key="ver.id" class="novel-version-row">
            <div class="novel-version-row__main">
              <span class="novel-version-row__rev u-tabular">v{{ ver.revision }}</span>
              <span class="novel-version-row__text">{{ ver.summary }}</span>
              <span class="novel-version-row__time">{{ ver.createdAt }}</span>
            </div>
            <base-button size="xs" variant="ghost" @click="emits('restore-version', ver.id)">回退</base-button>
          </div>
        </div>
      </details>
    </div>

    <!-- book.md 档案 Tab：结构化单向投影区（大纲单独维护） + 自由设定笔记区 -->
    <div v-else class="novel-assistant__body">
      <section class="novel-assistant__section">
        <div class="novel-assistant__section-head">
          <h3 class="novel-assistant__heading">故事核、代价与结局</h3>
          <base-button size="xs" variant="secondary" @click="emits('open-outline')">
            <base-icon icon="Compass" :size="12" aria-hidden="true" />
            <span>去大纲修改</span>
          </base-button>
        </div>
        <p class="novel-book__text">{{ props.novel.premise || '暂未填写故事核，可在全书大纲顶部补充。' }}</p>
        <p v-if="props.novel.cost" class="novel-book__meta"><strong>代价：</strong>{{ props.novel.cost }}</p>
        <p v-if="props.novel.endingAnchor" class="novel-book__ending">
          <strong>暂定结局：</strong>{{ props.novel.endingAnchor }}
        </p>
      </section>

      <section class="novel-assistant__section">
        <div class="novel-assistant__section-head">
          <h3 class="novel-assistant__heading">已定事实（{{ confirmedFacts.length }}）</h3>
          <span class="novel-assistant__tag">来自正文定稿</span>
        </div>
        <div v-if="confirmedFacts.length > 0" class="novel-audit-list">
          <div
            v-for="fact in confirmedFacts"
            :key="fact.id"
            class="novel-audit-card"
            :class="{ 'novel-audit-card--warning': fact.stale }"
          >
            <strong class="novel-audit-card__title">
              {{ fact.stale ? '【待核对】' : '' }}{{ chapterLabelOf(fact.chapterId) }}{{ fact.summary }}
            </strong>
            <p v-if="fact.knowledgeNote" class="novel-audit-card__detail">人物认知：{{ fact.knowledgeNote }}</p>
            <p v-if="fact.excerpt" class="novel-audit-card__excerpt">原句：“{{ fact.excerpt }}”</p>
          </div>
        </div>
        <p v-else class="novel-book__muted">暂无确认事实；章节定稿时可基于正文原句按需记录。</p>
      </section>

      <section class="novel-assistant__section">
        <div class="novel-assistant__section-head">
          <h3 class="novel-assistant__heading">作者独有素材</h3>
          <span class="novel-assistant__tag">防平均保留</span>
        </div>
        <ul v-if="(props.novel.uniqueDetails?.length ?? 0) > 0" class="novel-book__list">
          <li v-for="(detail, index) in props.novel.uniqueDetails" :key="index">{{ detail }}</li>
        </ul>
        <p v-else class="novel-book__muted">暂未登记独有素材。</p>
      </section>

      <section class="novel-assistant__section">
        <div class="novel-assistant__section-head">
          <h3 class="novel-assistant__heading">核心人物（{{ props.novel.characters.length }}）</h3>
        </div>
        <div class="novel-cast">
          <div v-for="character in props.novel.characters" :key="character.id" class="novel-cast__item">
            <div class="novel-cast__head">
              <span class="novel-cast__dot" :style="{ backgroundColor: character.color }" aria-hidden="true" />
              <strong class="novel-cast__name">{{ character.name }}</strong>
            </div>
            <p class="novel-cast__persona">{{ character.persona }}</p>
            <p v-if="character.voiceHabits" class="novel-cast__voice">口癖与声线：{{ character.voiceHabits }}</p>
          </div>
        </div>
      </section>

      <section class="novel-assistant__section">
        <div class="novel-assistant__section-head">
          <h3 class="novel-assistant__heading">自由设定与笔记</h3>
          <base-button size="xs" variant="secondary" @click="emits('open-book-drawer')">
            <base-icon icon="Pencil" :size="12" aria-hidden="true" />
            <span>编辑笔记</span>
          </base-button>
        </div>
        <p class="novel-book__text">
          {{
            props.novel.authorNotes || '暂无自由笔记。结构化字段由系统单向生成至 book.md，此处可自由补充世界观与考据。'
          }}
        </p>
        <p class="novel-book__path">{{ props.novel.bookMdPath || 'D:\\FoleyStage\\novels\\book.md' }}</p>
      </section>
    </div>
  </aside>
</template>

<script setup lang="ts">
import type {
  FullBookAuditReport,
  NarrativeReviewItem,
  NovelChapter,
  NovelChapterLintReport,
  NovelLintIssue,
  NovelProject,
} from '@/types';

/**
 * 右侧按需展开的设定与体检面板入参
 */
interface Props {
  /**
   * 当前编辑的原创小说
   */
  novel: NovelProject;
  /**
   * 当前选中的章节
   */
  chapter?: NovelChapter;
  /**
   * 当前章节零成本本地体检报告
   */
  lintReport: NovelChapterLintReport;
  /**
   * 叙述层独立审校建议列表
   */
  narrativeReviews: readonly NarrativeReviewItem[];
  /**
   * 是否已触发过本章叙述审校
   */
  hasRunNarrativeReview: boolean;
  /**
   * 按需全文一致性体检报告
   */
  fullBookAudit: FullBookAuditReport | null;
}

/**
 * 向上转发的面板操作事件
 */
interface Emits {
  /**
   * 关闭右侧面板
   */
  close: [];
  /**
   * 点击问题条目定位到正文对应片段
   */
  'focus-issue': [issue: NovelLintIssue];
  /**
   * 运行叙述层独立审校
   */
  'run-narrative-review': [];
  /**
   * 运行按需全文一致性体检
   */
  'run-full-audit': [];
  /**
   * 回退到指定历史版本快照
   */
  'restore-version': [versionId: string];
  /**
   * 打开通用 Markdown 抽屉编辑自由设定笔记
   */
  'open-book-drawer': [];
  /**
   * 切换主画布到全书大纲视图修改结构化故事核与分章计划
   */
  'open-outline': [];
}

const props = defineProps<Props>();
const emits = defineEmits<Emits>();
const activeTab = defineModel<'assistant' | 'book'>('tab', { required: true });

const warningCount = computed(() => props.lintReport.issues.filter((item) => item.severity === 'warning').length);
const versions = computed(() => props.chapter?.versions ?? []);
const confirmedFacts = computed(() => props.novel.confirmedFacts ?? []);

const chapterLabelOf = (chapterId: string): string => {
  const ch = props.novel.chapters.find((item) => item.id === chapterId);
  return ch ? `第 ${ch.index} 章：` : '';
};
</script>

<style lang="scss" src="./index.scss" scoped></style>
