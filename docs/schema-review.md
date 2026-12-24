# 幕声数据库偏差审查

对照 [PRD](./prd.md) 第 1–6 章、[AI 导演](./ai-director.md) 第 2–6 节、[当前建表稿](./schema.sql) 与 [接库说明](./database.md)。本次审查列出的 P0、P1 数据结构已落实到新库脚本。适用范围是正式桌面端的新库，网页原型不接库。具体数据流见 [技术设计](./technical-design.md)。

**修复结果**　新库已通过 [内存库回归](../tests/schema.mjs)。下文保留修复前的问题与提出依据。具体列名、外键、触发器以 [SQL](./schema.sql) 为准。桌面端读写、文件校验、费用核对、实际渲染和听感仍须单独验收。

| 审查项 | 新库处理 |
| --- | --- |
| 同一天多次创作 | 按剧、集、本地日期、活动类型去重 |
| 千问生成音效入库 | 限音效类型，绑定已完成任务及同一结果文件 |
| 缺指导或无参考也能转发送中 | 发送前校验整段覆盖、指导、连续参考槽、有效选声、空间及两项授权 |
| 授权后同版剧本可被修改 | 发布后不可追加或改写，修订走新版本 |
| 录音标记越界 | 插入和修改均核验录音时长 |
| 用图片冒充交付音频 | 限制资产种类，核对当前混音和交付清单 |

## 1. 修复前的验证记录

在 SQLite 3.50.4 的独立内存库开启外键，执行修复前的 `schema.sql`，复用当时的测试初值。原测试通过。以下是另做的边界实验，测试只改变内存数据，无云端调用。

| 操作 | 现有结果 | 产品要求与责任 |
| --- | --- | --- |
| 插入同一作品同一日的第二条 `activity` | 唯一键冲突 | PRD 第 1 章要求按集、按两种行为分别计次。表缺维度 |
| 按本地素材完整字段写入 `source='qwen'` 的音效 | 来源约束拒绝 | PRD 第 4 章需要可筛选的千问来源。表无法表示 |
| 给已选声的旁白保留空指导、请求参考为空，仅批准报价，将 Next 请求改为 `sending` | 状态更新成功 | PRD 第 3.7 节和第 6 章要求发前复检。当前触发器只对列出的参考检查授权，无法保证本产品的指定角色录制条件 |
| 同一报价批准后直接更新该版本的 `lines.body` | 更新成功 | 当前冻结了报价和请求明细，剧本内容仍可变。已批准的内容不应被同版替换 |
| 为 500 ms 的录音写入终点 800 ms 的 `verified` 标记 | 写入成功 | 时间轴不可采信。按实测时长校验 |
| 给 `exports.audio_asset_id` 指向封面图片 | 写入成功 | 外键只证明文件记录存在。还需验证资产类型和实际文件 |

后四项说明旧 SQL 单独能保证的边界，不能据此推断桌面端真的发出了请求或生成了错误文件。服务层仍须校验内容、权限与磁盘，SQL 负责能稳定表达的结构约束。

## 2. 已经合理，直接保留

- [作品与角色](./schema.sql#L241) 使用作品内身份，建剧触发器创建唯一旁白。沿用 `(work_id,'narrator')`，只共享头像。已有 `works.outline_md` 就是正式故事档案，`research_json` 只保存确认资料。
- [分集和原稿](./schema.sql#L386) 全文一次存储，目录区间互斥、已占用冻结，`pending_review`、`excluded`、`episode_id` 分别代表整份待确认、本次不选、已经建集。作品真删除、反向引用与级联继续保留。
- [请求保护](./schema.sql#L763) 已有报价、上传授权、状态迁移、未决互斥、一请求一录音。保留录音按整段保存、混音独立版本、跨版本复用同集干声、密钥只存引用。不要改回逐句 TTS 或整个工程一个大 JSON。
- 没有作品完成状态、没有单集 `is_generated` 是合理的。按有效剧本、录音覆盖、混音是否匹配推导。`episodes.archived_at` 不得拿来实现整剧归档。

## 3. 原审查清单与对应实现

下表用简写避免重复。`W` 为 `work_id`，`E` 为 `(work_id,episode_id)`，`S` 再加 `script_rev`，`M` 为 `E + mix_rev`。所有子记录按完整复合键关联，版本不跨作品。表中字段名为审查时建议，正式接入按 [数据库说明第六节](./database.md) 的写入顺序。有版本的 JSON 包含 `schemaVersion`、结构校验和大小限制，外键、筛选键、金额、状态、范围不只埋在 JSON 里。

### P0 · 先解决会丢依据、错录、重复收费或无法重建成片的部分

| 原有缺口与现实现位置 | 设计依据与约束 | 不变量与验收 |
| --- | --- | --- |
| [作品、笔记与会话](./schema.sql#L241) / [后半段](./schema.sql#L1124) 只有当前正文和聊天消息，缺预览基线与采纳版本 | `works.book_rev` 从 0 开始。`book_history(W,rev,body_md,evidence_json,created_at)` 归档被替换版本。`book_drafts(W,base_rev,preview_md,evidence_json,updated_at)` 每剧一个活动预览。`story_notes` 补版本、来源锚点及事实/改编要求分类 | 当前文本仍只读 `outline_md`。采纳按基线条件更新、旧版入历史、同步检索条目、清预览，同一事务。对话不能自动变事实。旧版本可追溯，晚到提案不覆盖新决定 |
| [原稿到台词](./schema.sql#L465) 只知道整集取自哪里，缺制作方式、逐句出处及上下文版本 | 作品存默认制作方式，单集在创建时继承，`scripts` 冻结 `mode,book_rev,context_json`。新增 `line_sources(S,line_id,ordinal,manuscript_id,start_offset,end_offset,relation)`，按句和序位唯一 | 一句可关联几个原文范围，一段可拆成多句。关联限制在本版 `sources` 内。作者新增、改编推导显式标明，无逐字出处不假造。刷新后能逐句对照 |
| [场景与台词](./schema.sql#L512) 只有演法文本，尚缺表演关系及可编辑的段 | `scenes` 补听众视角、前情、转折。`lines` 补意图、对象、待确认称呼与证据。`line_triggers(S,line_id,ordinal,kind,target_line_id,target_cue_id,context)` 互斥引用上句、声音或剧情事实。`segments(S,id,first_line,last_line,reason,carry_in,scene_sound,locked_before,estimated_ms)` | 段按句序无遗漏、不重复。拆段锁点、场景声、衔接条件在报价前就能保存。角色身份、对外称呼、临时槽号互不替代。一个场景可有多段。段头强制切点与物理请求分开 |
| [独立声音](./schema.sql#L552) 只有起止句与偏移，无法表示句中、等音效结束或明确略过 | `sound_cues` 补 `anchor_kind,anchor_ratio,wait_before_line,play_mode,trim_in_ms,trim_out_ms,decision,manual_fields`。沿用增益、淡入淡出。`decision` 取 pending / matched / skipped，等待目标为同版句外键 | 等待关系由素材实长落实，验证无环。随段声音在 `segments`，不重复入独立轨。缺素材与作者略过分开。禁止倒序和音乐重叠，插入与更新同校验 |
| [声音身份](./schema.sql#L176) `sample_asset_id` 混用试听和可提交样音。[请求明细](./schema.sql#L802) 仅允许等于试听文件或空 | 试听继续用原列。新增 `voice_refs(id,voice_id,asset_id,duration_ms,bytes,mime,source,rights_ref,revoked_at)`。`request_refs(request_id,slot,ref_id,asset_id,sha256,voice_id,voice_version)`，`request_lines` 关联本请求的槽、角色和段。重写 `check_request_line`、`guard_send` 中与试听文件相等的旧判断 | 只为指定声线的 Next 人声要求每句有有效槽，编号从 1 连续到 3 以内，同声可复用。试听授权、上传授权各自有效。独立音效不需要伪造角色 |
| [报价及请求](./schema.sql#L763) 只有摘要无法还原授权，且 `quote` 强制依赖已有剧本 | 增 `quotes.manifest_json`、`requests.segment_id,compiled_input_json,provider_request_id,usage_json`。主键关联内部请求，服务商 ID 单列。为建剧前音色设计、克隆和独立音效增全局 `generation_jobs(id,kind,input_hash,workspace_id,model,manifest_json,approved_at,consent_at,state,receipt_json,result_asset_id,remote_id,estimated_micros,actual_micros)`，复用同一授权状态机 | 清单含有序可重建输入和音频摘要，不含密钥、临时 URL、Base64。按子调用分辨复刻成功、试镜失败。断线未知拦重发。脱敏结算凭据与作品删除解耦，不能反推正文或恢复作品 |
| [录音与混音](./schema.sql#L917) 录音能留存，但无试制选用结果、最终时间轴、实际混音文件 | `segment_picks(S,segment_id,request_id)` 记录当前选用，允许同集旧版通过匹配检查后复用。`mixes` 增 `render_plan_json,render_hash,master_asset_id,duration_ms,renderer_version`。`mix_items` 增 `segment_id,start_ms,end_ms`，与计划同事务生成，禁止分别编辑 | 混音只在完整渲染后入正式版本。最终计划冻结资产、裁切、静音、淡变、段内标记、跳过项及绝对时间。换配乐不改人声。校验时长、整句覆盖和同集身份，恢复时不读当前角色反推旧声音 |
| [导出登记](./schema.sql#L1089) 只记一个音频和可选字幕路径，无法描述分轨包 | `exports` 增 `format,loudness_target,with_lrc,output_manifest_json`。分轨包关联混音母带并登记交付物清单。交付物记类型、相对目标、字节数和摘要 | 分清应用内母带与作者已交付文件。文件组成功后才能记成功，重导新名称，删剧不删外部交付物 |
| [原稿建集](./schema.sql#L408) 唯一集号防不了重复创建新 ID | `operation_results(operation_id,kind,input_hash,work_id,result_json)` 在确认事务中记录生成的作品、目录占用、剧集 ID。同键不同输入拒绝，删剧清除结果并使在途任务失效 | 提交成功但 UI 未收到回执，重试仍回到同一集。AI 任务跟随输入版本校验，迟到结果不得复活作品 |

### P1 · 相关页面接库前补齐

| 关联页面 | 具体差异与改法 | 验收重点 |
| --- | --- | --- |
| 工作台 第 1 章，[activity](./schema.sql#L1170) | 改为 `activity(W,episode_id,local_day,kind)` 四列主键，`kind IN ('script','production')`，按集级联，按日期索引 | 同日两集各两类为 4 次、1 天。重复保存去重，删其中一剧重算 |
| 素材 第 4 章，[library_items](./schema.sql#L95) | `source` 增 qwen 且仅限 sfx，补 `description,object_name,action_name,job_id`。已入库生成音效须关联真实音频。循环与目标时长随任务保留，实测时长进素材 | 取消候选不计数，同一结果重复保存不重复入库。基础包音频交付后验证文件，现有种子只是目录 |
| 音色 第 2 章，[voices](./schema.sql#L176) | 补头像、创建时间、`original_prompt,preview_text,job_id`、克隆源文件资料、归一化与授权证据。原始生成描述和可编辑 `style` 分开 | 名称变更仍复用试听。移除音色只解除当前绑定，旧录音可播；个人与内置分别统计 |
| 角色 第 3.4 节，[characters](./schema.sql#L310) | 禁止普通人物姓名及别名占用“旁白”。补证据原稿范围，长期演法加撤销记录与依据、适用关系。角色可同名，不建全局名称唯一索引 | 同名不串人，旁白改称呼后仍可识别。撤销只影响后续取用，单场哭腔不传到下一集 |
| 设置 第 5 章，[模型与偏好](./schema.sql#L1180) | 模型增加服务商、预设键、排序、代理策略与独立代理；偏好补全局代理、语音代理、工作根目录、导出默认值、清缓存时间。预设可由程序提供。`first_default` 仅处理初次新增，删除启用项前同事务切换外键 | 切聊天模型重启保留，移除时按第 5.2 节回退。语音服务显式保存，修改草稿不污染生效配置。密钥仅存安全引用 |
| 入口与筛选 第 3.2 节 | `works.origin='original'` 是旧范围，正式新写入仅 imported。`manuscripts.kind` 描述正文类型，不代替整本/单集或制作方式。补 `import_scope` 和原文件名（file_name） | 只有一个建剧流程。整本与单集可在同剧并存，不增加原创向导 |

## 4. 回归与后续接入

1. 运行 `node tests/schema.mjs`，使用空白内存库和 [MixPlan 样例](./examples/clock-mix.json)。核对本页六个差异及档案采纳、录制授权、跨集误选、时间线依赖、配乐重叠、旧录音复用、整剧删除和外键完整性。
2. 正式端按 [数据库说明](./database.md) 处理每连接的外键与触发器开关、原子提交、过期操作、摘要重算和物理文件。开发阶段仅初始化新库，不对现有用户目录执行清理或静默迁移。
3. 仍需在正式端验证 UTF-16 边界和原文覆盖、上传凭据、实际扣费与崩溃恢复、按真实媒体时长对齐和渲染。仅通过数据库回归不代表声音或导出文件已验收。
