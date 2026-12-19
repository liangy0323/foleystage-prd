import type { NovelProject, OpeningTryPack } from '@/types';

export type { OpeningTryChoice, OpeningTryPack } from '@/types';

const stripTailPunct = (raw: string): string => raw.trim().replace(/[。！？.!?，,、]+$/g, '');

/**
 * 基于当前小说的故事核、人物与独有素材，组装写作台第 1 章空态试写包
 */
export const buildOpeningTryPack = (novel: NovelProject): OpeningTryPack => {
  const combinedHint = `${novel.title} ${novel.premise ?? ''} ${novel.chapters[0]?.title ?? ''}`;
  const isFerry = combinedHint.includes('渡口') || combinedHint.includes('棺') || combinedHint.includes('两文');

  if (isFerry) {
    const openingScene =
      '渡口收钱，活人两文，死人免钱。\n我把两枚铜钱搁在桌上。老周一枚枚收进抽屉，照例问我往哪儿去。\n我刚松了口气，他又问了一句。\n“里头那个，多大了？”';
    const coldOpenExcerpt =
      '铁尺重重磕在薄棺木板上，里头忽然传来一声极轻的咽气。\n差役眯起眼逼近半步：“老周，你熟人这口棺材，怎么还会喘气？”';

    return {
      openingScene,
      coldOpenExcerpt,
      coldOpenCombinedScene: `${coldOpenExcerpt}\n\n——一炷香前——\n\n${openingScene}`,
      choicePrompt: '老周盯着薄棺发问，身后差役正竖着耳朵——姐姐怎么答？',
      choices: [
        {
          id: 'ferry-c1',
          line: '“您上个月来吃过他的丧席，还问我？”',
          reveals: '当众把老周拽进假丧事，反客为主',
          consequence: '差役立刻盯上老周，逼老周当场报出死者名姓串供',
          followUp:
            '江风卷着湿雾灌进棚子，身后排队的脚步声忽然停了。老周拉开抽屉，又把我那两文钱数了一遍。\n棚子外头，差役的铁尺轻轻磕在薄棺木板上：“老周，既是你熟人，报个名姓销册吧。”',
        },
        {
          id: 'ferry-c2',
          line: '“十一。”',
          reveals: '下意识说了实话，暴露能认出棺中人',
          consequence: '老周翻出官府失踪孩童名册，反逼姐姐当场指认顶替',
          followUp:
            '老周把抽屉推回一半，从桌底抽出一本卷边的失踪孩童名册，手指停在“十一岁”那一栏。\n“巧了，上头刚贴了赏钱。你指一个名姓出来，我就放船。”',
        },
        {
          id: 'ferry-c3',
          line: '“您问的是哪一个？”',
          reveals: '故意诱导老周怀疑棺中藏有第二个人',
          consequence: '老周叫船工抬棺上秤试重量，弟弟必须在颠簸中死死屏住呼吸',
          followUp:
            '老周眼神沉了一瞬，朝船头挥手：“来两个人，把这口棺抬上秤盘过一过。”\n麻绳勒紧棺底发出吱呀声，我攥紧袖口，听见木板底下呼吸猛地屏住。',
        },
      ],
    };
  }

  const names = novel.characters.map((item) => item.name.trim()).filter((name) => name && name !== '旁白');
  const hero = names[0] ?? '主角';
  const rival = names[1] ?? '对方';
  const uniqueDetail = stripTailPunct(novel.uniqueDetails?.[0] ?? '') || '桌上那张被水渍浸皱的旧纸条';
  const chapterGoal = stripTailPunct(novel.chapters[0]?.sceneCard?.goal ?? '') || '在对方起疑前拿回关键证据';
  const chapterTurn = stripTailPunct(novel.chapters[0]?.sceneCard?.turn ?? '') || '反手亮出对方最怕人提起的旧账';

  const openingScene = `夜色沉得发闷，${uniqueDetail}。\n${hero}没有急着解释，只把指节按在桌沿，盘算着怎么${chapterGoal}。\n“你明知道这东西不该今晚出现在这儿，”${rival}压低声音，眼风却一直没离开门缝，“真要当场拆开？”`;
  const coldOpenExcerpt = `雨点砸得窗框发颤，${rival}按住桌角慢半拍反问：“如果当年签字的人就是你，今晚这笔账，你打算算在谁头上？”`;

  return {
    openingScene,
    coldOpenExcerpt,
    coldOpenCombinedScene: `${coldOpenExcerpt}\n\n——半个时辰前——\n\n${openingScene}`,
    choicePrompt: `${rival}故意拖拍子等${hero}先露破绽——这一句怎么回击？`,
    choices: [
      {
        id: 'gen-c1',
        line: `“送东西来的人，鞋底沾着后巷才有的红泥。”`,
        reveals: '当场亮出物证细节，堵死推给陌生人的退路',
        consequence: `${rival}下意识收脚，被迫承认刚才去过后巷`,
        followUp: `${rival}脚尖微不可察地往椅底缩了半寸，桌上的茶杯碰出一声轻响。\n“眼力不错，”他终于收起笑意，“既然你去了后巷，应该也看见墙角那把空锁了。”`,
      },
      {
        id: 'gen-c2',
        line: `“不用拆，我只是来告诉你，备份已经寄走了。”`,
        reveals: '反客为主打乱节奏，用时间差逼对方先动',
        consequence: `${rival}当场变脸落栓拦门，冲突升级为正面封锁`,
        followUp: `椅脚在青砖上拖出刺耳一响，${rival}反手落了门闩，脸色彻底沉下来：“寄给谁了？今晚这扇门外头，可没人接得住这封信。”`,
      },
      {
        id: 'gen-c3',
        line: `把物件原样推回桌心，一言不发盯着${rival}发抖的指节。`,
        reveals: '以沉默施压，逼对方自己说出破绽',
        consequence: `${rival}按捺不住率先吐露第三位知情人，触发「${chapterTurn}」`,
        followUp: `屋里静了足足五息，只剩钟摆咔哒作响。${rival}喉结动了动，终究先开了口：“这件事，老陈已经全告诉我了。”`,
      },
    ],
  };
};
