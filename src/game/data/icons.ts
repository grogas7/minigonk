/** The colors of the drawings below, by the characters that stand for them. */
export const ICON_COLORS: Readonly<Record<string, number>> = {
  k: 0x1b1722, // Ink.
  w: 0xffffff,
  s: 0xd3dbe3, // Steel.
  S: 0x93a1b1,
  d: 0x566172,
  e: 0xf1e8d2, // Bone.
  E: 0xbdae8b,
  t: 0xf4cfa2, // Skin.
  T: 0xcd9768,
  n: 0xb97f45, // Wood.
  N: 0x74472a,
  r: 0xf0503f,
  R: 0xa62636,
  o: 0xff9d3b,
  O: 0xc8601f,
  y: 0xffe45c,
  Y: 0xdca02a,
  g: 0x6fdc62,
  G: 0x2f8f48,
  b: 0x5caaff,
  B: 0x2d63c8,
  c: 0xa9f3ff,
  C: 0x41b9dc,
  p: 0xc894ff,
  P: 0x7c48cb,
  m: 0xffa3d3,
  M: 0xd3589f,
};

export type IconDefinition = {
  /** From top to bottom, with one character of `ICON_COLORS` per pixel; "." is transparent. */
  readonly rows: readonly string[];
  /** On top of the rows, at `EMBLEM_OFFSET`. */
  readonly emblem?: readonly string[];
  /** Instead of those of `ICON_COLORS`, to have the same shape in other colors. */
  readonly colors?: Readonly<Record<string, number>>;
};

/** Where the cover of a book has its emblem. */
export const EMBLEM_OFFSET = { x: 5, y: 3 }; // Pixels.

/** Around everything that is not transparent. */
export const ICON_OUTLINE_COLOR = 0x0b0d0c;

/** `a` is the color of the cover, and `A` its shade. */
const BOOK: readonly string[] = [
  '................',
  '...aaaaaaaaaaa..',
  '..Ayaaaaaaaaay..',
  '..Aaaaaaaaaaaa..',
  '..Aaaaaaaaaaaa..',
  '..Aaaaaaaaaaaa..',
  '..Aaaaaaaaaaaa..',
  '..Aaaaaaaaaaaa..',
  '..Aaaaaaaaaaaa..',
  '..Aaaaaaaaaaaa..',
  '..Aaaaaaaaaaaa..',
  '..Ayaaaaaaaaay..',
  '..AAAAAAAAAAAA..',
  '..Aeeeeeeeeeee..',
  '..AEEEEEEEEEEE..',
  '...AAAAAAAAAAA..',
];

const HEART: readonly string[] = [
  '................',
  '..rrrr....rrrr..',
  '.rrmmrr..rrrrRR.',
  '.rmwmrrrrrrrrRR.',
  '.rmmrrrrrrrrrRR.',
  '.rrrrrrrrrrrrRR.',
  '.rrrrrrrrrrrrRR.',
  '..rrrrrrrrrrRR..',
  '...rrrrrrrrRR...',
  '....rrrrrrRR....',
  '.....rrrrRR.....',
  '......rrRR......',
  '.......rR.......',
  '................',
];

const CROSSBOW: readonly string[] = [
  '.......ww.......',
  '......wwSS......',
  '..sss..nN..SSS..',
  '.sssSSSnNSSSSSd.',
  'sssS...nN...SSdd',
  'sS.....nN.....dd',
  's.e....nN....e.d',
  '...ee..nN..ee...',
  '.....eennee.....',
  '.....NnnnNN.....',
  '......nnNN......',
  '......nnNN......',
  '......nnNNyy....',
  '......nnNN.y....',
  '.....nnnNNNy....',
  '.....NNNNNN.....',
];

const BLASTER: readonly string[] = [
  '................',
  '................',
  '....SSSSSS......',
  '..SSssssssSSS.c.',
  '.SsswwssssssSScc',
  '.SsCcCcCcsssSSwc',
  '.SsCcCcCcsssSSwc',
  '.SssssssssssSScc',
  '..SSSSSSSSSSd.c.',
  '..dSSSd..Sd.....',
  '..dSSd.d.dd.....',
  '..dSSd.ddd......',
  '..dSSdd.........',
  '..dSSd..........',
  '..dddd..........',
  '................',
];

function book(
  cover: number,
  shade: number,
  emblem: readonly string[],
): IconDefinition {
  return { rows: BOOK, emblem, colors: { a: cover, A: shade } };
}

export type IconId =
  | 'tome-damage'
  | 'tome-fire-rate'
  | 'tome-crit'
  | 'tome-area'
  | 'tome-quantity'
  | 'tome-health'
  | 'tome-armor'
  | 'tome-range'
  | 'tome-luck'
  | 'tome-vampire'
  | 'aura'
  | 'firestaff'
  | 'shuriken'
  | 'crossbow'
  | 'blaster'
  | 'plasma-blaster'
  | 'dragon-crossbow'
  | 'banana'
  | 'drumstick'
  | 'boots'
  | 'ruby'
  | 'magnet'
  | 'target'
  | 'compass'
  | 'eye'
  | 'helmet'
  | 'amulet'
  | 'ice-heart'
  | 'flame'
  | 'bomb'
  | 'potion'
  | 'hourglass'
  | 'shield'
  | 'knight'
  | 'wizard'
  | 'rogue'
  | 'sword'
  | 'heart'
  | 'coins'
  | 'coin'
  | 'skull'
  | 'clock'
  | 'star';

export const ICONS: Readonly<Record<IconId, IconDefinition>> = {
  'tome-damage': book(0xc9382f, 0x7d1f2b, [
    'w.....w',
    'sw...ws',
    '.sw.ws.',
    '..sws..',
    'y.wsw.y',
    '.yw.wy.',
    'n.y.y.n',
  ]),
  'tome-fire-rate': book(0x2f6fd6, 0x1c3f86, [
    '...yyy.',
    '..yyy..',
    '.yyy...',
    '.yyyyy.',
    '...yy..',
    '..yy...',
    '.yy....',
  ]),
  'tome-crit': book(0x7a3fc0, 0x46227a, [
    '...w...',
    '..wws..',
    '..wws..',
    '..wws..',
    '.yyyyy.',
    '...n...',
    '...y...',
  ]),
  'tome-area': book(0xd9742a, 0x8a3f1b, [
    'www.www',
    'w..y..w',
    '..yyy..',
    '.yywyy.',
    '..yyy..',
    'w..y..w',
    'www.www',
  ]),
  'tome-quantity': book(0x1f8c96, 0x125059, [
    '...y...',
    '..ywy..',
    '...y...',
    '.y...y.',
    'ywy.ywy',
    '.y...y.',
    '.......',
  ]),
  'tome-health': book(0xe07aa6, 0x99406b, [
    '.ww.ww.',
    'wwwwwww',
    'wwwwwww',
    'wwwwwww',
    '.wwwww.',
    '..www..',
    '...w...',
  ]),
  'tome-armor': book(0x6d7787, 0x3f4754, [
    'yyyyyyy',
    'ybbbBBy',
    'ybbbBBy',
    'ybbbBBy',
    '.ybbBy.',
    '..ybY..',
    '...y...',
  ]),
  'tome-range': book(0x96683a, 0x573920, [
    '..wwwww',
    '....www',
    '...w.ww',
    '..w...w',
    '.w.....',
    'yw.....',
    'yy.....',
  ]),
  'tome-luck': book(0x2f9a4d, 0x1b5c30, [
    '.yy.yy.',
    'yyyyyyy',
    '.yyyyy.',
    'yyyyyyy',
    '.yy.yy.',
    '...y...',
    '....y..',
  ]),
  'tome-vampire': book(0x54294d, 0x2f152c, [
    'r.....r',
    'rr.r.rr',
    'rrrrrrr',
    'rryryrr',
    '.rrrrr.',
    '..r.r..',
    '.......',
  ]),

  aura: {
    rows: [
      '.......yy.......',
      '.......yy.......',
      '..yy........yy..',
      '..yy.oooooo.yy..',
      '....ooyyyyoo....',
      '...ooywwwwyoo...',
      '...oyww..wwyo...',
      'yy.oyw....wyo.yy',
      'yy.oyw....wyo.yy',
      '...oyww..wwyo...',
      '...ooywwwwyoo...',
      '....ooyyyyoo....',
      '..yy.oooooo.yy..',
      '..yy........yy..',
      '.......yy.......',
      '.......yy.......',
    ],
  },
  firestaff: {
    rows: [
      '...........r....',
      '..........rr....',
      '.........rro..r.',
      '........rroorrr.',
      '........rooyorr.',
      '........royyyor.',
      '........roywyor.',
      '........Yroyor..',
      '.......YnYrrr...',
      '......nN.Y......',
      '.....nN.........',
      '....nN..........',
      '...nN...........',
      '..nN............',
      '.YN.............',
      '.YY.............',
    ],
  },
  shuriken: {
    rows: [
      '.......s........',
      '.......ss.......',
      '.......sS.......',
      '......ssSS......',
      '......ssSS......',
      '.....sssSSS..ss.',
      '..sssssssSSSSSss',
      '.ssssssk.dSSSSd.',
      '.sSSSSd.kssssss.',
      'ssSSSSSssssssd..',
      '.SS..SSSssd.....',
      '......SSss......',
      '......SSss......',
      '.......Ss.......',
      '.......SS.......',
      '........S.......',
    ],
  },
  crossbow: { rows: CROSSBOW },
  blaster: { rows: BLASTER },
  'plasma-blaster': {
    rows: BLASTER,
    colors: {
      S: 0x7a4bb5,
      s: 0xb98bee,
      d: 0x46296f,
      C: 0xd3269c,
      c: 0xff7be0,
    },
  },
  'dragon-crossbow': {
    rows: CROSSBOW,
    colors: {
      S: 0xb02a24,
      s: 0xf0644a,
      d: 0x6e1a20,
      n: 0xdca02a,
      N: 0x8e5a18,
      e: 0xffd27a,
    },
  },
  banana: {
    rows: [
      '................',
      '............NN..',
      '............yN..',
      '...........yyY..',
      '...........yyY..',
      '..........ywyY..',
      '..........ywyY..',
      'N........ywyyY..',
      'NY......ywyyYY..',
      '.yy....ywyyyY...',
      '.yyyyyywyyyYY...',
      '..yywwwyyyYY....',
      '...yyyyyyYY.....',
      '.....YYYY.......',
      '................',
    ],
  },
  drumstick: {
    rows: [
      '................',
      '........ooooo...',
      '......oooooooO..',
      '.....oowwoooooO.',
      '....ooowooooooO.',
      '....oooooooooOO.',
      '....ooooooooOOO.',
      '....oooooooOOO..',
      '.....OooooOOO...',
      '....eeOOOOO.....',
      '...eeE..........',
      '.eeeE...........',
      '.eeeE...........',
      '..eE............',
      '................',
    ],
  },
  boots: {
    rows: [
      '................',
      '.....eeeeee.....',
      '.....eeeeEE.....',
      '.....nnnnNN.....',
      '.ww..nnnnNN.....',
      'wwww.nnnnNN.....',
      '.wwwwnnnnNN.....',
      '.swwwwnnnNN.....',
      '..swwwwnnnNN....',
      '...sswwnnnnnNN..',
      '.....ssnnnnnnnN.',
      '.....nnnnnnnnnNN',
      '.....NNNNNNNNNNN',
      '.....kkkk..kkkkk',
      '................',
    ],
  },
  ruby: {
    rows: [
      '................',
      '................',
      '...mmmmmrrrr....',
      '..mwwmmrrrrrR...',
      '.mwwmmrrrrrrRR..',
      'mmmmmmrrrrRRRRR.',
      '.rrrrmrrrrRRRR..',
      '..rrrrmrrRRRR...',
      '...rrrmrrRRR....',
      '....rrrrRRR.....',
      '.....rrrRR......',
      '......rRR.......',
      '.......R........',
      '................',
    ],
  },
  magnet: {
    rows: [
      '................',
      '.sss........sss.',
      '.wss........ssS.',
      '.rrr........rrR.',
      '.mrr........rrR.',
      '.mrr........rrR.',
      '.mrr........rrR.',
      '.mrrr......rrRR.',
      '.rmrrr....rrrRR.',
      '..rmrrrrrrrrRR..',
      '..rrmmrrrrrRRR..',
      '...rrrrrrrRRR...',
      '.....RRRRRR.....',
      '................',
    ],
  },
  target: {
    rows: [
      '.....rrrrrr.....',
      '...rrrrrrrrrr...',
      '..rrwwwwwwwwrr..',
      '.rrwwwwwwwwwwrr.',
      '.rwwwrrrrrrwwwr.',
      'rrwwrrrrrrrrwwrr',
      'rwwrrrwwwwrrrwwr',
      'rwwrrwwyywwrrwwr',
      'rwwrrwwyywwrrwwR',
      'rwwrrrwwwwrrrwwR',
      'rrwwrrrrrrrrwwRR',
      '.rwwwrrrrrrwwwR.',
      '.rrwwwwwwwwwwRR.',
      '..rrwwwwwwwwRR..',
      '...rrrrRRRRRR...',
      '.....RRRRRR.....',
    ],
  },
  compass: {
    rows: [
      '.......YY.......',
      '......Y..Y......',
      '......yyyy......',
      '....yyyyyyyY....',
      '...yyeeeeeeyY...',
      '..yyeeeeeereYY..',
      '..yeeeeeerreeY..',
      '..yeeeeerrreeY..',
      '..yeeeekkreeeY..',
      '..yeeekkkeeeeY..',
      '..yeeekkeeeeeY..',
      '..yyekeeeeeeYY..',
      '...yyeeeeeeYY...',
      '....yYYYYYYY....',
      '......YYYY......',
      '................',
    ],
  },
  eye: {
    rows: [
      '................',
      '................',
      '................',
      '.....RRRRRR.....',
      '...RRwwwwwwRR...',
      '..RwwwrrrrwwwR..',
      '.RwwwrrkkrrwwwR.',
      'RwwwrrkkwkrrwwwR',
      'RwwwrrkkkkrrwwwR',
      '.RwwwrrkkrrwwwR.',
      '..RwwwrrrrwwwR..',
      '...RRwwwwwwRR...',
      '.....RRRRRR.....',
      '................',
      '................',
    ],
  },
  helmet: {
    rows: [
      '................',
      '......ssss......',
      '....sswssssS....',
      '...sswsssssSS...',
      '..sswssssssSSS..',
      '..swsssssssSSd..',
      '..swsssssssSSd..',
      '..yyyyyyyyyyyY..',
      '..skkkksskkkkd..',
      '..skkkksskkkkd..',
      '..sssskssksSSd..',
      '..ssss.ss.SSSd..',
      '..sss..ss..SSd..',
      '...ss..ss..Sd...',
      '................',
    ],
  },
  amulet: {
    rows: [
      '...N........N...',
      '...N........N...',
      '....N......N....',
      '.....N....N.....',
      '......NyyN......',
      '.....yyyyyY.....',
      '...yyBBBBBBYY...',
      '..yyBBBBwwBBYY..',
      '..yBBBBwwBBBBY..',
      '..yBBBwwwwBBBY..',
      '..yBBBBwwBBBBY..',
      '..yyBBwwBBBBYY..',
      '..yyBBwBBBBBYY..',
      '...yYBBBBBBYY...',
      '.....YYYYYY.....',
      '................',
    ],
  },
  'ice-heart': {
    rows: HEART,
    colors: { r: 0x7fd8f7, R: 0x2f8fc4, m: 0xd9f8ff },
  },
  flame: {
    rows: [
      '.......r........',
      '.......rr.......',
      '......rrr.......',
      '..r...rorr...r..',
      '..rr.rroor..rr..',
      '..rrrrooorrrrr..',
      '.rrrroooooorrrr.',
      '.rrooooyoooorrr.',
      '.rrooyyyyyooorr.',
      '.rookkyyykkoorr.',
      '.rookkyyykkoorr.',
      '.rroyyyyyyyyorr.',
      '..rroyykkyyorr..',
      '...rrooyyoorr...',
      '.....rrrrrr.....',
      '................',
    ],
  },
  bomb: {
    rows: [
      '..........y.y...',
      '...........o....',
      '.........nywy...',
      '........n..o....',
      '.......dd.y.y...',
      '......dddd......',
      '....ddddddkk....',
      '...ddwwddddkk...',
      '..ddwwddddddkk..',
      '..ddwdddddddkk..',
      '..dddddddddkkk..',
      '..dddddddddkkk..',
      '..kdddddddkkkk..',
      '...kkddddkkkk...',
      '....kkkkkkkk....',
      '......kkkk......',
    ],
  },
  potion: {
    rows: [
      '......nnnN......',
      '......nnNN......',
      '.....wwwwww.....',
      '......wssw......',
      '......wssw......',
      '.....wssssw.....',
      '....wggggggw....',
      '...wggwwggggw...',
      '..wggwwggggGGw..',
      '..wggwgggggGGw..',
      '..wggggggggGGw..',
      '..wgggggggGGGw..',
      '..wwggggGGGGww..',
      '...wwGGGGGGww...',
      '.....wwwwww.....',
      '................',
    ],
  },
  hourglass: {
    rows: [
      '..nnnnnnnnnnnN..',
      '..NNNNNNNNNNNN..',
      '...wccccccccs...',
      '...wyyyyyyyys...',
      '...wwyyyyyyss...',
      '....wwyyyyss....',
      '.....wwyyss.....',
      '......wyys......',
      '.....wwcyss.....',
      '....wwccyccs....',
      '...wwcccycccs...',
      '...wcccyyyccs...',
      '...wyyyyyyyys...',
      '...wyyyyyyyys...',
      '..nnnnnnnnnnnN..',
      '..NNNNNNNNNNNN..',
    ],
  },
  shield: {
    rows: [
      '................',
      '..ssssssssssSS..',
      '..sbbbbbbBBBBS..',
      '..sbccbbbBBBBS..',
      '..sbcbbwwBBBBS..',
      '..sbbbbwwBBBBS..',
      '..sbbwwwwwwBBS..',
      '..sbbwwwwwwBBS..',
      '..sbbbbwwBBBBS..',
      '..ssbbbwwBBBSS..',
      '...sbbbwwBBBS...',
      '...ssbbbBBBSS...',
      '....ssbbBBSS....',
      '.....sssSSS.....',
      '.......sS.......',
      '................',
    ],
  },
  knight: {
    rows: [
      '......rrrr......',
      '.....rrrrrrRR...',
      '....rrssssrrRR..',
      '...rsswssSSSRR..',
      '..rsswsssSSSSR..',
      '..sswssssSSSSd..',
      '..yyyyyyyyyyyY..',
      '..skkkkyykkkkd..',
      '..sskkkyykkkSd..',
      '..yyyyyyyyyyyY..',
      '..ssksksSkSkSd..',
      '..sssksksSkSSd..',
      '..ssksksSkSkSd..',
      '...sssssSSSSd...',
      '....dddddddd....',
      '................',
    ],
  },
  wizard: {
    rows: [
      '.........PP.....',
      '.......PPpP.....',
      '......PppP......',
      '.....PppppP.....',
      '.....PppppP.....',
      '....PppppppP....',
      '....yyyyyyyY....',
      '.PPPPPPPPPPPPPP.',
      '...PtkttttkTP...',
      '....tkttttkT....',
      '....eetttTeE....',
      '...eeeetTeeEE...',
      '...eeeeeeeeEE...',
      '....eeeeeeEE....',
      '.....eeeeEE.....',
      '.......eE.......',
    ],
  },
  rogue: {
    rows: [
      '.......Gg.......',
      '......GggG......',
      '....GGgggGGG....',
      '...GggggggggG...',
      '..GgggGGGGgggG..',
      '..GggGkkkkGggG..',
      '.GggGkkkkkkGggG.',
      '.GggkwwkkwwkggG.',
      '.GggkkwkkwkkggG.',
      '.GggRRRRRRRRggG.',
      '.GggGRRRRRRGggG.',
      '..GggGRRRRGggG..',
      '..GgggGGGGgggG..',
      '.GGgggggggggGGG.',
      'GgggGgggggGggggG',
      'GGGGGGGGGGGGGGGG',
    ],
  },
  sword: {
    rows: [
      '.............ss.',
      '............swsS',
      '...........swsSd',
      '..........swsSd.',
      '.........swsSd..',
      '........swsSd...',
      '.......swsSd....',
      '.yy...swsSd.....',
      '.yYy.swsSd......',
      '..yYyssSd.......',
      '...yYySd........',
      '....yYy.........',
      '...nNyYy........',
      '..nN..yYy.......',
      '.yY....yy.......',
      '.YY.............',
    ],
  },
  heart: { rows: HEART },
  coins: {
    rows: [
      '................',
      '....yyyyyyyy....',
      '..yywwwwyyyyyy..',
      '..ywyyyyyyyyyY..',
      '..YYyyyyyyyyYY..',
      '..yyYYYYYYYYyY..',
      '..ywyyyyyyyyyY..',
      '..YYyyyyyyyyYY..',
      '..yyYYYYYYYYyY..',
      '..ywyyyyyyyyyY..',
      '..YYyyyyyyyyYY..',
      '..yyYYYYYYYYyY..',
      '..ywyyyyyyyyyY..',
      '..YYyyyyyyyyYY..',
      '....YYYYYYYY....',
      '................',
    ],
  },

  // Small ones that stand in a line of text.
  coin: {
    rows: [
      '..yyyy..',
      '.ywwyyY.',
      'ywyyyyyY',
      'ywyYYyyY',
      'yyyYYyyY',
      'yyyYYyyY',
      'yyyyyyYY',
      '.yyyyYY.',
      '..YYYY..',
    ],
  },
  skull: {
    rows: [
      '.eeeeeee.',
      'eeeeeeeeE',
      'ekkeeekkE',
      'ekkeeekkE',
      'eeeekeeeE',
      '.eeeeeeE.',
      '.ekekekE.',
      '.eeeeeEE.',
    ],
  },
  clock: {
    rows: [
      '..wwwww..',
      '.wsssssS.',
      'wsssksssS',
      'wsssksssS',
      'wssskkksS',
      'wsssssssS',
      'wsssssssS',
      '.wsssssS.',
      '..SSSSS..',
    ],
  },
  star: {
    rows: [
      '....y....',
      '....y....',
      '...yyy...',
      'yyyywyyyY',
      '.yywyyyY.',
      '..yyyyY..',
      '..yyyYY..',
      '.yyY.YYY.',
      '.yY...YY.',
    ],
  },
};
