import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';

// 每次从同一份设计稿建立全新内存库，避免碰到桌面工作区。
const db = new DatabaseSync(':memory:');
const exec = (sql) => db.exec(sql);
exec(readFileSync(new URL('../docs/schema.sql', import.meta.url), 'utf8'));
exec(`
  INSERT INTO works(id,origin,title,created_at,updated_at) VALUES ('w','imported','书',0,0),('b','original','另一部',0,0);
  INSERT INTO chat_models VALUES ('a','A','a','local','ref'),('b','B','b','local','ref');
  INSERT INTO manuscripts(work_id,id,kind,title,body,created_at) VALUES ('w','m','prose','书','甲乙丙',0);
  INSERT INTO episodes(work_id,id,number,title,updated_at) VALUES ('w','e',1,'第一集',0),('b','other',1,'另一集',0);
  INSERT INTO reading_plan(work_id,manuscript_id,start_offset,end_offset,title,episode_id) VALUES ('w','m',0,2,'前两章','e'),('w','m',2,3,'第三章',NULL);
  INSERT INTO sources VALUES ('w','e',1,'m',0,2,0);
  INSERT INTO scripts VALUES ('w','e',1,1,0);
  INSERT INTO scenes VALUES ('w','e',1,'s','一口气说完');
  INSERT INTO lines(work_id,episode_id,script_rev,id,position,character_id,body,scene_id)
    VALUES ('w','e',1,'l',1,'narrator','甲乙','s');
  UPDATE episodes SET script_rev=1,studio_opened_at=1 WHERE id='e';
  INSERT INTO assets VALUES('f','audio','a.wav',printf('%064d',0));
  INSERT INTO voices(id,kind,name,model,remote_id,version,sample_asset_id) VALUES('v','builtin','示例','q','x','1','f');
  UPDATE characters SET voice_id='v' WHERE work_id='w';
`);
assert.equal(db.prepare('SELECT default_chat FROM preferences').get().default_chat, 'a');
assert.equal(db.prepare("SELECT count(*) n FROM characters WHERE role_type='narrator'").get().n, 2);
assert.throws(() => exec("DELETE FROM characters WHERE work_id='b'"), /旁白/);
assert.throws(() => exec("UPDATE manuscripts SET body='改写'"), /原稿/);
assert.throws(
  () =>
    exec(
      "INSERT INTO reading_plan(work_id,manuscript_id,start_offset,end_offset,title,episode_id) VALUES ('w','m',1,3,'重叠',NULL)"
    ),
  /重叠/
);
assert.throws(() => exec("UPDATE reading_plan SET episode_id='other' WHERE start_offset=2"), /FOREIGN KEY/);
assert.throws(() => exec('UPDATE reading_plan SET episode_id=NULL WHERE start_offset=0'), /已使用/);
const send = (id) => db.prepare("UPDATE requests SET state='sending' WHERE id=?").run(id);
for (const id of ['a', 'b', 'c']) {
  exec(`
    INSERT INTO quotes VALUES ('${id}','w','e',1,'space','manifest','1',4102444800000,NULL,NULL);
    INSERT INTO requests(id,quote_id,ordinal,model,input_hash) VALUES ('${id}','${id}',1,'q','same');
    INSERT INTO request_lines VALUES ('${id}','l',1,'v','f');
  `);
}
assert.throws(() => send('a'), /授权/);
exec("UPDATE quotes SET approved_at=1 WHERE id='a'");
assert.throws(() => send('a'), /授权/);
exec("UPDATE quotes SET approved_at=1,reference_consent_at=1 WHERE id IN ('b','c')");
send('b');
exec("UPDATE requests SET state='unknown' WHERE id='b'");
assert.throws(() => send('b'), /状态|不可重发/);
assert.throws(() => send('c'), /UNIQUE/);
exec("UPDATE requests SET state='received' WHERE id='b'");
assert.throws(() => exec("UPDATE requests SET state='ready' WHERE id='b'"), /落盘/);
exec(`
  INSERT INTO recordings VALUES ('b','f',500);
  UPDATE requests SET state='ready' WHERE id='b';
  INSERT INTO mixes VALUES ('w','e',1,1,2);
  INSERT INTO mix_items VALUES ('w','e',1,1,'b');
  INSERT INTO scripts VALUES ('w','e',2,1,3);
  UPDATE episodes SET script_rev=2,mix_rev=1 WHERE id='e';
`);
assert.equal(db.prepare('SELECT request_id FROM mix_items WHERE mix_rev=1').get().request_id, 'b');
// 基础包只在初始化时登记。移除目录项不改历史文件，新导入在同类列表前面。
const countItems = db.prepare('SELECT COUNT(*) AS n FROM library_items WHERE kind=? AND removed_at IS NULL');
assert.equal(countItems.get('sfx').n, 23);
assert.equal(countItems.get('bgm').n, 12);
exec("UPDATE library_items SET removed_at=1 WHERE id='sfx-004-01'");
assert.equal(countItems.get('sfx').n, 22);
assert.equal(db.prepare("SELECT source FROM library_items WHERE id='sfx-004-01'").get().source, 'builtin');
exec(`
  INSERT INTO library_items(id,kind,source,name,group_name,keywords,loop,duration_ms,file_name,format,size_label,asset_id,added_at)
  VALUES ('local-1','sfx','local','脚步','脚步','[]',0,500,'a.wav','WAV','10 KB','f',10);
  INSERT INTO assets VALUES('cover','image','cover.png',printf('%064d',1));
`);
assert.throws(() => exec("UPDATE library_items SET asset_id='cover' WHERE id='local-1'"), /requires audio/);
assert.equal(
  db
    .prepare(
      "SELECT id FROM library_items WHERE kind='sfx' AND removed_at IS NULL ORDER BY added_at DESC,sort_order,id LIMIT 50"
    )
    .get().id,
  'local-1'
);
assert.equal(countItems.get('sfx').n, 23);
// 先验证正常制作时不可删，再从 works 删除含完整录音链和已确认区间的作品。
exec(`
  UPDATE manuscripts SET pending_review=1 WHERE id='m';
  UPDATE reading_plan SET excluded=1 WHERE start_offset=2;
  INSERT INTO characters(work_id,id,name,role_type,evidence) VALUES('w','c','林夏','unspecified','林夏说');
  INSERT INTO character_aliases VALUES('w','c','小夏');
  INSERT INTO acting_memory VALUES('w','c',1,'轻','片段',0);
  INSERT INTO episode_drafts VALUES('w','e',1,'稿',NULL,0);
  INSERT INTO sound_cues(work_id,episode_id,script_rev,id,kind,label,start_line)
    VALUES('w','e',1,'fx','sfx','脚步','l');
  INSERT INTO marks VALUES('b','l',0,500,'aligned');
  INSERT INTO exports VALUES('x','w','e',1,'f',NULL,0);
  INSERT INTO story_notes VALUES('w','n','fact','事实','e',NULL,0);
  INSERT INTO conversation VALUES('w','c','e','script','author','对话',0);
  INSERT INTO activity VALUES('w','2026-12-23');
  UPDATE works SET title='书' WHERE id='b';
`);
assert.throws(() => exec("DELETE FROM manuscripts WHERE work_id='w'"), /原稿/);
assert.throws(() => exec("DELETE FROM reading_plan WHERE episode_id='e'"), /已使用/);
assert.throws(() => exec("DELETE FROM quotes WHERE id='b'"), /确认/);
assert.throws(() => exec("DELETE FROM requests WHERE id='b'"), /确认/);
assert.throws(() => exec("DELETE FROM request_lines WHERE request_id='b'"), /确认/);
exec("DELETE FROM works WHERE id='w'");
for (const table of ['works', 'characters', 'episodes', 'voices', 'library_items', 'assets']) {
  const expected = { library_items: 36, assets: 2 }[table] ?? 1;
  assert.equal(db.prepare('SELECT COUNT(*) n FROM ' + table).get().n, expected, table);
}
assert.equal(db.prepare('SELECT work_id FROM characters').get().work_id, 'b');
for (const table of [
  'character_aliases',
  'acting_memory',
  'manuscripts',
  'reading_plan',
  'sources',
  'episode_drafts',
  'scripts',
  'lines',
  'scenes',
  'sound_cues',
  'quotes',
  'requests',
  'request_lines',
  'recordings',
  'marks',
  'mixes',
  'mix_items',
  'exports',
  'story_notes',
  'conversation',
  'activity',
]) {
  assert.equal(db.prepare('SELECT COUNT(*) n FROM ' + table).get().n, 0, table);
}
assert.deepEqual(db.prepare('PRAGMA foreign_key_check').all(), []);
process.stdout.write(
  '通过 · 原稿与分集、独立旁白、模型默认、作品隔离、上传授权、未决互斥、录音版本、素材目录、整剧删除\n'
);
db.close();
