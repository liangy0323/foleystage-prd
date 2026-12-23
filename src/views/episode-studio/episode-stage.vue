<template>
  <studio-progress
    v-if="progress"
    :state="progress"
    :title="props.work.title + '  /  ' + props.episode.title"
    :note="
      progress.mode === 'prepare'
        ? '原稿 ' + props.episode.sourceText.length.toLocaleString() + ' 字'
        : trialBlock
          ? '本段试制 · ' + scopeLabel(requested)
          : '新录 ' + scope.length + ' 句 · 复用 ' + (data.lines.length - scope.length) + ' 句 · ' + recorded + ' 字'
    "
  />
  <base-page v-else editor>
    <template #header>
      <base-page-header
        :title="props.work.title + '  /  ' + props.episode.title"
        :meta="saved"
        back-label="返回作品空间"
        @back="router.push({ name: 'drama-detail', params: { dramaId: props.work.id } })"
      >
        <template #actions>
          <base-button size="sm" :disabled="!!viewing" @click="showCast = true"
            ><base-icon icon="Users" :size="15" />角色管理</base-button
          >
          <base-button
            :variant="ready ? 'secondary' : 'primary'"
            size="sm"
            :disabled="!!viewing || ready"
            @click="handleRequest()"
            ><base-icon icon="AudioLines" :size="15" />{{
              changed && !scope.length ? '更新混音' : '生成配音'
            }}</base-button
          >
          <base-button
            size="sm"
            :variant="ready ? 'primary' : 'secondary'"
            :disabled="!ready || !!viewing"
            @click="dialog = 'export'"
            ><base-icon icon="Download" :size="14" />导出成片</base-button
          >
        </template>
      </base-page-header>
    </template>
    <div class="episode-stage">
      <section class="episode-stage__script">
        <div class="episode-stage__bar">
          <strong>表演剧本</strong>
          <span class="episode-stage__summary u-tabular">
            <span>{{ blocks.length }} 段 · {{ lines.length }} 句</span>
            <span><base-icon icon="AudioWaveform" :size="14" />音效 {{ soundPlan.effects }} 处</span>
            <span><base-icon icon="Music" :size="13" />配乐 {{ soundPlan.segments }} 段</span>
          </span>
          <base-button size="xs" variant="ghost" @click="dialog = 'source'"
            ><base-icon icon="BookOpenText" :size="14" />原稿对照</base-button
          >
          <base-button v-if="!viewing" size="xs" variant="ghost" @click="handleScript"
            ><base-icon icon="Pencil" :size="14" />编辑剧本</base-button
          >
        </div>
        <div v-if="viewing" class="episode-stage__notice">
          <strong>历史录音 · 只读回听</strong><base-button size="xs" @click="showVersion()">返回当前</base-button>
          <base-button size="xs" @click="handleRestore">恢复这一版</base-button>
        </div>
        <div v-else-if="issues.length" class="episode-stage__notice">
          <button type="button" class="episode-stage__pending" @click="locate(issues[0]!)">
            <base-icon icon="CircleAlert" :size="14" />待处理 {{ issues.length }} 句
          </button>
          <div class="episode-stage__issues">
            <button
              v-for="group in groups"
              :key="group.kind"
              type="button"
              :class="{ 'is-active': flags[current]?.includes(group.kind) }"
              @click="focusIssue(group.kind)"
            >
              {{ group.label }} {{ group.count }}{{ group.unit }}
            </button>
          </div>
          <base-button size="xs" variant="ghost" @click="jump(-1)"
            ><base-icon icon="ChevronLeft" :size="14" />上一处</base-button
          >
          <base-button size="xs" variant="ghost" @click="jump(1)"
            >下一处<base-icon icon="ChevronRight" :size="14"
          /></base-button>
        </div>
        <div ref="scroll" class="episode-stage__scroll">
          <template v-for="(line, i) in lines" :key="i">
            <div
              v-if="segmentHeads.has(i)"
              class="episode-stage__segment"
              :class="{ 'is-current': current >= i && current <= segmentHeads.get(i)!.end }"
            >
              <base-icon icon="AudioLines" :size="15" />
              <strong>第 {{ segmentHeads.get(i)!.number }} 段</strong>
              <span class="episode-stage__people">{{ segmentHeads.get(i)!.names }}</span>
              <small
                >{{ segmentHeads.get(i)!.end === i ? '独录' : segmentHeads.get(i)!.end - i + 1 + ' 句连录' }} · 约
                {{ segmentHeads.get(i)!.duration }} 秒</small
              >
              <base-button
                v-if="!viewing"
                size="xs"
                variant="ghost"
                :class="{ 'episode-stage__scored': line.soundscape }"
                :title="line.soundscape || '由千问随本段人声合成环境音与动作声'"
                @click="handleScene(segmentHeads.get(i)!)"
                ><base-icon icon="Sparkles" :size="13" />{{
                  line.soundscape ? '已设场景声音' : '场景声音'
                }}</base-button
              >
              <base-button
                v-if="segmentHeads.get(i)!.recorded"
                variant="ghost"
                size="xs"
                @click="handleSegmentPlay(segmentHeads.get(i)!)"
                ><base-icon icon="Play" :size="13" />回听本段</base-button
              >
              <base-button v-if="!viewing" size="xs" variant="ghost" @click="handleRequest(segmentHeads.get(i)!)">{{
                segmentHeads.get(i)!.recorded ? '返录本段' : '试制本段'
              }}</base-button>
            </div>
            <p v-if="line.soundscape && segmentHeads.has(i)" class="episode-stage__soundscape">
              <base-icon icon="AudioLines" :size="14" />随段合成 · {{ line.soundscape }}
            </p>
            <article
              :data-line="i"
              class="episode-stage__line"
              :class="{
                'episode-stage__line--active': i === current,
                'episode-stage__line--quoted': range[0] !== range[1] && i >= range[0] && i <= range[1],
                'episode-stage__line--issue': !viewing && !!flags[i]?.length,
                'episode-stage__line--ready': !viewing && !flags[i]?.length,
              }"
            >
              <template v-for="(cue, index) in soundRows[i]" :key="'music' + index">
                <button
                  v-if="cue.kind === 'bgm'"
                  type="button"
                  class="episode-stage__music"
                  :disabled="!!viewing"
                  @click="handleMix('bgm', i, index)"
                >
                  <base-icon icon="Music" :size="14" />{{ cue.name }} · {{ cue.action }} · {{ cue.level || '标准' }}
                  <span></span> 第 {{ i + 1 }}–{{ cueEnd(i, cue, lines.length) + 1 }} 句 · {{ cue.exit }}
                  {{ cue.track ? '' : ' · 待匹配' }} <base-icon icon="ChevronRight" :size="13" />
                </button>
              </template>
              <div class="episode-stage__read">
                <span class="episode-stage__number u-tabular" :title="'第 ' + (i + 1) + ' 句'">{{
                  String(i + 1).padStart(2, '0')
                }}</span>
                <button
                  type="button"
                  class="episode-stage__byline"
                  :class="{ 'episode-stage__byline--unknown': !who(line) }"
                  :disabled="!!viewing"
                  :popovertarget="speakerMenu"
                  :aria-label="'第 ' + (i + 1) + ' 句，选择说话人，' + (who(line)?.name || line.speaker || '待确认')"
                  @click="selectLine(i)"
                >
                  <img
                    v-if="portraits.has(line.roleId)"
                    class="episode-stage__avatar"
                    :class="{ 'episode-stage__avatar--narrator': who(line)?.roleType === 'narrator' }"
                    :src="portraits.get(line.roleId)"
                    alt=""
                    loading="lazy"
                  />
                  <span v-else class="episode-stage__unknown"><base-icon icon="CircleHelp" :size="16" /></span>
                  <strong :title="who(line)?.name || line.speaker">{{
                    who(line)?.name || line.speaker || '待确认'
                  }}</strong>
                  <base-icon v-if="!viewing" class="episode-stage__chevron" icon="ChevronDown" :size="13" />
                </button>
                <button
                  type="button"
                  class="episode-stage__copy"
                  :aria-pressed="i >= range[0] && i <= range[1]"
                  @click="locate(i, $event.shiftKey, false)"
                >
                  <span class="episode-stage__text">{{ line.text }}</span>
                  <span v-if="line.delivery?.trim()" class="episode-stage__delivery" title="演播指导">
                    <base-icon icon="AudioLines" :size="14" />
                    <span>{{ line.delivery.trim() }}</span>
                  </span>
                </button>
                <div v-if="!viewing" class="episode-stage__status">
                  <span class="episode-stage__summary-tag">
                    <base-icon :icon="lineStatus[i] ? 'CircleAlert' : 'Check'" :size="13" />
                    {{ lineStatus[i] || '可配音' }}
                  </span>
                  <div class="episode-stage__actions">
                    <button
                      v-if="flags[i]?.includes('speaker')"
                      type="button"
                      :popovertarget="speakerMenu"
                      data-align="end"
                      @click="selectLine(i)"
                    >
                      <base-icon icon="UserPlus" :size="13" />确认说话人
                    </button>
                    <template v-else-if="flags[i]?.includes('unbound') || flags[i]?.includes('unavailable')">
                      <button type="button" @click="pick(i, 'choose')">
                        <base-icon icon="Mic" :size="13" />{{
                          flags[i]?.includes('unavailable') ? '更换失效音色' : '选配音'
                        }}
                      </button>
                      <button type="button" aria-label="设计音色" title="设计音色" @click="pick(i, 'design')">
                        <base-icon icon="WandSparkles" :size="14" />
                      </button>
                    </template>
                    <button
                      v-else
                      type="button"
                      :title="'更换音色 · ' + who(line)?.voiceLabel"
                      aria-label="更换音色"
                      @click="pick(i, 'choose')"
                    >
                      <base-icon icon="Mic" :size="14" />
                      <span class="episode-stage__voice">{{ who(line)?.voiceLabel || '更换音色' }}</span>
                    </button>
                    <button
                      v-if="flags[i]?.includes('delivery')"
                      type="button"
                      class="episode-stage__guide"
                      :popovertarget="guideMenu"
                      @click="selectLine(i)"
                    >
                      <base-icon icon="AudioLines" :size="14" />补演播指导
                    </button>
                  </div>
                </div>
              </div>
              <div v-if="soundRows[i]?.some((c) => c.kind === 'sfx')" class="episode-stage__sounds">
                <template v-for="(cue, index) in soundRows[i]" :key="index">
                  <div v-if="cue.kind === 'sfx'" class="episode-stage__sound">
                    <button
                      v-if="cue.track"
                      type="button"
                      :aria-label="'试听' + cue.name"
                      @click="previewSound(cue.track)"
                    >
                      <base-icon :icon="player.isTrackPlaying(cue.track.id) ? 'Pause' : 'Play'" :size="12" />
                    </button>
                    <button type="button" :disabled="!!viewing" @click="handleMix('sfx', i, index)">
                      <base-icon v-if="!cue.track" icon="AudioWaveform" :size="13" />
                      {{ cue.name }} · {{ cue.action || '句前' }} <span v-if="!cue.track">待匹配</span>
                      <base-icon icon="ChevronDown" :size="12" />
                    </button>
                  </div>
                </template>
              </div>
            </article>
          </template>
        </div>
        <line-editors
          v-if="!viewing"
          :speaker-menu="speakerMenu"
          :guide-menu="guideMenu"
          :roles="props.work.characters"
          :portraits="portraits"
          :selected="lines[current]?.roleId"
          :index="current"
          @assign="handleAssign(current, $event)"
          @add="handleAdd(current, $event)"
          @delivery="confirmDelivery"
        />
        <div class="episode-stage__player">
          <base-button variant="icon" :disabled="!audio" :aria-label="playing ? '暂停' : '模拟试听'" @click="handlePlay"
            ><base-icon :icon="playing ? 'Pause' : 'Play'" :size="16"
          /></base-button>
          <span>{{
            audio
              ? (preview ? '本段 · ' : '') +
                formatDramaDuration(elapsed) +
                ' / ' +
                formatDramaDuration(audio.duration) +
                ' · 模拟试听'
              : changed
                ? '剧本已更新，旧录音可回听'
                : '尚未生成配音'
          }}</span>
          <progress v-if="audio" :value="elapsed" :max="audio.duration" aria-label="模拟试听进度" />
          <base-button v-if="preview" variant="ghost" size="xs" @click="locate(current)">结束段落试听</base-button>
          <base-button v-if="data.takes.length" variant="ghost" size="xs" @click="dialog = 'history'"
            ><base-icon icon="History" :size="14" />版本 {{ data.selected + 1 }}</base-button
          >
        </div>
      </section>
      <aside class="episode-stage__panel">
        <div class="episode-stage__bar">
          <base-icon icon="Sparkles" :size="16" /><strong>AI 导演</strong><span>演示</span>
        </div>
        <div ref="chat" class="episode-stage__chat">
          <div v-if="!viewing && lines[current]" class="episode-stage__tools">
            <small>第 {{ range[0] + 1 }}{{ range[0] === range[1] ? '' : '–' + (range[1] + 1) }} 句</small>
            <div>
              <base-button size="xs" @click="handleMix('sfx')"
                ><base-icon icon="AudioWaveform" :size="14" />添加音效</base-button
              >
              <base-button size="xs" @click="handleMix('bgm')"
                ><base-icon icon="Music" :size="14" />添加配乐</base-button
              >
            </div>
            <base-button
              v-if="range[0] === range[1] && (!segmentHeads.has(current) || lines[current]?.breakBefore)"
              size="xs"
              variant="ghost"
              @click="handleSplit"
              >{{ lines[current]?.breakBefore ? '取消手动拆段' : '从此句拆段' }}</base-button
            >
          </div>
          <div v-if="!data.messages.length" class="episode-stage__intro">
            <base-icon icon="AudioWaveform" :size="32" />
            <strong>想听到怎样的表演？</strong>
            <p>点击台词引用一句，按住 Shift 连选多句。先看改动，再决定是否采纳。</p>
          </div>
          <div v-for="(item, i) in data.messages" :key="i" class="episode-stage__message">
            <p>{{ item.author }}</p>
            {{ item.reply }}
          </div>
          <div v-if="proposal" class="episode-stage__proposal">
            <strong>{{
              proposal.music ? '本集配乐' : '第 ' + (proposal.from + 1) + ' 至 ' + (proposal.to + 1) + ' 句'
            }}</strong>
            <p>{{ proposal.body }}</p>
            <p>{{ !data.takes.length ? '采纳后用于首次录制' : impact ? '需录制 ' + impact : '可复用全部人声' }}</p>
            <base-button variant="ghost" size="xs" @click="proposal = undefined">放弃</base-button>
            <base-button variant="primary" size="xs" @click="handleAccept">采纳调整</base-button>
          </div>
        </div>
        <div v-if="!viewing" class="episode-stage__composer">
          <div class="episode-stage__row">
            <base-button
              size="xs"
              variant="ghost"
              @click="
                locate(0);
                locate(lines.length - 1, true);
              "
              >引用整集</base-button
            >
            <base-button size="xs" variant="ghost" @click="handleDiscuss(true)">去掉配乐</base-button>
            <base-button v-if="undo" size="xs" variant="ghost" @click="handleUndo">撤销</base-button>
          </div>
          <div class="episode-stage__input">
            <small>引用第 {{ range[0] + 1 }}{{ range[1] === range[0] ? '' : '–' + (range[1] + 1) }} 句</small>
            <textarea
              v-model="message"
              placeholder="说说你想调整的地方…"
              @keydown.enter.exact.prevent="!$event.isComposing && handleDiscuss()"
            />
            <div class="episode-stage__row">
              <chat-model />
              <base-button size="xs" variant="primary" :disabled="!message.trim()" @click="handleDiscuss()"
                ><base-icon icon="Send" :size="13" />发送</base-button
              >
            </div>
          </div>
        </div>
      </aside>
    </div>
    <mix-dialog
      v-if="mix"
      :lines="lines"
      :start="mix.start"
      :end="mix.end"
      :kind="mix.kind"
      :cue="mix.cue"
      @close="mix = undefined"
      @save="handleSaveMix" />
    <voice-dialogs ref="voices" :title="props.work.title" :sources="[lines]" @change="edited" />
    <base-dialog
      :model-value="!!dialog"
      :title="titles[dialog]"
      :width="dialog === 'source' || dialog === 'script' ? 760 : 470"
      align-center
      @update:model-value="dialog = ''"
    >
      <div class="episode-stage__dialog">
        <template v-if="dialog === 'generate'">
          <strong>{{ trialBlock ? '本段 · ' + scopeLabel(requested) : '整集 · ' + blocks.length + ' 段表演' }}</strong>
          <p>
            {{
              trialBlock
                ? requested.length === 1
                  ? '本次独录 1 句'
                  : '本次连录 ' + requested.length + ' 句'
                : '新录 ' + scope.length + ' 句 · 复用 ' + (lines.length - scope.length) + ' 句'
            }}
          </p>
          <p v-if="requested.length && !trialBlock">录制范围 {{ scopeLabel(requested) }}</p>
          <p v-for="scene in requestedScenes" :key="scene.number">
            第 {{ scene.number }} 段 · 随人声合成 {{ scene.prompt }}
          </p>
          <p v-if="requestVoices.length">参考音色 {{ requestVoices.join('、') }}</p>
          <p v-if="missingCues && !trialBlock">本集有 {{ missingCues }} 处素材待匹配，本次混音将略过。</p>
          <p>{{ requested.length ? '离线模拟百炼合成，不上传样音、不收费。' : '只更新本地模拟混音，保留人声。' }}</p>
        </template>
        <template v-if="dialog === 'scene' && sceneBlock">
          <strong
            >第 {{ segmentHeads.get(sceneBlock.start)?.number }} 段 · {{ scopeLabel(blockIndices(sceneBlock)) }} ·
            {{ segmentHeads.get(sceneBlock.start)?.names }}</strong
          >
          <p>环境音和动作声会与这段人声一起生成。需要单独调整位置或音量时，请用「添加音效」。</p>
          <textarea
            v-model="scenePrompt"
            class="episode-stage__scene-input"
            maxlength="500"
            aria-label="场景声音描述"
            placeholder="例如 空旷的旧宅，远处偶尔传来风声，人物压低声音说话，保留房间的自然回声。"
          />
          <base-button
            size="xs"
            variant="ghost"
            @click="
              scenePrompt = '安静的旧宅里，远处传来很轻的风声，人物说话带一点空房间的回响。对白清楚靠前，不加音乐。'
            "
            >填入旧宅示例</base-button
          >
          <p v-if="segmentHeads.get(sceneBlock.start)?.recorded">
            修改或移除描述需要重新录制本段，旧版整集录音仍可回听。
          </p>
          <p>保存只更新剧本，试制时生效。当前为离线演示。</p>
        </template>
        <template v-if="dialog === 'source'">
          <div class="episode-stage__compare">
            <div>
              <strong>留存原稿</strong>
              <p>{{ props.episode.sourceText }}</p>
            </div>
            <div>
              <strong>当前剧本</strong>
              <p>{{ data.draft }}</p>
            </div>
          </div>
        </template>
        <template v-if="dialog === 'script'">
          <p>每行一句，空行分场。修改保留原稿和旧录音。</p>
          <textarea v-model="draft" aria-label="编辑剧本" placeholder="角色（演法）：台词" />
        </template>
        <template v-if="dialog === 'export'"
          ><strong>{{ props.episode.title }}</strong>
          <p>将采用当前混音模拟导出，不生成实际音频文件。</p></template
        >
        <template v-if="dialog === 'history'">
          <base-button v-for="(take, i) in data.takes" :key="i" @click="showVersion(i)"
            >回听版本 {{ i + 1 }} · {{ formatDramaDuration(take.duration) }} {{ i === data.selected ? ' · 当前' : ''
            }}{{ take.exported ? ' · 已模拟导出' : '' }}</base-button
          >
        </template>
      </div>
      <template #footer>
        <base-button
          v-if="dialog === 'scene' && sceneBlock && lines[sceneBlock.start]?.soundscape"
          variant="ghost"
          @click="handleSaveScene(true)"
          >移除场景声音</base-button
        >
        <base-button @click="dialog = ''">{{
          dialog === 'source' || dialog === 'history' ? '关闭' : '取消'
        }}</base-button>
        <base-button
          v-if="dialog === 'scene'"
          variant="primary"
          :disabled="!scenePrompt.trim()"
          @click="handleSaveScene()"
          >保存到本段</base-button
        >
        <base-button v-if="dialog === 'script'" variant="primary" :disabled="!draft.trim()" @click="handleStage"
          >更新配戏</base-button
        >
        <base-button v-if="dialog === 'generate'" variant="primary" @click="handleGenerate">{{
          trialBlock ? '确认试制' : requested.length ? '确认生成' : '更新混音'
        }}</base-button>
        <base-button v-if="dialog === 'export'" variant="primary" @click="handleExport">模拟导出</base-button>
      </template>
    </base-dialog>
    <base-dialog v-model="showCast" title="角色管理" :width="1024" align-center>
      <work-cast
        :title="props.work.title"
        :model-value="props.work.characters"
        :sources="[lines]"
        @change="edited"
      /> </base-dialog
  ></base-page>
</template>
<script setup lang="ts">
import WorkCast from '@/components/business/work-cast/index.vue';
import ChatModel from '@/components/business/chat-model/index.vue';
import VoiceDialogs from '@/components/business/role-card/voice-dialogs.vue';
import { blockIndices } from '@/engine/performance';
import { cueEnd } from '@/engine/sound-plan';
import MixDialog from './mix-dialog.vue';
import LineEditors from './line-editors.vue';
import StudioProgress from './studio-progress.vue';
import { formatDramaDuration, rolePortraits } from '@/utils';
import type { AudioPlayerTrack, DramaProject, DramaEpisode } from '@/types';
import { useEpisodeStudio } from './composables/use-episode-studio';

/**
 * 仅接收当前路由核对过的作品与单集。
 */
interface Props {
  /**
   * 角色与声音来自同一部作品
   */
  work: DramaProject;
  /**
   * 当前编辑的单集
   */
  episode: DramaEpisode;
}
const showCast = ref(false);
const props = defineProps<Props>();
const router = useRouter();
const titles: Record<string, string> = {
  scene: '千问合成 · 场景声音',
  generate: '确认制作范围',
  source: '原稿对照',
  script: '编辑剧本',
  history: '录音版本',
  export: '导出成片',
};
const {
  data,
  lines,
  soundPlan,
  blocks,
  segmentHeads,
  preview,
  sceneBlock,
  scenePrompt,
  handleScene,
  handleSaveScene,
  requestedScenes,
  handleSplit,
  handleSegmentPlay,
  handleRequest,
  trialBlock,
  requested,
  requestVoices,
  missingCues,
  scopeLabel,
  mix,
  handleMix,
  handleSaveMix,
  soundRows,
  player,
  issues,
  lineStatus,
  progress,
  groups,
  flags,
  confirmDelivery,
  focusIssue,
  edited,
  stop,
  current,
  range,
  scope,
  recorded,
  ready,
  changed,
  saved,
  elapsed,
  playing,
  audio,
  who,
  dialog,
  draft,
  message,
  proposal,
  undo,
  impact,
  viewing,
  locate,
  jump,
  handleAdd,
  handleAssign,
  handleScript,
  handleStage,
  handleDiscuss,
  handleAccept,
  handleUndo,
  handleGenerate,
  handleExport,
  handlePlay,
  showVersion,
  handleRestore,
} = useEpisodeStudio(props.work, props.episode);
const portraits = computed(() => rolePortraits(props.work.characters));
const previewSound = (track: AudioPlayerTrack) => {
  stop();
  player.playTrack(track);
};
const voices = useTemplateRef<InstanceType<typeof VoiceDialogs>>('voices');
const speakerMenu = useId();
const guideMenu = useId();
// 行内操作不触发居中滚动，避免弹层在打开时离开点击位置。
const selectLine = (i: number) => locate(i, false, false);
const pick = (i: number, mode: 'choose' | 'design') => {
  selectLine(i);
  const role = who(lines.value[i]!);
  if (role) voices.value?.open(role, mode);
};
</script>
<style lang="scss" src="./index.scss" scoped></style>
