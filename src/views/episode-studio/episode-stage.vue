<template>
  <prepare-progress
    v-if="progress?.mode === 'prepare'"
    :title="props.work.title + ' / ' + props.episode.title"
    :characters="props.episode.sourceText.length"
    :lines="preparationLines"
    @complete="handlePrepared"
    @back="router.push({ name: 'drama-detail', params: { dramaId: props.work.id } })"
  />
  <studio-progress
    v-else-if="progress"
    :mode="progress.mode"
    :tasks="progress.tasks"
    @complete="handleProgressComplete"
    @stop="handleStopProgress"
    :title="props.work.title + '  /  ' + props.episode.title"
    :note="
      progress.mode === 'export'
        ? '版本 ' + (data.selected + 1) + ' · ' + data.lines.length + ' 句'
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
          <strong>版本 {{ (history ?? 0) + 1 }} · 只读回听</strong
          ><base-button size="xs" @click="showVersion()">返回当前</base-button>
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
        <div v-if="!viewing && batch && batchRows.length && batchRole" class="episode-stage__batch">
          <base-icon icon="Users" :size="14" />另有 {{ batchRows.length }} 句署名「{{ batch.speaker }}」
          <base-button size="xs" variant="ghost" @click="openBatch"
            >一起指给{{ batchRole.name }} <base-icon icon="ChevronRight" :size="13"
          /></base-button>
          <base-button size="xs" variant="ghost" @click="batch = undefined">忽略</base-button>
        </div>
        <div
          ref="scroll"
          class="episode-stage__scroll"
          @pointerdown.capture="extending = false"
          @mousedown.left.shift.prevent
          @mouseup.left="extending = false"
          @wheel.passive="hold"
          @touchmove.passive="hold"
          @pointerdown.self="hold"
          @keydown.page-down="hold"
          @keydown.page-up="hold"
        >
          <template v-for="(line, i) in lines" :key="i">
            <div
              v-if="segmentHeads.has(i)"
              class="episode-stage__segment"
              :class="{
                'is-current': current >= i && current <= segmentHeads.get(i)!.end,
                'is-playing': playing && playHead === i,
              }"
            >
              <base-icon icon="AudioLines" :size="15" />
              <strong>第 {{ segmentHeads.get(i)!.number }} 段</strong>
              <span class="episode-stage__people">{{ segmentHeads.get(i)!.names }}</span>
              <small
                >{{ segmentHeads.get(i)!.end === i ? '独录' : segmentHeads.get(i)!.end - i + 1 + ' 句连录' }} · 约
                {{ segmentHeads.get(i)!.duration }} 秒</small
              >
              <span v-if="playing && playHead === i" class="episode-stage__now">播放中</span>
              <div class="episode-stage__slot">
                <base-button
                  v-if="segmentHeads.get(i)!.recorded"
                  variant="ghost"
                  size="xs"
                  :aria-label="'回听第 ' + segmentHeads.get(i)!.number + ' 段'"
                  @click="handleSegmentPlay(segmentHeads.get(i)!)"
                >
                  <base-icon icon="Play" :size="14" /><span class="episode-stage__expand">回听本段</span>
                </base-button>
                <base-button
                  v-else-if="!viewing"
                  class="episode-stage__try"
                  size="xs"
                  variant="ghost"
                  @click="handleRequest(segmentHeads.get(i)!)"
                  >试制本段</base-button
                >
              </div>
              <template v-if="!viewing">
                <base-button
                  variant="icon"
                  size="xs"
                  :popovertarget="menuId + i"
                  :aria-label="'第 ' + segmentHeads.get(i)!.number + ' 段更多操作'"
                  ><base-icon icon="Ellipsis" :size="16"
                /></base-button>
                <div :id="menuId + i" popover="auto" class="episode-stage__menu" @click="closeMenu">
                  <button type="button" @click="handleRequest(segmentHeads.get(i)!)">
                    <base-icon icon="Mic" :size="14" />{{ segmentHeads.get(i)!.recorded ? '返录本段' : '试制本段' }}
                  </button>
                  <button type="button" @click="handleScene(segmentHeads.get(i)!)">
                    <base-icon icon="AudioLines" :size="14" />场景声音
                  </button>
                </div>
              </template>
            </div>
            <button
              v-if="line.soundscape && segmentHeads.has(i)"
              type="button"
              :disabled="!!viewing"
              class="episode-stage__soundscape"
              @click="handleScene(segmentHeads.get(i)!)"
            >
              <base-icon icon="AudioLines" :size="14" />随段合成 · {{ line.soundscape }}
            </button>
            <article
              :data-line="i"
              class="episode-stage__line"
              @mouseenter="extending && $event.buttons === 1 && quote(i, true)"
              :class="{
                'episode-stage__line--active': i === current && (!quoted || !!flags[i]?.length),
                'episode-stage__line--quoted': quoted && i >= range[0] && i <= range[1],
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
                    line.speaker || who(line)?.name || '待确认'
                  }}</strong>
                  <base-icon v-if="!viewing" class="episode-stage__chevron" icon="ChevronDown" :size="13" />
                </button>
                <div class="episode-stage__copy">
                  <button
                    type="button"
                    class="episode-stage__text"
                    :aria-pressed="quoted && i >= range[0] && i <= range[1]"
                    :disabled="!!viewing"
                    @mousedown.left.prevent="beginQuote(i, $event)"
                    @click="quote(i, $event.shiftKey)"
                  >
                    {{ line.text }}
                  </button>
                  <button
                    v-if="line.delivery?.trim()"
                    type="button"
                    class="episode-stage__delivery"
                    :title="viewing ? '演播指导' : '修改演播指导'"
                    :disabled="!!viewing"
                    :popovertarget="guideMenu"
                    @click="selectLine(i)"
                  >
                    <base-icon icon="AudioLines" :size="14" />
                    <span>{{ line.delivery.trim() }}</span>
                  </button>
                </div>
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
                      {{ cue.name }} · {{ cue.action || '句前'
                      }}{{ cue.level && cue.level !== '标准' ? ' · ' + cue.level : '' }}
                      <span v-if="!cue.track">待匹配</span>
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
          :delivery="lines[current]?.delivery"
          :hint="
            selectedBlock && segmentHeads.get(selectedBlock.start)?.recorded
              ? '修改后需返录' + scopeLabel(blockIndices(selectedBlock))
              : undefined
          "
          @assign="handleAssign(current, $event)"
          @add="handleAdd(current, $event)"
          @delivery="confirmDelivery"
        />
        <div v-if="quoted" class="episode-stage__tools" role="toolbar" aria-label="选中台词操作">
          <strong>{{ rangeLabel }}</strong>
          <base-button size="xs" variant="ghost" @click="handleMix('sfx')"
            ><base-icon icon="AudioWaveform" :size="14" />添加音效<span v-if="range[0] !== range[1]">
              · 第 {{ range[0] + 1 }} 句</span
            ></base-button
          >
          <base-button size="xs" variant="ghost" @click="handleMix('bgm')"
            ><base-icon icon="Music" :size="13" />添加配乐</base-button
          >
          <base-button
            v-if="
              range[0] === range[1] && range[0] > 0 && (!segmentHeads.has(range[0]) || lines[range[0]]?.breakBefore)
            "
            size="xs"
            variant="ghost"
            @click="handleSplit"
          >
            {{ lines[range[0]]?.breakBefore ? '取消手动拆段' : '从此句拆段' }}
          </base-button>
          <base-button size="xs" variant="ghost" @click="clearSelection"
            ><base-icon icon="X" :size="13" />清除</base-button
          >
        </div>
        <div class="episode-stage__player">
          <base-button variant="icon" :disabled="!audio" :aria-label="playing ? '暂停' : '模拟试听'" @click="handlePlay"
            ><base-icon :icon="playing ? 'Pause' : 'Play'" :size="16"
          /></base-button>
          <span class="u-tabular">{{
            audio
              ? (preview ? '本段 · ' : '') + formatDramaDuration(elapsed) + ' / ' + formatDramaDuration(audio.duration)
              : changed
                ? '剧本已更新，旧录音可回听'
                : '尚未生成配音'
          }}</span>
          <base-slider
            v-if="audio"
            :model-value="elapsed"
            :min="0"
            :max="audio.duration"
            :step="1"
            aria-label="模拟试听进度"
            :readout="formatDramaDuration(elapsed)"
            @update:model-value="seek"
          />
          <base-button v-if="playing && !follow" variant="ghost" size="xs" @click="backToPlay">回到播放处</base-button>
          <base-button v-if="preview" variant="ghost" size="xs" @click="endPreview">结束试听</base-button>
          <template v-else-if="audio && modified !== undefined && !viewing && !playing">
            <base-button size="xs" variant="ghost" @click="playFrom(modified)">从修改处回听</base-button>
            <base-button size="xs" variant="ghost" @click="playFrom(0)">从头播放</base-button>
          </template>
          <base-button v-if="data.takes.length" variant="ghost" size="xs" @click="dialog = 'history'"
            ><base-icon icon="History" :size="14" />版本 {{ (history ?? data.selected) + 1 }}</base-button
          >
        </div>
      </section>
      <aside class="episode-stage__panel">
        <div class="episode-stage__bar">
          <base-icon icon="Sparkles" :size="16" /><strong>AI 导演</strong><span>演示</span>
        </div>
        <div ref="chat" class="episode-stage__chat">
          <div v-if="viewing" class="episode-stage__intro">
            <strong>历史版本 · 只读</strong>
            <p>返回当前版本后可继续讨论，已选台词和输入内容将保留。</p>
          </div>
          <div v-else-if="!data.messages.length" class="episode-stage__intro">
            <template v-if="notes">
              <strong><base-icon icon="AudioLines" :size="16" />导演构思</strong>
              <p>{{ notes.intro }}</p>
              <small v-if="notes.notes.length">第 {{ (lines[current]?.scene ?? 0) + 1 }} 场 · 演法</small>
              <p v-for="(note, n) in notes.notes" :key="n">{{ note }}</p>
            </template>
            <strong v-else>想听到怎样的表演？</strong>
            <small>点台词引用一句，按住 Shift 连选。未选时讨论整集。</small>
          </div>
          <div v-for="(item, i) in viewing ? [] : data.messages" :key="i" class="episode-stage__message">
            <p>{{ item.author }}</p>
            {{ item.reply }}
          </div>
          <div v-if="proposal && !viewing" class="episode-stage__proposal">
            <strong>{{
              proposal.kind === 'music'
                ? '本集配乐'
                : '第 ' +
                  (proposal.from + 1) +
                  (proposal.to === proposal.from ? '' : '–' + (proposal.to + 1)) +
                  ' 句 · ' +
                  { effect: '独立音效', space: '场景声音', delivery: '演播指导' }[proposal.kind]
            }}</strong>
            <p v-if="manualChanges.length" class="episode-stage__warning">
              将覆盖手改指导<span v-for="i in manualChanges" :key="i">
                · 第 {{ i + 1 }} 句「{{ lines[i]?.delivery }}」</span
              >
            </p>
            <p>
              {{
                proposal.kind === 'effect'
                  ? proposal.cue?.name + ' · ' + proposal.cue?.action + ' · ' + (proposal.cue?.level || '标准')
                  : proposal.body
              }}
            </p>
            <p v-if="proposal.warning" class="episode-stage__warning">{{ proposal.warning }}</p>
            <p>
              {{
                proposal.kind === 'music' || proposal.kind === 'effect'
                  ? '只更新混音，无需重录人声'
                  : !data.takes.length && !data.trials?.length
                    ? '采纳后用于首次录制'
                    : impact
                      ? '需录制 ' + impact
                      : '可复用已有录音'
              }}
            </p>
            <base-button v-if="proposal.kind === 'effect'" size="xs" @click="chooseEffect">{{
              needsAsset ? '匹配素材 · 导入或生成' : '调整音效'
            }}</base-button>
            <base-button variant="ghost" size="xs" @click="proposal = undefined">{{
              needsAsset ? '暂时略过' : '放弃'
            }}</base-button>
            <base-button v-if="!needsAsset" variant="primary" size="xs" @click="handleAccept">采纳调整</base-button>
          </div>
        </div>
        <div v-if="!viewing" class="episode-stage__composer">
          <div class="episode-stage__row">
            <base-button v-if="quoted" size="xs" variant="ghost" @click="clearSelection">讨论整集</base-button>
            <span v-else></span>
            <base-button size="xs" variant="ghost" @click="handleDiscuss(true)">去掉配乐</base-button>
            <base-button v-if="undo" size="xs" variant="ghost" @click="handleUndo">撤销</base-button>
          </div>
          <ai-prompt-bar
            v-model="message"
            class="episode-stage__input"
            label="与 AI 导演讨论表演"
            placeholder="说说你想调整的地方…"
            @send="handleDiscuss()"
          >
            <template #context>{{ quoted ? '引用' + rangeLabel : '讨论整集' }}</template>
          </ai-prompt-bar>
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
      :adding="mix.index < 0"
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
        <template v-if="dialog === 'batch' && batchRole">
          <strong>将勾选的台词指给{{ batchRole.name }}</strong>
          <p>只处理本集待确认的「{{ batch?.speaker }}」，保留原称呼，不修改角色别名。</p>
          <label v-for="i in batchRows" :key="i" class="episode-stage__candidate">
            <input v-model="checked" type="checkbox" :value="i" />
            <span
              ><small v-if="lines[i - 1]">{{ lines[i - 1]!.text }}</small
              >第 {{ i + 1 }} 句 · {{ lines[i]!.text }}<small v-if="lines[i + 1]">{{ lines[i + 1]!.text }}</small></span
            >
          </label>
        </template>
        <template v-if="dialog === 'export'"
          ><strong>{{ props.episode.title }}</strong>
          <p>将采用当前版本 {{ data.selected + 1 }} 的混音模拟导出，不生成实际音频文件。</p></template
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
        <base-button v-if="dialog === 'batch'" variant="primary" :disabled="!checked.length" @click="applyBatch"
          >确认归属 {{ checked.length }} 句</base-button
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
import AiPromptBar from '@/components/business/ai-prompt-bar/index.vue';
import VoiceDialogs from '@/components/business/role-card/voice-dialogs.vue';
import { blockIndices } from '@/engine/performance';
import { cueEnd } from '@/engine/sound-plan';
import MixDialog from './mix-dialog.vue';
import LineEditors from './line-editors.vue';
import PrepareProgress from './prepare-progress.vue';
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
  batch: '批量确认说话人',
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
  selectedBlock,
  notes,
  batch,
  batchRows,
  batchRole,
  checked,
  openBatch,
  applyBatch,
  history,
  manualChanges,
  needsAsset,
  chooseEffect,
  quoted,
  quote,
  clearSelection,
  modified,
  playFrom,
  playHead,
  seek,
  follow,
  hold,
  backToPlay,
  endPreview,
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
  handleStopProgress,
  handleProgressComplete,
  preparationLines,
  handlePrepared,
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
// 鼠标连选只改变台词范围，不把焦点留在正文按钮上。键盘仍走原生按钮的 click。
let extending = false;
const beginQuote = (i: number, event: MouseEvent) => {
  if (!event.shiftKey) return;
  extending = true;
  quote(i, true);
};
// 行内操作不触发居中滚动，避免弹层在打开时离开点击位置。
const selectLine = (i: number) => locate(i, false);
const menuId = useId();
const closeMenu = (event: MouseEvent) => (event.currentTarget as HTMLElement).hidePopover();
const rangeLabel = computed(
  () => '第 ' + (range.value[0] + 1) + (range.value[0] === range.value[1] ? '' : '–' + (range.value[1] + 1)) + ' 句'
);
const pick = (i: number, mode: 'choose' | 'design') => {
  selectLine(i);
  const role = who(lines.value[i]!);
  if (role) voices.value?.open(role, mode);
};
</script>
<style lang="scss" src="./index.scss" scoped></style>
