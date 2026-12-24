import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';

const read = (path) => readFileSync(new URL('../docs/' + path, import.meta.url), 'utf8');
const plan = JSON.parse(read('examples/clock-mix.json'));
const db = new DatabaseSync(':memory:');
const exec = (sql) => db.exec(sql);
const run = (sql, ...args) => db.prepare(sql).run(...args);
const value = (sql) => Object.values(db.prepare(sql).get())[0];
const insert = (table, row) =>
  run(
    'INSERT INTO ' +
      table +
      '(' +
      Object.keys(row).join(',') +
      ') VALUES (' +
      Object.keys(row)
        .map(() => '?')
        .join(',') +
      ')',
    ...Object.values(row)
  );
const rejected = (sql, why) => assert.throws(() => exec(sql), why);
const snapshot = (data = {}) => JSON.stringify({ schemaVersion: 1, ...data });
const work_id = 'clock';
const episode = { work_id, episode_id: 'ep1' };
const script = { ...episode, script_rev: 3 };
const space = 'workspace';
const expiry = Date.now() + 3600000;
const model = 'qwen-audio-3.1-tts-next';

exec(read('schema.sql'));
assert.equal(value('PRAGMA foreign_keys'), 1);
assert.equal(value("SELECT count(*) FROM library_items WHERE kind='sfx'"), 23);
assert.equal(value("SELECT count(*) FROM library_items WHERE kind='bgm'"), 12);

// 模型与代理采用一份全局偏好。未配置时没有可用模型。
for (const id of ['a', 'b', 'c'])
  insert('chat_models', {
    id,
    label: id,
    provider: 'local',
    model: id,
    endpoint: 'local',
    sort_order: id === 'c' ? 1 : 2,
  });
assert.equal(value('SELECT default_chat FROM preferences'), 'a');
exec("DELETE FROM chat_models WHERE id='a'");
assert.equal(value('SELECT default_chat FROM preferences'), 'c');
exec("UPDATE preferences SET default_chat='b'");
rejected("UPDATE preferences SET workspace_id='only-id'", /CHECK/);
rejected("UPDATE preferences SET speech_proxy_mode='independent'", /CHECK/);
run("UPDATE preferences SET workspace_id=?,speech_secret_ref='safe-ref'", space);
assert.equal(value('SELECT export_format FROM preferences'), 'wav');
assert.equal(value('SELECT loudness_target FROM preferences'), -16);

const hashes = new Map();
function asset(id, kind = 'audio') {
  const sha256 = (hashes.size + 1).toString(16).padStart(64, '0');
  insert('assets', { id, kind, relative_path: id + (kind === 'audio' ? '.wav' : '.png'), sha256 });
  hashes.set(id, sha256);
}
for (const a of plan.assets) asset(a.id);
for (const id of ['master', 'preview', 'source', 'local']) asset(id);
asset('cover', 'image');
const job = (id, kind = 'sfx') =>
  insert('generation_jobs', {
    id,
    kind,
    workspace_id: space,
    model,
    input_hash: id,
    manifest_json: snapshot({ kind }),
    created_at: 0,
    expires_at: expiry,
  });
job('sound');
rejected("UPDATE generation_jobs SET state='sending' WHERE id='sound'", /授权/);
exec("UPDATE generation_jobs SET approved_at=1,state='sending' WHERE id='sound'");
exec("UPDATE generation_jobs SET state='unknown' WHERE id='sound'");
rejected("UPDATE generation_jobs SET state='sending' WHERE id='sound'", /状态/);
exec("UPDATE generation_jobs SET state='received' WHERE id='sound'");
rejected("UPDATE generation_jobs SET result_asset_id='cover',state='ready' WHERE id='sound'", /类型/);
exec("UPDATE generation_jobs SET state='ready',result_asset_id='wood' WHERE id='sound'");
const sound = {
  kind: 'sfx',
  source: 'qwen',
  name: '两声敲门',
  group_name: '动作',
  keywords: '[]',
  loop: 0,
  duration_ms: 1200,
  file_name: 'wood.wav',
  format: 'WAV',
  size_label: '10 KB',
  asset_id: 'wood',
  job_id: 'sound',
  added_at: 1,
};
assert.throws(() => insert('library_items', { ...sound, id: 'invalid', kind: 'bgm' }), /CHECK/);
assert.throws(() => insert('library_items', { ...sound, id: 'invalid', asset_id: 'a1' }), /任务/);
insert('library_items', { ...sound, id: 'knock' });
assert.throws(() => insert('library_items', { ...sound, id: 'dup' }), /UNIQUE/);
insert('library_items', { ...sound, id: 'local', source: 'local', job_id: null, asset_id: 'local', added_at: 2 });
rejected("UPDATE library_items SET asset_id='cover' WHERE id='local'", /audio/);
exec("UPDATE library_items SET removed_at=1 WHERE id='sfx-004-01'");
assert.equal(value("SELECT count(*) FROM library_items WHERE removed_at IS NULL AND kind='sfx'"), 24);
assert.equal(
  value(
    "SELECT id FROM library_items WHERE kind='sfx' AND removed_at IS NULL ORDER BY added_at DESC,sort_order,id LIMIT 1"
  ),
  'local'
);

job('clone', 'clone');
rejected("UPDATE generation_jobs SET approved_at=2,state='sending' WHERE id='clone'", /授权/);
exec("UPDATE generation_jobs SET consent_at=1,approved_at=2,state='sending' WHERE id='clone'");
exec("UPDATE generation_jobs SET state='received' WHERE id='clone'");
exec("UPDATE generation_jobs SET state='ready',remote_id='zhou' WHERE id='clone'");
const people = ['narrator', 'lin', 'zhou'];
for (const id of people) {
  asset(id);
  const clone = id === 'zhou';
  insert('voices', {
    id,
    kind: clone ? 'cloned' : 'builtin',
    name: id,
    model: 'voice-source',
    remote_id: id,
    version: '1',
    sample_asset_id: 'preview',
    created_at: 0,
    ...(clone
      ? {
          job_id: 'clone',
          workspace_id: space,
          clone_source_id: 'source',
          clone_file_name: 'voice.wav',
          clone_duration_ms: 40000,
          clone_bytes: 8000000,
          normalized: 1,
          rights_ref: 'proof',
          preview_text: '试音',
        }
      : {}),
  });
  const ref = {
    id,
    voice_id: id,
    asset_id: id,
    duration_ms: 8000,
    bytes: 4096,
    mime: 'audio/wav',
    source: clone ? 'derived' : 'builtin',
    rights_ref: 'proof',
  };
  assert.throws(() => insert('voice_refs', { ...ref, duration_ms: 30001 }), /CHECK/);
  insert('voice_refs', ref);
}

const work = { id: work_id, title: '停摆的钟', created_at: 0, updated_at: 0, default_mode: 'faithful' };
assert.throws(() => insert('works', { ...work, origin: 'original' }), /CHECK/);
insert('works', work);
insert('works', { ...work, id: 'b' });
assert.equal(value("SELECT count(*) FROM characters WHERE role_type='narrator'"), 2);
const operation = {
  operation_id: 'op',
  kind: 'create_work',
  input_hash: '1',
  work_id,
  result_json: snapshot({ workId: work_id }),
};
insert('operation_results', operation);
assert.throws(() => insert('operation_results', operation), /UNIQUE/);
const draft = { work_id, base_rev: 0, preview_md: '钟响了', evidence_json: snapshot(), updated_at: 1 };
insert('book_drafts', draft);
assert.equal(value("SELECT outline_md FROM works WHERE id='clock'"), null);
const adopt = (body, rev) =>
  run("UPDATE works SET book_rev=book_rev+1,outline_md=?,book_saved_at=2 WHERE id='clock' AND book_rev=?", body, rev);
adopt('钟响了', 0);
assert.equal(adopt('迟到', 0).changes, 0);
assert.throws(() => insert('book_drafts', draft), /基线/);
adopt('钟响了两声', 1);
assert.equal(value('SELECT count(*) FROM book_drafts'), 0);
assert.equal(value('SELECT body_md FROM book_history WHERE rev=1'), '钟响了');
rejected("UPDATE works SET outline_md='改写' WHERE id='clock'", /递增/);

insert('manuscripts', {
  work_id,
  id: 'm',
  kind: 'prose',
  import_scope: 'book',
  title: '原稿',
  body: '甲乙丙丁戊己庚辛壬癸',
  created_at: 0,
});
for (const id of ['ep1', 'ep2'])
  insert('episodes', { work_id, id, number: id === 'ep1' ? 1 : 2, title: id, updated_at: 0 });
insert('episodes', { work_id: 'b', id: 'other', number: 1, title: '另一剧', updated_at: 0 });
assert.equal(value("SELECT mode FROM episodes WHERE id='ep1'"), 'faithful');
const section = { work_id, manuscript_id: 'm', title: '第一集', start_offset: 0, end_offset: 8, episode_id: 'ep1' };
insert('reading_plan', section);
insert('reading_plan', { ...section, start_offset: 8, end_offset: 10, episode_id: null, excluded: 1 });
assert.throws(() => insert('reading_plan', { ...section, start_offset: 1, episode_id: null }), /重叠/);
rejected("UPDATE reading_plan SET excluded=0,episode_id='other' WHERE start_offset=8", /FOREIGN KEY/);
rejected('UPDATE reading_plan SET episode_id=NULL WHERE start_offset=0', /已使用/);
rejected('DELETE FROM reading_plan WHERE start_offset=0', /已使用/);
rejected("UPDATE manuscripts SET body='改写'", /原稿/);
rejected('DELETE FROM manuscripts', /原稿/);
insert('sources', { ...episode, rev: 1, manuscript_id: 'm', start_offset: 0, end_offset: 8, created_at: 1 });
insert('story_notes', {
  work_id,
  id: 'note',
  book_rev: 2,
  kind: 'adaptation',
  body: '保留悬念',
  evidence_episode: 'ep1',
  updated_at: 0,
});
insert('conversation', {
  work_id,
  id: 'c',
  episode_id: 'ep1',
  scope: 'director',
  speaker: 'author',
  body: '再轻一点',
  created_at: 3,
});
insert('episode_drafts', { ...episode, body: '草稿', updated_at: 1 });

// 同一操作可查回进度。暂停保留草稿所有权，过期回调不能完成新一轮。
const preparation = {
  ...episode,
  id: 'prepare',
  kind: 'prepare',
  input_hash: 'input-1',
  base_json: snapshot({ bookRev: 2, sourceRev: 1, scriptRev: null }),
  created_at: 1,
  updated_at: 1,
};
insert('ai_runs', preparation);
assert.throws(() => insert('ai_runs', preparation), /UNIQUE/);
assert.throws(() => insert('ai_runs', { ...preparation, id: 'x', episode_id: 'other' }), /FOREIGN KEY/);
assert.throws(() => insert('ai_runs', { ...preparation, id: 'x', episode_id: null }), /CHECK/);
assert.throws(() => insert('ai_runs', { ...preparation, id: 'x', episode_id: 'ep2', base_json: '{}' }), /CHECK/);
rejected("UPDATE ai_runs SET input_hash='changed'", /基线/);
const step = { run_id: 'prepare', attempt: 1, phase: 'plan', chunk_key: 'scene-1', started_at: 2 };
const call = { ...step, kind: 'model', provider: 'local', model: 'demo' };
insert('ai_steps', { ...call, step_no: 1 });
rejected("UPDATE ai_runs SET state='succeeded'", /请先结束/);
rejected('UPDATE ai_steps SET total_tokens=-1', /CHECK/);
exec("UPDATE ai_steps SET state='succeeded',finished_at=3,input_tokens=5,output_tokens=7,total_tokens=12");
assert.equal(value("SELECT count(*) FROM ai_steps WHERE kind='checkpoint'"), 0);
const checkpoint = {
  ...step,
  step_no: 2,
  kind: 'checkpoint',
  state: 'succeeded',
  finished_at: 3,
  checkpoint_json: snapshot({ draftKey: 'scene-1', resultHash: 'verified' }),
};
assert.throws(() => insert('ai_steps', { ...checkpoint, checkpoint_json: null }), /CHECK/);
exec("BEGIN; UPDATE episode_drafts SET pending_json='{}' WHERE episode_id='ep1'");
insert('ai_steps', checkpoint);
exec('ROLLBACK');
assert.equal(value('SELECT pending_json FROM episode_drafts'), null);
assert.equal(value("SELECT count(*) FROM ai_steps WHERE kind='checkpoint'"), 0);
exec('BEGIN');
run('UPDATE episode_drafts SET pending_json=?', snapshot({ 'scene-1': '已校验' }));
insert('ai_steps', checkpoint);
exec('COMMIT');
insert('ai_steps', { ...call, chunk_key: 'scene-2', step_no: 3 });
exec("UPDATE ai_steps SET state='interrupted',finished_at=4 WHERE state='running'");
exec("UPDATE ai_runs SET state='paused',reason_code='WORKER_EXIT',updated_at=4");
assert.throws(() => insert('ai_runs', { ...preparation, id: 'competing' }), /UNIQUE/);
rejected(
  'INSERT OR REPLACE INTO ai_runs(id,work_id,episode_id,kind,input_hash,base_json,created_at,updated_at) ' +
    "SELECT 'replace',work_id,episode_id,kind,input_hash,base_json,5,5 FROM ai_runs WHERE id='prepare'",
  /随作品/
);
rejected("UPDATE ai_runs SET state='running'", /轮次/);
const resume = () =>
  run(
    "UPDATE ai_runs SET state='running',attempt=attempt+1,reason_code=NULL WHERE id='prepare' AND state='paused' AND attempt=1"
  );
assert.equal(resume().changes, 1);
assert.equal(resume().changes, 0);
assert.equal(run("UPDATE ai_runs SET state='succeeded' WHERE id='prepare' AND attempt=1").changes, 0);
assert.equal(value("SELECT chunk_key FROM ai_steps WHERE kind='checkpoint'"), 'scene-1');
assert.throws(() => insert('ai_steps', { ...call, step_no: 4 }), /轮次/);
assert.throws(() => insert('ai_steps', { ...checkpoint, attempt: 2, step_no: 4 }), /UNIQUE/);
rejected("UPDATE ai_steps SET state='succeeded' WHERE step_no=3", /不可改写/);
const resumed = { ...call, attempt: 2, step_no: 4, chunk_key: 'scene-2', started_at: 5 };
insert('ai_steps', resumed);
exec("UPDATE ai_steps SET state='succeeded',finished_at=6 WHERE step_no=4");
exec("UPDATE ai_runs SET state='stale',reason_code='BASE_CHANGED',updated_at=6");
rejected("UPDATE ai_runs SET state='succeeded'", /状态/);
assert.throws(() => insert('ai_steps', { ...resumed, step_no: 5 }), /已停止/);

// 作品级讨论允许无单集。工具不计 Token，补发总结单计，未知和已知 0 必须可区分。
insert('ai_runs', { ...preparation, id: 'chat', kind: 'discussion', episode_id: null });
const chat = { ...step, run_id: 'chat', phase: 'discussion', chunk_key: 'turn', state: 'succeeded', finished_at: 4 };
const tool = { ...chat, step_no: 1, kind: 'tool', tool_name: 'readStory' };
assert.throws(() => insert('ai_steps', { ...tool, total_tokens: 0 }), /CHECK/);
insert('ai_steps', tool);
insert('ai_steps', {
  ...call,
  ...chat,
  step_no: 2,
  kind: 'summary',
  input_tokens: 8,
  output_tokens: 0,
  total_tokens: 8,
});
exec("UPDATE ai_runs SET state='succeeded',updated_at=4 WHERE id='chat'");
const usage = " FROM ai_steps WHERE kind IN ('model','summary')";
assert.equal(value('SELECT sum(total_tokens)' + usage), 20);
assert.equal(value('SELECT count(*)-count(total_tokens)' + usage), 2);
assert.equal(value("SELECT output_tokens FROM ai_steps WHERE kind='summary'"), 0);
rejected("DELETE FROM ai_steps WHERE run_id='chat'", /随任务清理/);

for (const episode_id of ['ep1', 'ep2'])
  for (const kind of ['script', 'production']) {
    const event = { work_id, episode_id, local_day: '2026-12-23', kind };
    insert('activity', event);
    assert.throws(() => insert('activity', event), /UNIQUE/);
  }
assert.equal(value('SELECT count(*) FROM activity'), 4);
assert.equal(value('SELECT count(distinct local_day) FROM activity'), 1);
rejected("DELETE FROM characters WHERE work_id='clock'", /旁白/);
rejected("UPDATE characters SET id='speaker' WHERE work_id='clock'", /身份/);
exec("UPDATE characters SET name='讲述者',voice_id='narrator' WHERE work_id='clock'");
for (const id of ['lin', 'zhou']) {
  insert('characters', { work_id, id, name: '同名', role_type: 'lead', voice_id: id });
  insert('character_aliases', { work_id, character_id: id, alias: '老友' });
}
rejected("UPDATE characters SET name='旁白' WHERE id='lin'", /CHECK/);
rejected("UPDATE character_aliases SET alias='旁白'", /CHECK/);
insert('acting_memory', {
  work_id,
  character_id: 'lin',
  rev: 1,
  guidance: '收住尾音',
  evidence: '对话',
  approved_at: 1,
  related_character_id: 'zhou',
});
exec("UPDATE acting_memory SET revoked_at=3,revoke_reason='仅在旧宅'");
rejected('UPDATE acting_memory SET revoked_at=NULL', /撤销/);

const cast = ['narrator', 'lin', 'zhou', 'lin', 'zhou', 'narrator', 'lin'];
const lineId = (i) => 'L0' + (i + 1);
function publish(rev, missing = false, { extraMusic = false, earlyWait = false, changeDirection = false } = {}) {
  const s = { ...episode, script_rev: rev };
  insert('scripts', {
    ...episode,
    rev,
    mode: 'adapt',
    book_rev: 2,
    source_rev: 1,
    context_json: snapshot(),
    created_at: 3,
  });
  insert('scenes', { ...s, id: 'hall', direction: '旧宅', listener: '身边' });
  cast.forEach((character_id, i) => {
    const id = lineId(i);
    insert('lines', {
      ...s,
      id,
      character_id,
      position: i + 1,
      scene_id: 'hall',
      body: '台词' + i,
      direction: missing && i === 0 ? null : changeDirection && i === 2 ? '抢接' : '轻声',
    });
    const original = {
      ...s,
      line_id: id,
      ordinal: 1,
      relation: 'quote',
      manuscript_id: 'm',
      start_offset: i,
      end_offset: i + 1,
    };
    if (!i) assert.throws(() => insert('line_sources', { ...original, end_offset: 9 }), /超出/);
    insert('line_sources', original);
  });
  insert('line_listeners', { ...s, line_id: 'L03', character_id: 'lin' });
  insert('line_triggers', { ...s, line_id: 'L03', ordinal: 1, kind: 'line', target_line_id: 'L02' });
  const cue = {
    ...s,
    id: 'knock',
    kind: 'sfx',
    label: '敲门',
    decision: 'matched',
    asset_id: 'wood',
    start_line: 'L06',
    anchor_kind: 'end',
    wait_before_line: earlyWait ? 'L05' : 'L07',
  };
  insert('sound_cues', cue);
  insert('line_triggers', { ...s, line_id: 'L07', ordinal: 1, kind: 'cue', target_cue_id: 'knock' });
  insert('sound_cues', {
    ...s,
    id: 'low',
    kind: 'bgm',
    label: '低弦',
    asset_id: 'strings',
    decision: 'matched',
    start_line: 'L05',
    end_line: 'L06',
    gain_db: rev === 4 ? -20 : -23,
  });
  assert.throws(() => insert('sound_cues', { ...cue, id: 'bad', end_line: 'L02' }), /早于/);
  if (extraMusic)
    insert('sound_cues', {
      ...s,
      id: 'bgm2',
      kind: 'bgm',
      label: '弦乐',
      asset_id: 'strings',
      decision: 'matched',
      start_line: 'L06',
      end_line: 'L06',
    });
  const seal = () => run('UPDATE scripts SET published_at=4 WHERE rev=?', rev);
  for (const seg of plan.speech) {
    if (seg.segmentId === 's4') assert.throws(seal, /完整覆盖/);
    insert('segments', {
      ...s,
      id: seg.segmentId,
      first_line: seg.lineIds[0],
      last_line: seg.lineIds.at(-1),
      reason: '听觉转折',
    });
  }
  seal();
  assert.throws(() => insert('sound_cues', { ...cue, id: 'late' }), /追加/);
  run("UPDATE episodes SET script_rev=?,studio_opened_at=4 WHERE id='ep1'", rev);
}

function request(id, index, rev, { skip = false, slotOffset = 0, hash = id } = {}) {
  const seg = plan.speech[index];
  insert('quotes', {
    ...episode,
    id,
    script_rev: rev,
    workspace_id: space,
    manifest_hash: hash,
    manifest_json: snapshot({ id }),
    price_version: '1',
    expires_at: expiry,
  });
  insert('requests', {
    id,
    quote_id: id,
    ordinal: 1,
    segment_id: seg.segmentId,
    model,
    input_hash: hash,
    compiled_input_json: snapshot({ lineIds: seg.lineIds }),
  });
  const slots = new Map();
  for (const [i, line_id] of seg.lineIds.entries()) {
    if (skip && i === seg.lineIds.length - 1) break;
    const person = cast[Number(line_id.slice(1)) - 1];
    if (!slots.has(person)) {
      const slot = slots.size + 1 + slotOffset;
      slots.set(person, slot);
      insert('request_refs', {
        request_id: id,
        slot,
        ref_id: person,
        voice_id: person,
        voice_version: '1',
        asset_id: person,
        sha256: hashes.get(person),
      });
    }
    insert('request_lines', {
      request_id: id,
      line_id,
      position: i + 1,
      character_id: person,
      slot: slots.get(person),
    });
  }
}
const approve = (id, consent = 1) =>
  run('UPDATE quotes SET approved_at=2,reference_consent_at=? WHERE id=?', consent, id);
const state = (id, status) => run('UPDATE requests SET state=? WHERE id=?', status, id);
const send = (id) => state(id, 'sending');
publish(1, true);
request('missing', 0, 1);
approve('missing');
assert.throws(() => send('missing'), /演播指导/);
publish(3);
for (const [id, index, opts, error] of [
  ['empty', 0, { skip: true }, /参考槽/],
  ['incomplete', 1, { skip: true }, /缺句/],
  ['gap', 0, { slotOffset: 1 }, /参考槽/],
]) {
  request(id, index, 3, opts);
  approve(id);
  assert.throws(() => send(id), error);
}
request('denied', 0, 3);
assert.throws(() => send('denied'), /授权/);
approve('denied', null);
assert.throws(() => send('denied'), /授权/);
request('duplicate', 0, 3, { hash: 'r1' });
approve('duplicate');
for (const [i, seg] of plan.speech.entries()) {
  const id = seg.requestId;
  request(id, i, 3);
  approve(id);
  if (!i) {
    rejected("UPDATE lines SET body='变更' WHERE id='L01'", /追加/);
    rejected("DELETE FROM lines WHERE id='L01'", /删除/);
    rejected("UPDATE sound_cues SET end_line='L01'", /追加/);
    rejected("DELETE FROM request_refs WHERE request_id='r1'", /确认/);
    exec("UPDATE preferences SET workspace_id='wrong'");
    assert.throws(() => send(id), /授权/);
    run('UPDATE preferences SET workspace_id=?', space);
  }
  send(id);
  if (!i) {
    state(id, 'unknown');
    assert.throws(() => send(id), /授权|状态/);
    assert.throws(() => send('duplicate'), /UNIQUE/);
  }
  state(id, 'received');
  assert.throws(() => state(id, 'ready'), /落盘/);
  insert('recordings', { request_id: id, asset_id: seg.assetId, duration_ms: seg.endMs - seg.startMs });
  state(id, 'ready');
  insert('segment_picks', { ...script, segment_id: seg.segmentId, request_id: id });
}
for (const mark of plan.marks) {
  const row = {
    request_id: mark.requestId,
    line_id: mark.lineId,
    start_ms: mark.startMs,
    end_ms: mark.endMs,
    quality: mark.quality,
  };
  assert.throws(() => insert('marks', { ...row, end_ms: 99999 }), /时长/);
  insert('marks', row);
}
rejected('UPDATE marks SET end_ms=99999', /时长/);

function mix(p) {
  insert('mixes', {
    ...episode,
    rev: p.mixRev,
    script_rev: p.scriptRev,
    render_plan_json: JSON.stringify(p),
    render_hash: 'hash',
    master_asset_id: 'master',
    duration_ms: p.durationMs,
    renderer_version: p.rendererVersion,
    created_at: 5,
  });
  run("UPDATE episodes SET mix_rev=? WHERE id='ep1'", p.mixRev);
}
assert.throws(() => mix({ ...plan, speech: plan.speech.slice(0, 3) }), /完整覆盖/);
assert.throws(() => mix({ ...plan, cues: [] }), /素材/);
const broken = structuredClone(plan);
broken.speech[1].lineIds.reverse();
assert.throws(() => mix(broken), /句序/);
const premature = structuredClone(plan);
premature.cues[0].endMs = 19500;
assert.throws(() => mix(premature), /等音效/);
function isolated(check) {
  exec('SAVEPOINT candidate');
  try {
    check();
  } finally {
    exec('ROLLBACK TO candidate; RELEASE candidate');
  }
}
isolated(() => {
  assert.throws(() => publish(4, false, { earlyWait: true }), /后续段首/);
});
isolated(() => {
  publish(4, false, { extraMusic: true });
  const overlapping = structuredClone(plan);
  overlapping.scriptRev = 4;
  overlapping.cues.push({ ...plan.cues[1], cueId: 'bgm2', startMs: 15000 });
  assert.throws(() => mix(overlapping), /配乐时间重叠/);
});
isolated(() => {
  publish(4, false, { changeDirection: true });
  assert.throws(() => mix({ ...plan, scriptRev: 4 }), /句序/);
  assert.throws(
    () => insert('segment_picks', { ...episode, script_rev: 4, segment_id: 's2', request_id: 'r2' }),
    /本集/
  );
});
isolated(() => {
  const other = { work_id, episode_id: 'ep2' };
  insert('sources', { ...other, rev: 1, manuscript_id: 'm', start_offset: 8, end_offset: 10, created_at: 1 });
  insert('scripts', {
    ...other,
    rev: 1,
    mode: 'adapt',
    book_rev: 2,
    source_rev: 1,
    context_json: snapshot(),
    created_at: 3,
  });
  const s = { ...other, script_rev: 1 };
  insert('scenes', { ...s, id: 'hall', direction: '旧宅' });
  insert('lines', {
    ...s,
    id: 'L01',
    character_id: 'narrator',
    position: 1,
    scene_id: 'hall',
    body: '台词0',
    direction: '轻声',
  });
  insert('line_sources', { ...s, line_id: 'L01', ordinal: 1, relation: 'added' });
  insert('segments', { ...s, id: 's1', first_line: 'L01', last_line: 'L01', reason: '独白' });
  exec("UPDATE scripts SET published_at=5 WHERE episode_id='ep2'");
  assert.throws(() => insert('segment_picks', { ...s, segment_id: 's1', request_id: 'r1' }), /本集/);
});
mix(plan);
assert.equal(value('SELECT count(*) FROM mix_items'), 4);
rejected('UPDATE mix_items SET end_ms=1', /追加/);
rejected('UPDATE mixes SET duration_ms=1', /追加/);
const output = {
  ...episode,
  id: 'x',
  mix_rev: 2,
  audio_asset_id: 'master',
  format: 'stems',
  loudness_target: -16,
  with_lrc: 1,
  subtitle_path: 'clock.lrc',
  output_manifest_json: snapshot({
    files: ['speech', 'sfx', 'bgm', 'lrc'].map((type) => ({
      type,
      path: 'clock.' + type,
      bytes: 100,
      sha256: hashes.get('master'),
    })),
  }),
  created_at: 6,
};
assert.throws(() => insert('exports', { ...output, format: 'wav', audio_asset_id: 'cover' }), /类型/);
insert('exports', output);
publish(4);
assert.throws(() => insert('exports', { ...output, id: 'stale' }), /当前/);
const next = structuredClone(plan);
next.mixRev = 3;
next.scriptRev = 4;
next.cues[1].gainDb = -20;
mix(next);
assert.equal(value('SELECT count(DISTINCT request_id) FROM mix_items'), 4);
assert.equal(value('SELECT count(*) FROM mix_items'), 8);
request('revoked', 1, 4);
approve('revoked');
exec("UPDATE voice_refs SET revoked_at=8 WHERE id='lin'");
assert.throws(() => send('revoked'), /失效/);
exec("UPDATE voices SET archived_at=9 WHERE id='zhou'");
assert.equal(value("SELECT voice_id FROM characters WHERE id='zhou'"), null);
rejected("UPDATE characters SET voice_id='zhou' WHERE id='zhou'", /移除/);
assert.equal(value('SELECT count(*) FROM recordings'), 4);
assert.equal(value('SELECT count(*) FROM mix_items'), 8);
rejected("DELETE FROM quotes WHERE id='r1'", /确认/);
rejected("DELETE FROM requests WHERE id='r1'", /确认/);
rejected("DELETE FROM request_lines WHERE request_id='r1'", /确认/);
assert.deepEqual(db.prepare('PRAGMA foreign_key_check').all(), []);
exec("DELETE FROM works WHERE id='clock'");
for (const table of [
  'book_history',
  'operation_results',
  'character_aliases',
  'acting_memory',
  'manuscripts',
  'reading_plan',
  'sources',
  'episode_drafts',
  'scripts',
  'lines',
  'scenes',
  'line_sources',
  'line_listeners',
  'line_triggers',
  'segments',
  'sound_cues',
  'quotes',
  'requests',
  'request_lines',
  'request_refs',
  'recordings',
  'marks',
  'segment_picks',
  'mixes',
  'mix_items',
  'exports',
  'story_notes',
  'conversation',
  'ai_steps',
  'ai_runs',
  'activity',
]) {
  assert.equal(value('SELECT count(*) FROM ' + table), 0, table);
}
assert.equal(value('SELECT count(*) FROM works'), 1);
assert.equal(value('SELECT work_id FROM characters'), 'b');
assert.equal(value('SELECT count(*) FROM voices'), 3);
assert.equal(value('SELECT count(*) FROM generation_jobs'), 2);
assert.equal(value('SELECT count(*) FROM library_items'), 37);
assert.equal(value('SELECT count(*) FROM billing_records'), 6);
assert.equal(value('SELECT count(*) FROM assets'), hashes.size);
assert.deepEqual(db.prepare('PRAGMA foreign_key_check').all(), []);
assert.equal(value('PRAGMA integrity_check'), 'ok');
db.close();
process.stdout.write(
  '通过 · 新库、档案版本、分集、AI 断点与用量、角色与声音授权、千问素材、导演关系、连录、混音复用、导出、足迹、设置和整剧删除\n'
);
