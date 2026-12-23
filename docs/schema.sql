-- FoleyStage 作品空间建表草案。仅在空库执行一次。应用每次打开连接都要启用外键。
-- 密钥由桌面安全存储管理。金额用微元，音频位置用毫秒，时间用 Unix 毫秒。
PRAGMA foreign_keys = ON;
BEGIN;

-- 文件由主进程导入受管目录。替换内容产生新资产。引用路径永远相对该目录。
CREATE TABLE assets (
  id TEXT PRIMARY KEY,
  kind TEXT NOT NULL CHECK (kind IN ('image','audio')),
  relative_path TEXT NOT NULL UNIQUE CHECK (length(trim(relative_path)) > 0),
  sha256 TEXT NOT NULL UNIQUE CHECK (length(sha256) = 64)
) STRICT;

-- 素材目录与音频文件分开。首次初始化登记基础包原有文件，不伪造音频内容摘要。
CREATE TABLE library_items (
  id TEXT PRIMARY KEY,
  kind TEXT NOT NULL CHECK(kind IN ('sfx','bgm')),
  source TEXT NOT NULL CHECK(source IN ('builtin','local')),
  name TEXT NOT NULL CHECK(length(trim(name)) > 0),
  group_name TEXT NOT NULL,
  keywords TEXT NOT NULL CHECK(json_valid(keywords) AND json_type(keywords)='array'),
  scene_hint TEXT,
  loop INTEGER NOT NULL CHECK(loop IN (0,1)),
  duration_ms INTEGER NOT NULL CHECK(duration_ms > 0),
  file_name TEXT NOT NULL,
  format TEXT NOT NULL,
  size_label TEXT NOT NULL,
  sort_order INTEGER NOT NULL DEFAULT 0,
  asset_id TEXT REFERENCES assets(id),
  added_at INTEGER NOT NULL DEFAULT 0,
  removed_at INTEGER,
  CHECK(source='builtin' OR asset_id IS NOT NULL)
) STRICT;
CREATE INDEX library_page ON library_items(kind, added_at DESC, sort_order, id) WHERE removed_at IS NULL;
CREATE TRIGGER library_audio_insert BEFORE INSERT ON library_items
WHEN NEW.asset_id IS NOT NULL AND (SELECT kind FROM assets WHERE id=NEW.asset_id)<>'audio'
BEGIN SELECT RAISE(ABORT,'library item requires audio'); END;
CREATE TRIGGER library_audio_update BEFORE UPDATE OF asset_id ON library_items
WHEN NEW.asset_id IS NOT NULL AND (SELECT kind FROM assets WHERE id=NEW.asset_id)<>'audio'
BEGIN SELECT RAISE(ABORT,'library item requires audio'); END;

INSERT INTO library_items(id,kind,source,name,group_name,keywords,scene_hint,loop,duration_ms,file_name,format,size_label,sort_order) VALUES
  ('sfx-004-01','sfx','builtin','篝火 · 燃烧噼啪','环境','["火堆爆裂","柴火","火炉","火堆","燃烧"]',NULL,1,14000,'环境_篝火_燃烧噼啪_01.ogg','Ogg Opus 48k','168 KB',0),
  ('sfx-038-01','sfx','builtin','屋内 · 窗外密雨','环境','["雨声骤大","下雨","屋檐","大雨","室内雨声"]',NULL,1,12000,'环境_屋内_窗外密雨_01.ogg','Ogg Opus 48k','178 KB',1),
  ('sfx-065-01','sfx','builtin','街道 · 城市车流','环境','["马路","都市","车流","街道","户外"]',NULL,1,15000,'环境_街道_城市车流_01.ogg','Ogg Opus 48k','193 KB',2),
  ('sfx-027-01','sfx','builtin','市集 · 古街人声','环境','["古风","市井","集市","客栈","人群"]',NULL,1,15000,'环境_市集_古街人声_01.ogg','Ogg Opus 48k','164 KB',3),
  ('sfx-068-01','sfx','builtin','雷声 · 远处闷雷','天气','["雷声","闷雷","打雷","滚雷","阴雨"]',NULL,0,8000,'天气_雷声_远处闷雷_01.ogg','Ogg Opus 48k','64 KB',4),
  ('sfx-025-01','sfx','builtin','雷声 · 近处炸雷','天气','["霹雳","炸雷","雷鸣","电闪"]',NULL,0,6900,'天气_雷声_近处炸雷_01.ogg','Ogg Opus 48k','60 KB',5),
  ('sfx-069-01','sfx','builtin','雨声 · 小雨循环','天气','["细雨","小雨","绵绵","雨夜"]',NULL,1,15000,'天气_雨声_小雨循环_01.ogg','Ogg Opus 48k','225 KB',6),
  ('sfx-064-01','sfx','builtin','猫头鹰 · 深夜鸣叫','动物','["夜鸟","猫头鹰","树林","荒野"]',NULL,0,3000,'动物_猫头鹰_深夜鸣叫_01.ogg','Ogg Opus 48k','27 KB',7),
  ('sfx-059-01','sfx','builtin','马蹄 · 单骑疾驰','动物','["奔马","马匹","骑行","官道"]',NULL,0,10300,'动物_马蹄_单骑疾驰_01.ogg','Ogg Opus 48k','108 KB',8),
  ('sfx-066-01','sfx','builtin','石板路 · 布鞋行走','脚步','["脚步","走路","布鞋","青石板","石阶"]',NULL,0,5800,'脚步_石板路_布鞋行走_01.ogg','Ogg Opus 48k','49 KB',9),
  ('sfx-048-03','sfx','builtin','皮鞋 · 瓷砖快步','脚步','["走廊","皮鞋","急促","办公室脚步"]',NULL,0,3100,'脚步_皮鞋_瓷砖快步_01.ogg','Ogg Opus 48k','33 KB',10),
  ('sfx-067-01','sfx','builtin','木门 · 缓慢吱响','门窗','["推门","开门","木门","吱呀","老旧门"]',NULL,0,4800,'门窗_木门_缓慢吱响_01.ogg','Ogg Opus 48k','80 KB',11),
  ('sfx-016-01','sfx','builtin','木门 · 敲门三声','门窗','["敲门","咚咚","轻敲","来客"]',NULL,0,1200,'门窗_木门_敲门三声_01.ogg','Ogg Opus 48k','11 KB',12),
  ('sfx-026-01','sfx','builtin','房门 · 用力摔门','门窗','["摔门","关门","砰","猛关"]',NULL,0,1400,'门窗_房门_用力摔门_01.ogg','Ogg Opus 48k','11 KB',13),
  ('sfx-063-01','sfx','builtin','电灯 · 按下开关','日常','["开关","开灯","关灯","啪嗒"]',NULL,0,300,'日常_电灯_按下开关_01.ogg','Ogg Opus 48k','4 KB',14),
  ('sfx-007-01','sfx','builtin','茶水 · 倾倒入杯','日常','["倒茶","倒水","茶壶","斟酒"]',NULL,0,2100,'日常_茶水_倾倒入杯_01.ogg','Ogg Opus 48k','36 KB',15),
  ('sfx-009-01','sfx','builtin','书页 · 翻动纸张','日常','["翻书","翻页","卷宗","纸张","账簿"]',NULL,0,1200,'日常_书页_翻动纸张_01.ogg','Ogg Opus 48k','12 KB',16),
  ('sfx-005-01','sfx','builtin','刀刃 · 拔刀出鞘','打斗','["刀剑出鞘","拔刀","拔剑","抽刀","剑锋"]',NULL,0,800,'打斗_刀刃_拔刀出鞘_01.ogg','Ogg Opus 48k','8 KB',17),
  ('sfx-006-01','sfx','builtin','刀剑 · 交锋碰撞','打斗','["刀剑相击","兵器碰撞","格挡","刀光剑影"]',NULL,0,1700,'打斗_刀剑_交锋碰撞_01.ogg','Ogg Opus 48k','23 KB',18),
  ('sfx-062-01','sfx','builtin','心跳 · 低沉慢搏','人物','["心跳","心脏","紧张","压迫"]',NULL,1,6000,'人物_心跳_低沉慢搏_01.ogg','Ogg Opus 48k','69 KB',19),
  ('sfx-017-01','sfx','builtin','低音 · 上升骤停重击','转场','["转场","反转","悬疑重音","冲击"]',NULL,0,7600,'转场_低音_上升骤停重击_01.ogg','Ogg Opus 48k','81 KB',20),
  ('sfx-040-03','sfx','builtin','车门 · 关上','交通','["关车门","汽车","上车"]',NULL,0,800,'交通_车门_关上_01.ogg','Ogg Opus 48k','8 KB',21),
  ('sfx-050-01','sfx','builtin','衣物 · 近身摩擦','衣料','["衣料摩擦","衣服","布料","起身"]',NULL,0,1900,'衣料_衣物_近身摩擦_01.ogg','Ogg Opus 48k','17 KB',22),
  ('bgm-calm-01','bgm','builtin','晨雾微光（钢琴循环）','平静','["平静","日常","铺垫","钢琴","安静"]','日常开场、独白铺垫、安静书房或清晨过渡',1,84000,'bgm_平静_晨雾微光.ogg','Ogg Opus 96k','0.96 MB',23),
  ('bgm-happy-01','bgm','builtin','市集晴风（轻快木吉他）','欢快','["欢快","轻松","日常","明快"]','轻松对白、喜剧节奏、热闹街巷或日常插科打诨',1,76000,'bgm_欢快_市集晴风.ogg','Ogg Opus 96k','0.88 MB',24),
  ('bgm-lyric-01','bgm','builtin','长街寄信（大提琴抒情）','抒情','["抒情","回忆","温暖","情感"]','深情独白、重逢回忆、感情升温段落',1,92000,'bgm_抒情_长街寄信.ogg','Ogg Opus 96k','1.05 MB',25),
  ('bgm-heal-01','bgm','builtin','檐下暖茶（柔弦治愈）','治愈','["治愈","温柔","和解","暖心"]','和解收尾、深夜宽慰、温柔收束氛围',1,80000,'bgm_治愈_檐下暖茶.ogg','Ogg Opus 96k','0.92 MB',26),
  ('bgm-tense-01','bgm','builtin','箭在弦上（低鼓推进）','紧张','["紧张","鼓点","推进","对峙","压迫"]','对峙谈判、倒计时压迫、一触即发的冲突前奏',1,78000,'bgm_紧张_箭在弦上.ogg','Ogg Opus 96k','0.90 MB',27),
  ('bgm-suspense-01','bgm','builtin','雾巷残灯（低弦悬疑）','悬疑','["悬疑","低弦","铺底","推理","暗线"]','破案推理、夜探旧宅、暗线浮现与试探对话',1,88000,'bgm_悬疑_雾巷残灯.ogg','Ogg Opus 96k','1.01 MB',28),
  ('bgm-sad-01','bgm','builtin','旧雨未停（孤琴悲伤）','悲伤','["悲伤","离别","遗憾","低落"]','离别、遗憾、人物失落与内心崩塌',1,86000,'bgm_悲伤_旧雨未停.ogg','Ogg Opus 96k','0.98 MB',29),
  ('bgm-tragic-01','bgm','builtin','残旗孤影（弦乐悲壮）','悲壮','["悲壮","牺牲","古风","决绝"]','绝境死守、明知不可为而为之的牺牲时刻',1,90000,'bgm_悲壮_残旗孤影.ogg','Ogg Opus 96k','1.03 MB',30),
  ('bgm-epic-01','bgm','builtin','山河起势（管弦宏伟）','宏伟','["宏伟","史诗","高潮","管弦"]','大场面揭幕、终章高潮、世界观展开',1,82000,'bgm_宏伟_山河起势.ogg','Ogg Opus 96k','0.94 MB',31),
  ('bgm-inspire-01','bgm','builtin','破晓前路（明朗弦乐）','励志','["励志","逆转","希望","燃"]','逆风翻盘、决心再出发、希望重燃',1,79000,'bgm_励志_破晓前路.ogg','Ogg Opus 96k','0.91 MB',32),
  ('bgm-dynamic-01','bgm','builtin','霓虹疾行（节奏律动）','动感','["动感","追逐","都市","快节奏"]','追逐、现代都市快剪、高节奏动作戏',1,74000,'bgm_动感_霓虹疾行.ogg','Ogg Opus 96k','0.85 MB',33),
  ('bgm-humor-01','bgm','builtin','歪打正着（拨弦幽默）','幽默','["幽默","搞笑","反差","俏皮"]','反差搞笑、尴尬名场面、轻松吐槽',1,70000,'bgm_幽默_歪打正着.ogg','Ogg Opus 96k','0.81 MB',34);

-- 一条记录对应一个可辨识的声音版本。更换实际声音另建 ID，改展示名不换 ID。
CREATE TABLE voices (
  id TEXT PRIMARY KEY,
  kind TEXT NOT NULL CHECK (kind IN ('builtin','designed','cloned')),
  name TEXT NOT NULL CHECK (length(trim(name)) > 0),
  workspace_id TEXT,
  model TEXT NOT NULL,
  remote_id TEXT NOT NULL,
  version TEXT NOT NULL,
  gender TEXT,
  age_band TEXT,
  style TEXT,
  sample_asset_id TEXT REFERENCES assets(id),
  archived_at INTEGER,
  CHECK ((kind = 'builtin' AND workspace_id IS NULL) OR
         (kind <> 'builtin' AND workspace_id IS NOT NULL AND length(trim(workspace_id)) > 0))
) STRICT;
CREATE UNIQUE INDEX voices_identity ON voices(coalesce(workspace_id,''),model,remote_id,version);

CREATE TABLE works (
  id TEXT PRIMARY KEY,
  origin TEXT NOT NULL CHECK (origin IN ('original','imported')),
  title TEXT NOT NULL CHECK (length(trim(title)) > 0),
  author TEXT,
  cover_asset_id TEXT REFERENCES assets(id),
  synopsis TEXT,
  updated_at INTEGER NOT NULL,
  -- 已采用的查书摘要与来源只在确认后记录。outline_md 是当前 book.md。
  research_json TEXT CHECK(research_json IS NULL OR (json_valid(research_json) AND json_type(research_json)='object')),
  outline_md TEXT,
  created_at INTEGER NOT NULL
) STRICT;

-- 局部 ID 只在所属作品内有效。同名人物可共存，消歧按 ID。
CREATE TABLE characters (
  work_id TEXT NOT NULL REFERENCES works(id) ON DELETE CASCADE,
  id TEXT NOT NULL,
  name TEXT NOT NULL CHECK (length(trim(name)) > 0),
  role_type TEXT NOT NULL CHECK (role_type IN ('narrator','lead','supporting','unspecified')),
  story_profile TEXT, -- 人物性格或本剧旁白风格
  gender TEXT,
  age_band TEXT,
  evidence TEXT, -- 提取依据的短引文，可为空
  avatar_asset_id TEXT REFERENCES assets(id),
  voice_id TEXT REFERENCES voices(id) ON DELETE RESTRICT,
  PRIMARY KEY (work_id,id),
  CHECK ((id = 'narrator') = (role_type = 'narrator'))
) STRICT;
CREATE INDEX characters_voice ON characters(voice_id) WHERE voice_id IS NOT NULL;
CREATE TRIGGER works_add_narrator AFTER INSERT ON works BEGIN
  INSERT INTO characters(work_id,id,name,role_type) VALUES (NEW.id,'narrator','旁白','narrator');
END;
CREATE TRIGGER keep_narrator BEFORE DELETE ON characters
WHEN OLD.id = 'narrator' AND EXISTS (SELECT 1 FROM works WHERE id = OLD.work_id) BEGIN
  SELECT RAISE(ABORT,'请保留作品旁白');
END;
CREATE TRIGGER character_identity BEFORE UPDATE OF work_id,id ON characters
WHEN OLD.id <> NEW.id OR OLD.work_id <> NEW.work_id BEGIN
  SELECT RAISE(ABORT,'角色不可跨作品移动或更换身份');
END;

-- 同一个别名可能指向多人。查到多个候选时须由作者消歧。
CREATE TABLE character_aliases (
  work_id TEXT NOT NULL,
  character_id TEXT NOT NULL,
  alias TEXT NOT NULL CHECK(length(trim(alias))>0),
  PRIMARY KEY(work_id,character_id,alias),
  FOREIGN KEY(work_id,character_id) REFERENCES characters(work_id,id) ON DELETE CASCADE
) STRICT;
CREATE INDEX alias_lookup ON character_aliases(work_id,alias);
CREATE TABLE acting_memory (
  work_id TEXT NOT NULL,
  character_id TEXT NOT NULL,
  rev INTEGER NOT NULL CHECK(rev>0),
  guidance TEXT NOT NULL,
  evidence TEXT NOT NULL,
  approved_at INTEGER NOT NULL,
  PRIMARY KEY(work_id,character_id,rev),
  FOREIGN KEY(work_id,character_id) REFERENCES characters(work_id,id) ON DELETE CASCADE
) STRICT;

-- 一份原稿可以横跨多集。坐标为原字符串的 UTF-16 区间 [start,end)。
CREATE TABLE manuscripts (
  work_id TEXT NOT NULL REFERENCES works(id) ON DELETE CASCADE,
  id TEXT NOT NULL,
  kind TEXT NOT NULL CHECK(kind IN ('original','prose','script')),
  title TEXT NOT NULL,
  body TEXT NOT NULL CHECK(length(trim(body))>0),
  pending_review INTEGER NOT NULL DEFAULT 0 CHECK(pending_review IN (0,1)),
  created_at INTEGER NOT NULL,
  PRIMARY KEY(work_id,id)
) STRICT;
CREATE TRIGGER manuscript_fixed BEFORE UPDATE OF work_id,id,kind,title,body,created_at ON manuscripts BEGIN
  SELECT RAISE(ABORT,'校订请新建原稿版本');
END;
CREATE TRIGGER manuscript_kept BEFORE DELETE ON manuscripts
WHEN EXISTS (SELECT 1 FROM works WHERE id=OLD.work_id) BEGIN
  SELECT RAISE(ABORT,'作品内的原稿不可单独删除');
END;

-- 单集就是制作单元。两个可空指针分别指向生效剧本和最近选定的混音版本。
-- 新剧本可以先于新录音生效，旧混音保留供回听。导出需另行校验。
CREATE TABLE episodes (
  work_id TEXT NOT NULL REFERENCES works(id) ON DELETE CASCADE,
  id TEXT NOT NULL,
  number INTEGER NOT NULL CHECK (number > 0),
  title TEXT NOT NULL,
  script_rev INTEGER,
  updated_at INTEGER NOT NULL,
  archived_at INTEGER,
  last_edited_at INTEGER, -- 实际编辑单集时写入，批量预建集保持空值
  studio_opened_at INTEGER,
  mix_rev INTEGER,
  PRIMARY KEY (work_id,id),
  UNIQUE (work_id,number),
  CHECK (studio_opened_at IS NULL OR script_rev IS NOT NULL),
  CHECK (mix_rev IS NULL OR studio_opened_at IS NOT NULL),
  FOREIGN KEY (work_id,id,script_rev) REFERENCES scripts(work_id,episode_id,rev),
  FOREIGN KEY (work_id,id,mix_rev) REFERENCES mixes(work_id,episode_id,rev)
) STRICT;

CREATE TABLE reading_plan (
  work_id TEXT NOT NULL,
  manuscript_id TEXT NOT NULL,
  start_offset INTEGER NOT NULL CHECK(start_offset>=0),
  end_offset INTEGER NOT NULL CHECK(end_offset>start_offset),
  title TEXT NOT NULL,
  episode_id TEXT,
  excluded INTEGER NOT NULL DEFAULT 0 CHECK(excluded IN (0,1)),
  PRIMARY KEY(work_id,manuscript_id,start_offset),
  FOREIGN KEY(work_id,manuscript_id) REFERENCES manuscripts(work_id,id) ON DELETE CASCADE,
  FOREIGN KEY(work_id,episode_id) REFERENCES episodes(work_id,id)
) STRICT;
CREATE UNIQUE INDEX one_plan_per_episode ON reading_plan(work_id,episode_id) WHERE episode_id IS NOT NULL;
CREATE TRIGGER plan_disjoint BEFORE INSERT ON reading_plan WHEN EXISTS (
  SELECT 1 FROM reading_plan p WHERE p.work_id=NEW.work_id AND p.manuscript_id=NEW.manuscript_id
    AND NEW.start_offset<p.end_offset AND p.start_offset<NEW.end_offset
) BEGIN SELECT RAISE(ABORT,'原稿范围重叠'); END;
CREATE TRIGGER plan_fixed BEFORE UPDATE ON reading_plan
WHEN OLD.episode_id IS NOT NULL OR OLD.work_id<>NEW.work_id OR OLD.manuscript_id<>NEW.manuscript_id
  OR OLD.start_offset<>NEW.start_offset OR OLD.end_offset<>NEW.end_offset
BEGIN SELECT RAISE(ABORT,'已使用区间不可移动，调整未使用边界请在事务内重新插入'); END;
CREATE TRIGGER plan_used BEFORE DELETE ON reading_plan WHEN OLD.episode_id IS NOT NULL
  AND EXISTS (SELECT 1 FROM works WHERE id=OLD.work_id)
BEGIN SELECT RAISE(ABORT,'保留已使用的分集范围'); END;

-- 定稿所依据的原文与演播台词职责不同。草稿暂存不改变已发布的来源版本。
CREATE TABLE sources (
  work_id TEXT NOT NULL,
  episode_id TEXT NOT NULL,
  rev INTEGER NOT NULL CHECK (rev > 0),
  manuscript_id TEXT NOT NULL,
  start_offset INTEGER NOT NULL CHECK(start_offset>=0),
  end_offset INTEGER NOT NULL CHECK(end_offset>start_offset),
  created_at INTEGER NOT NULL,
  PRIMARY KEY (work_id,episode_id,rev),
  FOREIGN KEY(work_id,manuscript_id) REFERENCES manuscripts(work_id,id),
  FOREIGN KEY (work_id,episode_id) REFERENCES episodes(work_id,id) ON DELETE CASCADE
) STRICT;

CREATE TABLE episode_drafts (
  work_id TEXT NOT NULL,
  episode_id TEXT NOT NULL,
  base_rev INTEGER,
  body TEXT NOT NULL,
  pending_json TEXT CHECK(json_valid(pending_json)),
  updated_at INTEGER NOT NULL,
  PRIMARY KEY(work_id,episode_id),
  FOREIGN KEY(work_id,episode_id) REFERENCES episodes(work_id,id) ON DELETE CASCADE,
  FOREIGN KEY(work_id,episode_id,base_rev) REFERENCES scripts(work_id,episode_id,rev)
) STRICT;

-- 仅存已确认的版本。修订沿用原文引用，不复制上游角色或选声。
CREATE TABLE scripts (
  work_id TEXT NOT NULL,
  episode_id TEXT NOT NULL,
  rev INTEGER NOT NULL CHECK (rev > 0),
  source_rev INTEGER NOT NULL,
  created_at INTEGER NOT NULL,
  PRIMARY KEY (work_id,episode_id,rev),
  FOREIGN KEY (work_id,episode_id,source_rev) REFERENCES sources(work_id,episode_id,rev) ON DELETE CASCADE
) STRICT;

-- 行 ID 在同集重排、文字微调时稳定，序号只负责展示。未确认的说话人留空。
CREATE TABLE lines (
  work_id TEXT NOT NULL,
  episode_id TEXT NOT NULL,
  script_rev INTEGER NOT NULL,
  id TEXT NOT NULL,
  position INTEGER NOT NULL CHECK (position > 0),
  character_id TEXT,
  body TEXT NOT NULL CHECK (length(trim(body)) > 0),
  public_name TEXT,
  expression TEXT,
  scene_id TEXT NOT NULL,
  direction TEXT,
  gap_after_ms INTEGER CHECK (gap_after_ms >= 0),
  manual_fields TEXT NOT NULL DEFAULT '[]' CHECK (json_valid(manual_fields) AND json_type(manual_fields)='array'),
  PRIMARY KEY (work_id,episode_id,script_rev,id),
  UNIQUE (work_id,episode_id,script_rev,position),
  FOREIGN KEY (work_id,episode_id,script_rev) REFERENCES scripts(work_id,episode_id,rev) ON DELETE CASCADE,
  FOREIGN KEY (work_id,character_id) REFERENCES characters(work_id,id),
  FOREIGN KEY(work_id,episode_id,script_rev,scene_id) REFERENCES scenes(work_id,episode_id,script_rev,id)
) STRICT;
CREATE INDEX lines_character ON lines(work_id,character_id,episode_id);

-- 一个场景可对应多个录制请求。演法文本不受固定标签约束。
CREATE TABLE scenes (
  work_id TEXT NOT NULL,
  episode_id TEXT NOT NULL,
  script_rev INTEGER NOT NULL,
  id TEXT NOT NULL,
  direction TEXT NOT NULL,
  PRIMARY KEY(work_id,episode_id,script_rev,id),
  FOREIGN KEY(work_id,episode_id,script_rev) REFERENCES scripts(work_id,episode_id,rev) ON DELETE CASCADE
) STRICT;

-- 负偏移可用于提前入声。区间两端必须来自同一版。缺素材保留意图，不能凭空播放。
CREATE TABLE sound_cues (
  work_id TEXT NOT NULL,
  episode_id TEXT NOT NULL,
  script_rev INTEGER NOT NULL,
  id TEXT NOT NULL,
  kind TEXT NOT NULL CHECK (kind IN ('sfx','ambience','bgm')),
  label TEXT NOT NULL CHECK (length(trim(label)) > 0),
  asset_id TEXT REFERENCES assets(id),
  start_line TEXT NOT NULL,
  end_line TEXT,
  offset_ms INTEGER NOT NULL DEFAULT 0,
  gain_db REAL NOT NULL DEFAULT 0,
  fade_in_ms INTEGER NOT NULL DEFAULT 0 CHECK (fade_in_ms >= 0),
  fade_out_ms INTEGER NOT NULL DEFAULT 0 CHECK (fade_out_ms >= 0),
  PRIMARY KEY (work_id,episode_id,script_rev,id),
  CHECK (kind = 'sfx' OR end_line IS NOT NULL),
  FOREIGN KEY (work_id,episode_id,script_rev,start_line) REFERENCES lines(work_id,episode_id,script_rev,id) ON DELETE CASCADE,
  FOREIGN KEY (work_id,episode_id,script_rev,end_line) REFERENCES lines(work_id,episode_id,script_rev,id)
) STRICT;
CREATE TRIGGER ordered_cues BEFORE INSERT ON sound_cues
WHEN NEW.end_line IS NOT NULL AND EXISTS (
  SELECT 1 FROM lines a JOIN lines b USING(work_id,episode_id,script_rev)
  WHERE a.work_id=NEW.work_id AND a.episode_id=NEW.episode_id AND a.script_rev=NEW.script_rev
    AND a.id=NEW.start_line AND b.id=NEW.end_line AND a.position>b.position
) BEGIN
  SELECT RAISE(ABORT,'声音结束位置早于开始位置');
END;

-- 一份确认覆盖明确列出的新请求。复用录音不产生请求。报价签名覆盖有序清单和披露内容。
CREATE TABLE quotes (
  id TEXT PRIMARY KEY,
  work_id TEXT NOT NULL,
  episode_id TEXT NOT NULL,
  script_rev INTEGER NOT NULL,
  workspace_id TEXT NOT NULL CHECK (length(trim(workspace_id)) > 0),
  manifest_hash TEXT NOT NULL,
  price_version TEXT NOT NULL,
  expires_at INTEGER NOT NULL,
  approved_at INTEGER CHECK (approved_at < expires_at),
  reference_consent_at INTEGER,
  CHECK (reference_consent_at IS NULL OR (approved_at IS NOT NULL AND reference_consent_at <= approved_at)),
  FOREIGN KEY (work_id,episode_id,script_rev) REFERENCES scripts(work_id,episode_id,rev) ON DELETE CASCADE
) STRICT;
CREATE INDEX quotes_episode ON quotes(work_id,episode_id,script_rev);
CREATE TABLE requests (
  id TEXT PRIMARY KEY,
  quote_id TEXT NOT NULL REFERENCES quotes(id) ON DELETE CASCADE,
  ordinal INTEGER NOT NULL CHECK (ordinal > 0),
  model TEXT NOT NULL,
  input_hash TEXT NOT NULL,
  scene_direction TEXT,
  estimated_micros INTEGER CHECK (estimated_micros >= 0),
  state TEXT NOT NULL DEFAULT 'planned' CHECK (state IN ('planned','sending','received','ready','failed','unknown','cancelled')),
  remote_receipt TEXT,
  actual_micros INTEGER CHECK (actual_micros >= 0),
  UNIQUE (quote_id,ordinal)
) STRICT;
CREATE INDEX requests_reuse ON requests(input_hash,state);
CREATE UNIQUE INDEX requests_in_flight ON requests(input_hash) WHERE state IN ('sending','unknown','received');

-- 记录实际将用的声音及参考文件。与角色当前绑定独立，便于追溯付费结果。
CREATE TABLE request_lines (
  request_id TEXT NOT NULL REFERENCES requests(id) ON DELETE CASCADE,
  line_id TEXT NOT NULL,
  position INTEGER NOT NULL CHECK(position>0),
  voice_id TEXT NOT NULL REFERENCES voices(id),
  reference_asset_id TEXT REFERENCES assets(id),
  PRIMARY KEY (request_id,line_id),
  UNIQUE(request_id,position)
) STRICT;
CREATE TRIGGER check_request_line BEFORE INSERT ON request_lines WHEN NOT EXISTS (
  SELECT 1 FROM requests r JOIN quotes q ON q.id=r.quote_id
  JOIN lines l ON l.work_id=q.work_id AND l.episode_id=q.episode_id AND l.script_rev=q.script_rev
  JOIN characters c ON c.work_id=l.work_id AND c.id=l.character_id
  JOIN voices v ON v.id=c.voice_id
  WHERE r.id=NEW.request_id AND r.state='planned' AND q.approved_at IS NULL
    AND l.id=NEW.line_id AND v.id=NEW.voice_id AND v.archived_at IS NULL
    AND (v.workspace_id IS NULL OR v.workspace_id=q.workspace_id)
    AND (NEW.reference_asset_id IS NULL OR NEW.reference_asset_id=v.sample_asset_id)
) BEGIN
  SELECT RAISE(ABORT,'请核对剧本、角色选声、样音和业务空间');
END;
CREATE TRIGGER request_starts_planned BEFORE INSERT ON requests
WHEN NEW.state <> 'planned' OR NOT EXISTS (SELECT 1 FROM quotes WHERE id=NEW.quote_id AND approved_at IS NULL) BEGIN
  SELECT RAISE(ABORT,'请求须在授权前列入报价');
END;
CREATE TRIGGER freeze_approval BEFORE UPDATE ON quotes WHEN OLD.approved_at IS NOT NULL BEGIN
  SELECT RAISE(ABORT,'确认后不可变更报价');
END;
CREATE TRIGGER freeze_request BEFORE UPDATE OF id,quote_id,ordinal,model,input_hash,scene_direction,estimated_micros ON requests BEGIN
  SELECT RAISE(ABORT,'请求变动须重新报价');
END;
CREATE TRIGGER freeze_request_line BEFORE UPDATE ON request_lines BEGIN
  SELECT RAISE(ABORT,'请求明细不可替换');
END;
-- 单独删除不能绕过已授权清单保护。整剧删除时 works 父记录已不存在。
CREATE TRIGGER keep_approved_quote BEFORE DELETE ON quotes
WHEN OLD.approved_at IS NOT NULL AND EXISTS(SELECT 1 FROM works WHERE id=OLD.work_id)
BEGIN SELECT RAISE(ABORT,'确认后不可单独删除报价'); END;
CREATE TRIGGER keep_approved_request BEFORE DELETE ON requests
WHEN EXISTS(SELECT 1 FROM quotes WHERE id=OLD.quote_id AND approved_at IS NOT NULL)
BEGIN SELECT RAISE(ABORT,'确认后不可单独删除请求'); END;
CREATE TRIGGER keep_request_line BEFORE DELETE ON request_lines WHEN EXISTS (
  SELECT 1 FROM requests r JOIN quotes q ON q.id=r.quote_id WHERE r.id=OLD.request_id AND q.approved_at IS NOT NULL
) BEGIN
  SELECT RAISE(ABORT,'确认后不可删除请求明细');
END;
CREATE TRIGGER request_transitions BEFORE UPDATE OF state ON requests WHEN NOT (
  (OLD.state='planned' AND NEW.state IN ('sending','cancelled')) OR
  (OLD.state='sending' AND NEW.state IN ('received','failed','unknown')) OR
  (OLD.state='unknown' AND NEW.state IN ('received','failed')) OR
  (OLD.state='received' AND NEW.state IN ('ready','failed'))
) BEGIN
  SELECT RAISE(ABORT,'无效的录制状态变更');
END;
CREATE TRIGGER guard_send BEFORE UPDATE OF state ON requests WHEN NEW.state='sending' AND (
  OLD.state <> 'planned' OR NOT EXISTS (
    SELECT 1 FROM quotes q JOIN episodes e ON e.work_id=q.work_id AND e.id=q.episode_id
    WHERE q.id=NEW.quote_id AND q.approved_at IS NOT NULL AND q.script_rev=e.script_rev
      AND e.studio_opened_at IS NOT NULL AND e.archived_at IS NULL
      AND q.expires_at > unixepoch('subsec')*1000
      AND (q.reference_consent_at IS NOT NULL OR NOT EXISTS (
        SELECT 1 FROM request_lines WHERE request_id=NEW.id AND reference_asset_id IS NOT NULL
      ))
  ) OR NOT EXISTS (SELECT 1 FROM request_lines WHERE request_id=NEW.id)
  OR EXISTS (
    SELECT 1 FROM request_lines rl JOIN quotes q ON q.id=NEW.quote_id
    JOIN lines l ON l.work_id=q.work_id AND l.episode_id=q.episode_id AND l.script_rev=q.script_rev AND l.id=rl.line_id
    JOIN characters c ON c.work_id=l.work_id AND c.id=l.character_id
    JOIN voices v ON v.id=rl.voice_id
    WHERE rl.request_id=NEW.id AND (c.voice_id IS NOT rl.voice_id OR v.archived_at IS NOT NULL OR
      (rl.reference_asset_id IS NOT NULL AND rl.reference_asset_id IS NOT v.sample_asset_id))
  )
) BEGIN
  SELECT RAISE(ABORT,'录制未授权、已失效或请求不可重发');
END;

-- 资源先原子落盘。整段是一条录音，每句位置只用于定位，不能据此切掉呼吸。
CREATE TABLE recordings (
  request_id TEXT PRIMARY KEY REFERENCES requests(id) ON DELETE CASCADE,
  asset_id TEXT NOT NULL REFERENCES assets(id),
  duration_ms INTEGER NOT NULL CHECK (duration_ms > 0)
) STRICT;
CREATE TRIGGER ready_requires_audio BEFORE UPDATE OF state ON requests
WHEN NEW.state='ready' AND NOT EXISTS (SELECT 1 FROM recordings WHERE request_id=NEW.id) BEGIN
  SELECT RAISE(ABORT,'录音尚未落盘');
END;
CREATE TABLE marks (
  request_id TEXT NOT NULL REFERENCES recordings(request_id) ON DELETE CASCADE,
  line_id TEXT NOT NULL,
  start_ms INTEGER NOT NULL CHECK (start_ms >= 0),
  end_ms INTEGER NOT NULL CHECK (end_ms > start_ms),
  quality TEXT NOT NULL CHECK (quality IN ('estimated','aligned','verified')),
  PRIMARY KEY (request_id,line_id),
  FOREIGN KEY (request_id,line_id) REFERENCES request_lines(request_id,line_id)
) STRICT;

-- 混音版本按顺序引用整份已选录音。单改音效、配乐可新建混音并复用所有干声。
CREATE TABLE mixes (
  work_id TEXT NOT NULL,
  episode_id TEXT NOT NULL,
  rev INTEGER NOT NULL CHECK (rev > 0),
  script_rev INTEGER NOT NULL,
  created_at INTEGER NOT NULL,
  PRIMARY KEY (work_id,episode_id,rev),
  FOREIGN KEY (work_id,episode_id,script_rev) REFERENCES scripts(work_id,episode_id,rev) ON DELETE CASCADE
) STRICT;
CREATE TABLE mix_items (
  work_id TEXT NOT NULL,
  episode_id TEXT NOT NULL,
  mix_rev INTEGER NOT NULL,
  slot INTEGER NOT NULL CHECK (slot > 0),
  request_id TEXT NOT NULL REFERENCES recordings(request_id),
  PRIMARY KEY (work_id,episode_id,mix_rev,slot),
  UNIQUE (work_id,episode_id,mix_rev,request_id),
  FOREIGN KEY (work_id,episode_id,mix_rev) REFERENCES mixes(work_id,episode_id,rev) ON DELETE CASCADE
) STRICT;
CREATE TRIGGER mix_same_episode BEFORE INSERT ON mix_items WHEN NOT EXISTS (
  SELECT 1 FROM requests r JOIN quotes q ON q.id=r.quote_id WHERE r.id=NEW.request_id
    AND q.work_id=NEW.work_id AND q.episode_id=NEW.episode_id AND r.state='ready'
) BEGIN
  SELECT RAISE(ABORT,'只能采用本集可用的录音');
END;

CREATE TABLE exports (
  id TEXT PRIMARY KEY,
  work_id TEXT NOT NULL REFERENCES works(id) ON DELETE CASCADE,
  episode_id TEXT NOT NULL,
  mix_rev INTEGER NOT NULL,
  audio_asset_id TEXT NOT NULL REFERENCES assets(id),
  subtitle_path TEXT,
  created_at INTEGER NOT NULL,
  FOREIGN KEY(work_id,episode_id,mix_rev) REFERENCES mixes(work_id,episode_id,rev)
) STRICT;
CREATE TABLE story_notes (
  work_id TEXT NOT NULL REFERENCES works(id) ON DELETE CASCADE,
  id TEXT NOT NULL,
  kind TEXT NOT NULL CHECK(kind IN ('fact','thread','outline')),
  body TEXT NOT NULL,
  evidence_episode TEXT,
  resolved_episode TEXT,
  updated_at INTEGER NOT NULL,
  PRIMARY KEY(work_id,id),
  FOREIGN KEY(work_id,evidence_episode) REFERENCES episodes(work_id,id),
  FOREIGN KEY(work_id,resolved_episode) REFERENCES episodes(work_id,id)
) STRICT;
CREATE TABLE conversation (
  work_id TEXT NOT NULL REFERENCES works(id) ON DELETE CASCADE,
  id TEXT NOT NULL,
  episode_id TEXT,
  scope TEXT NOT NULL CHECK(scope IN ('story','script','director')),
  speaker TEXT NOT NULL CHECK(speaker IN ('author','assistant')),
  body TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  PRIMARY KEY(work_id,id),
  FOREIGN KEY(work_id,episode_id) REFERENCES episodes(work_id,id)
) STRICT;
CREATE INDEX conversation_lookup ON conversation(work_id,episode_id,scope,created_at);
CREATE INDEX recent_works ON works(updated_at DESC,id);
CREATE INDEX works_by_origin ON works(origin,updated_at DESC,id);
CREATE INDEX recent_episodes ON episodes(work_id,last_edited_at DESC,number DESC)
  WHERE archived_at IS NULL AND last_edited_at IS NOT NULL;
CREATE TABLE activity (
  work_id TEXT NOT NULL REFERENCES works(id) ON DELETE CASCADE,
  local_day TEXT NOT NULL,
  PRIMARY KEY(work_id,local_day)
) STRICT;

-- 库中只保存指向安全存储的标识。模型选择是全局偏好。
CREATE TABLE chat_models (
  id TEXT PRIMARY KEY,
  label TEXT NOT NULL,
  model TEXT NOT NULL,
  endpoint TEXT NOT NULL,
  secret_ref TEXT NOT NULL
) STRICT;
CREATE TABLE preferences (
  id INTEGER PRIMARY KEY CHECK(id=1),
  default_chat TEXT REFERENCES chat_models(id),
  workspace_id TEXT,
  speech_secret_ref TEXT
) STRICT;
INSERT INTO preferences(id) VALUES(1);
CREATE TRIGGER first_default AFTER INSERT ON chat_models BEGIN
  UPDATE preferences SET default_chat=NEW.id WHERE default_chat IS NULL;
END;
COMMIT;
