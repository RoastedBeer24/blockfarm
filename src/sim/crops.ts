// 작물의 표 (docs/crops.md). 한 줄이 한 작물이다. 줄을 더하면 씨앗, 수확물, 주문 목록, 저장에 저절로 들어간다.
// 그림은 src/art/model/crops.ts의 같은 이름에 적고 `npm run model -- crop-이름`으로 뽑는다.

/** 갈래: 주문 목록과 가방에서 묶는 것. */
export const KINDS_OF = { root: "뿌리", leaf: "잎", fruit: "열매", bean: "콩", grain: "곡식", craft: "특용", herb: "허브", flower: "꽃", orchard: "과일", mushroom: "버섯" };
export type Sort = keyof typeof KINDS_OF;
/** 심는 곳: 밭, 논, 물가, 버섯 재배목, 나무자리, 화분. */
export type Bed = "soil" | "paddy" | "shore" | "log" | "tree" | "pot";
/** 자라는 모양. 거두는 동작과 새싹의 모습이 여기서 온다. */
export type Form = "root" | "tuber" | "mud" | "leaf" | "head" | "grain" | "fruit" | "vine" | "gourd" | "stalk" | "low" | "herb" | "shrub" | "tree" | "mush" | "water";
/**
 * 이름 | 갈래 | 모양 | 심는 곳 | 날(+다시 열리는 날) | 철(0 봄, 1 여름, 2 가을, 3 겨울) | 특징 | 농사 레벨 | 설명
 * 특징: trellis 받침대를 타고 오른다, year 해마다 남는다, many 여러 개 나온다, big 모아 심으면 합쳐지기도 한다
 */
const ROWS = {
  // 봄
  carrot: "당근|root|root|soil|3|02||0|갓 뽑으면 달고 아삭하다",
  radish: "래디시|root|root|soil|2|0||0|가장 빨리 자란다",
  turnip: "순무|root|root|soil|4|0||0|가끔 두 배로 큰 것이 나온다",
  daikon: "무|root|root|soil|6|02||0|시원하고 묵직한 흰 뿌리",
  beet: "비트|root|root|soil|5|0||0|자르면 속까지 붉다",
  parsnip: "파스닙|root|root|soil|6|0||0|구우면 달콤해지는 흰 뿌리",
  burdock: "우엉|root|root|soil|9|0||0|팔보다 긴 뿌리가 쑥 나온다",
  potato: "감자|root|tuber|soil|6|0|many|0|한 포기에서 여러 개가 나온다",
  onion: "양파|root|tuber|soil|5|0||0|어떤 요리에나 들어간다",
  garlic: "마늘|root|tuber|soil|7|0||0|작지만 향이 강하다",
  leek: "리크|root|tuber|soil|6|0||0|길고 부드러운 흰 줄기",
  scallion: "대파|root|tuber|soil|5|023||0|잘라도 다시 자란다",
  lettuce: "상추|leaf|leaf|soil|3+2|02||0|겉잎을 뜯으면 또 자란다",
  spinach: "시금치|leaf|leaf|soil|3|02||0|짙은 초록의 튼튼한 잎",
  arugula: "루콜라|leaf|leaf|soil|2|0||0|매콤하고 고소한 잎",
  kale: "케일|leaf|leaf|soil|5+2|02||0|뜯어도 뜯어도 다시 난다",
  chard: "근대|leaf|leaf|soil|5+2|0||0|노랑, 분홍, 주황 줄기가 섞여 나온다",
  chicory: "치커리|leaf|leaf|soil|5+2|0||0|쌉쌀한 잎과 파란 꽃",
  sorrel: "소렐|leaf|leaf|soil|4+2|0|year|0|새콤한 잎. 봄마다 저절로 난다",
  bokchoy: "청경채|leaf|leaf|soil|4|0||0|통통하고 아삭한 흰 줄기",
  endive: "엔다이브|leaf|leaf|soil|6|0||0|촛불처럼 뾰족한 연노란 잎",
  napa: "배추|leaf|head|soil|6|02||0|속이 꽉 찬 노란 속잎",
  cabbage: "양배추|leaf|head|soil|4|0|big|0|묵직하게 굴러가는 둥근 잎",
  cauliflower: "콜리플라워|leaf|head|soil|7|0|big|0|하얀 구름 같은 덩이. 아주 크게 자라기도 한다",
  broccoli: "브로콜리|leaf|head|soil|5+3|02||0|자르면 작은 송이가 또 난다",
  kohlrabi: "콜라비|leaf|head|soil|4|0||0|땅 위에 앉은 연둣빛 공",
  artichoke: "아티초크|leaf|stalk|soil|8+4|0||0|꽃이 되기 전의 단단한 봉오리",
  asparagus: "아스파라거스|leaf|stalk|soil|8+2|0|year|0|봄마다 땅에서 솟는 연한 순",
  rhubarb: "루바브|leaf|leaf|soil|8+3|0|year|0|새콤한 붉은 줄기. 파이에 좋다",
  bamboo: "죽순|leaf|stalk|soil|8+1|0|year|0|비 온 다음 날 쑥 자란다",
  watercress: "물냉이|leaf|water|shore|3+2|0||0|물가에 무성한 매콤한 잎",
  wasabi: "고추냉이|leaf|root|shore|10|0||5|맑은 물에서만 나는 귀한 뿌리",
  wheat: "봄밀|grain|grain|soil|6|0|straw|0|빵이 되는 기본 곡식",
  spelt: "스펠트밀|grain|grain|soil|8|0|straw|0|알이 길쭉한 옛 밀",
  barley: "보리|grain|grain|soil|5|01|straw|0|수염이 긴 은빛 이삭",
  oat: "귀리|grain|grain|soil|5|0|straw|0|동물도 사람도 좋아한다",
  pea: "완두|bean|vine|soil|5+2|0|trellis|0|꼬투리 속 동그란 콩",
  favabean: "누에콩|bean|fruit|soil|6|0||0|크고 부드러운 초록 콩",
  canola: "유채|craft|grain|soil|6|0||0|밭을 노랗게 물들인다. 기름을 짠다",
  flax: "아마|craft|grain|soil|6|0||0|파란 꽃이 지면 실이 된다",
  tea: "차나무|craft|shrub|tree|14+4|0|year|4|연한 새순으로 차를 끓인다",
  mint: "민트|herb|herb|soil|4+2|01||0|시원한 향의 잎",
  parsley: "파슬리|herb|herb|soil|4+2|012||0|요리를 마무리하는 초록 잎",
  chive: "차이브|herb|herb|soil|3+2|0|year|0|가는 잎과 보라색 꽃",
  dill: "딜|herb|herb|soil|4|0||0|깃털처럼 가벼운 잎",
  cilantro: "고수|herb|herb|soil|3|0||0|향이 또렷한 잎",
  tulip: "튤립|flower|stalk|soil|5|0||0|빨강, 노랑, 분홍 등 색이 여섯",
  daffodil: "수선화|flower|stalk|soil|4|0|year|0|봄을 알리는 노란 꽃. 해마다 핀다",
  hyacinth: "히아신스|flower|stalk|soil|5|0||0|향이 진한 꽃송이",
  pansy: "팬지|flower|low|soil|3+2|0||0|꽃마다 무늬가 다르다",
  daisy: "데이지|flower|low|soil|3+2|0||0|작고 환한 흰 꽃",
  chamomile: "캐모마일|flower|low|soil|5+2|0||0|사과 향이 나는 차 꽃",
  peony: "작약|flower|stalk|soil|9|0||0|겹겹이 피는 커다란 꽃",
  strawberry: "딸기|orchard|gourd|soil|6+2|0||0|봄 내내 열리는 빨간 열매",
  honeyberry: "허니베리|orchard|shrub|tree|12+3|0|year|0|봄에 가장 먼저 익는 파란 열매",
  cherry: "체리|orchard|tree|tree|28+3|0|year|0|꽃도 열매도 예쁜 나무",
  apricot: "살구|orchard|tree|tree|28+3|0|year|0|햇살 색의 부드러운 과일",
  button: "양송이|mushroom|mush|log|4+2|0||0|둥글고 하얀 버섯",
  shiitake: "표고버섯|mushroom|mush|log|6+4|0||0|통나무에 나는 향 좋은 버섯",
  morel: "곰보버섯|mushroom|mush|log|6|0||4|벌집처럼 생긴 귀한 봄 버섯",
  // 여름
  tomato: "토마토|fruit|fruit|soil|5+2|1|trellis|0|여름 내내 열린다",
  cherrytomato: "방울토마토|fruit|fruit|soil|4+1|1|trellis|0|금방 또 열리는 한입 열매",
  eggplant: "가지|fruit|fruit|soil|6+3|1||0|반질반질한 보라색",
  bellpepper: "단고추|fruit|fruit|soil|6+3|1||0|초록, 노랑, 빨강으로 열린다",
  chili: "매운고추|fruit|fruit|soil|5+2|1||0|먹으면 몸이 후끈해진다",
  okra: "오크라|fruit|fruit|soil|5+1|1||0|자르면 별 모양",
  tomatillo: "토마티요|fruit|fruit|soil|6+3|1||0|종이 껍질에 싸인 초록 열매",
  cucumber: "오이|fruit|vine|soil|4+2|1|trellis|0|따도 금세 또 달린다",
  bittermelon: "여주|fruit|vine|soil|6+2|1|trellis|0|울퉁불퉁하고 쌉쌀하다",
  luffa: "수세미|fruit|vine|soil|9+3|1|trellis|0|말리면 설거지 도구가 된다",
  chayote: "차요테|fruit|vine|soil|9+2|1|trellis|0|배처럼 생긴 연둣빛 열매",
  zucchini: "주키니|fruit|gourd|soil|4+2|1||0|가끔 몽둥이만 한 것이 열린다",
  pattypan: "접시호박|fruit|gourd|soil|5+2|1||0|납작한 꽃 모양 호박",
  romaine: "로메인|leaf|leaf|soil|4|1||0|길쭉하고 아삭한 잎",
  celtuce: "줄기상추|leaf|stalk|soil|6|1||0|굵은 줄기를 먹는 상추",
  morningglory: "공심채|leaf|leaf|paddy|4+2|1||0|물에서 쑥쑥 자라는 잎",
  ginger: "생강|root|tuber|soil|8|1||0|울퉁불퉁 매콤한 뿌리",
  turmeric: "강황|root|tuber|soil|8|1||0|속이 샛노란 뿌리",
  shallot: "샬롯|root|tuber|soil|5|1|many|0|작고 달콤한 보라 양파",
  taro: "토란|root|mud|paddy|10|1||0|우산만 한 잎이 자란다",
  jicama: "히카마|root|root|soil|8|1||0|배처럼 아삭한 흰 뿌리",
  cassava: "카사바|root|tuber|soil|9|1||3|길쭉하고 든든한 뿌리",
  greenbean: "강낭콩|bean|vine|soil|4+2|1|trellis|0|여름 내내 따는 꼬투리",
  longbean: "긴콩|bean|vine|soil|5+2|1|trellis|0|팔 길이만 한 꼬투리",
  wingbean: "날개콩|bean|vine|soil|7+2|1|trellis|0|날개가 넷 달린 꼬투리",
  limabean: "리마콩|bean|fruit|soil|6|1||0|크고 납작한 크림색 콩",
  cowpea: "동부콩|bean|fruit|soil|6+3|1||0|눈 같은 점이 있는 콩",
  mungbean: "녹두|bean|fruit|soil|5+2|1||0|작고 동그란 초록 콩",
  peanut: "땅콩|bean|tuber|soil|7|1|many|0|캐면 주렁주렁 달려 나온다",
  rice: "벼|grain|grain|paddy|10|12|straw|0|초록 물결이 금빛이 된다. 가을까지 자란다",
  corn: "옥수수|grain|grain|soil|8+4|12||0|사람보다 크게 자란다",
  sorghum: "수수|grain|grain|soil|7|1|straw|0|붉은 알이 뭉친 이삭",
  foxtail: "조|grain|grain|soil|6|1|straw|0|고개를 푹 숙인 노란 이삭",
  millet: "기장|grain|grain|soil|5|1|straw|0|가장 빨리 여무는 여름 곡식",
  jobstears: "율무|grain|grain|paddy|9|1|straw|0|구슬처럼 단단한 알",
  teff: "테프|grain|grain|soil|5|1|straw|0|모래알처럼 작은 곡식",
  cotton: "목화|craft|fruit|soil|9+3|1||0|하얀 솜이 터진다",
  sugarcane: "사탕수수|craft|grain|soil|10+5|1||0|베어 졸이면 설탕이 된다",
  sesame: "참깨|craft|grain|soil|7|1||0|고소한 기름을 짠다",
  sunflower: "해바라기|craft|stalk|soil|4|12||0|해를 따라 고개를 돌린다. 가을까지 핀다",
  hops: "호프|craft|vine|soil|7+3|1|trellis|0|높이 감아 오르는 초록 방울",
  indigo: "인디고|craft|herb|soil|7+3|1||3|짙은 파란 염료가 된다",
  papyrus: "파피루스|craft|stalk|shore|9+4|1||3|물가에 우거진 종이 풀",
  basil: "바질|herb|herb|soil|4+2|1||0|토마토와 잘 어울리는 잎",
  thyme: "타임|herb|herb|soil|5+2|1||0|작은 잎에 진한 향",
  rosemary: "로즈마리|herb|herb|soil|10+3|1|year|0|고기 요리에 좋은 향",
  lavender: "라벤더|herb|herb|soil|7+4|1||0|보랏빛 줄로 심으면 멋지다",
  aloe: "알로에|herb|leaf|soil|10+2|1||0|도톰한 잎이 상처를 낫게 한다",
  rose: "장미|flower|shrub|tree|12+3|1|year|0|여름의 가장 화려한 꽃",
  marigold: "금잔화|flower|low|soil|4+2|12||0|주황빛으로 오래 핀다",
  hydrangea: "수국|flower|shrub|tree|12+4|1|year|0|파랑과 분홍의 큰 꽃송이",
  waterlily: "수련|flower|water|shore|8+3|1||0|물 위에 뜬 꽃",
  watermelon: "수박|orchard|gourd|soil|9|1|big|0|두 손으로 들고, 굴리고, 물에 띄운다",
  melon: "멜론|orchard|gourd|soil|8|1||0|향으로 익은 것을 안다",
  pineapple: "파인애플|orchard|stalk|soil|14|1||3|오래 기다려 하나를 얻는다",
  blueberry: "블루베리|orchard|shrub|tree|12+2|1|year+many|0|한 번에 여러 알이 열린다",
  raspberry: "라즈베리|orchard|shrub|tree|12+2|1|year|0|새콤한 붉은 열매",
  peach: "복숭아|orchard|tree|tree|28+3|1|year|0|향긋하고 말랑한 여름 과일",
  plum: "자두|orchard|tree|tree|28+3|1|year|0|한 그루에 잔뜩 열린다",
  fig: "무화과|orchard|tree|tree|28+4|12|year|0|속이 꽃처럼 붉다. 가을에도 열린다",
  woodear: "목이버섯|mushroom|mush|log|5+2|1||0|귀처럼 생긴 쫄깃한 버섯",
  chanterelle: "살구버섯|mushroom|mush|log|5+2|1||4|노랗고 과일 향이 난다",
  // 가을
  sweetpotato: "고구마|root|tuber|soil|7|2|many|0|캐면 줄줄이 나온다. 모닥불에 굽기 좋다",
  yam: "얌|root|tuber|soil|9|2||0|크고 든든한 뿌리",
  sunchoke: "돼지감자|root|tuber|soil|8|2|many|0|노란 꽃 밑의 울퉁불퉁한 덩이",
  rutabaga: "루타바가|root|root|soil|6|2||0|보라색 어깨의 큰 순무",
  celeriac: "셀러리악|root|root|soil|7|2||0|못생겼지만 향이 좋다",
  horseradish: "호스래디시|root|root|soil|9|2||0|갈면 눈물이 난다",
  blackradish: "검은래디시|root|root|soil|5|2||0|껍질은 까맣고 속은 하얗다",
  salsify: "샐서파이|root|root|soil|7|2||0|가늘고 긴 담백한 뿌리",
  lotus: "연근|root|mud|paddy|10|12||3|진흙에서 나오는 구멍 난 뿌리. 분홍 연꽃이 핀다",
  arrowhead: "오리감자|root|mud|paddy|8|2|many|0|화살 모양 잎 밑의 동그란 덩이",
  waterchestnut: "물밤|root|mud|paddy|10|2||3|물속에서 나는 아삭한 덩이",
  redcabbage: "적양배추|leaf|head|soil|6|2||0|자르면 보라색 소용돌이",
  savoy: "사보이양배추|leaf|head|soil|7|2||0|잎이 주름진 양배추",
  brussels: "방울양배추|leaf|head|soil|7+2|2||0|줄기에 다닥다닥 달린다",
  romanesco: "로마네스코|leaf|head|soil|8|2||0|뾰족한 소용돌이 모양",
  radicchio: "래디키오|leaf|head|soil|5|2||0|붉고 흰 무늬의 쌉쌀한 잎",
  rapini: "브로콜리라베|leaf|leaf|soil|4+2|2||0|작은 꽃봉오리가 달린 잎",
  collard: "콜라드|leaf|leaf|soil|5+2|23||0|넓적하고 튼튼한 잎",
  mizuna: "미즈나|leaf|leaf|soil|3+2|2||0|분수처럼 퍼진 가는 잎",
  celery: "셀러리|leaf|leaf|soil|6|2||0|아삭하고 시원한 줄기",
  fennel: "펜넬|leaf|leaf|soil|6|2||0|둥근 밑동과 깃털 잎",
  cardoon: "카르둔|leaf|stalk|soil|10|2||0|사람 키만 한 은빛 잎",
  mustard: "겨자|leaf|leaf|soil|5|2||0|톡 쏘는 잎",
  pumpkin: "호박|fruit|gourd|soil|10|2|big|0|셋씩 세 줄로 심으면 거대한 호박이 되기도 한다",
  butternut: "버터넛호박|fruit|gourd|soil|8|2||0|호리병 모양의 단 호박",
  acorn: "도토리호박|fruit|gourd|soil|7|2||0|골이 진 작은 호박",
  spaghetti: "국수호박|fruit|gourd|soil|8|2||0|익히면 속이 국수처럼 풀린다",
  gourd: "조롱박|fruit|gourd|soil|9|2|trellis|0|말리면 물그릇이 된다",
  groundcherry: "땅꽈리|fruit|fruit|soil|6+2|2||0|껍질 속 달콤한 노란 알",
  soybean: "대두|bean|fruit|soil|7|2||0|고소하고 쓰임이 많은 콩",
  lentil: "렌틸콩|bean|fruit|soil|6|2||0|납작하고 작은 콩",
  chickpea: "병아리콩|bean|fruit|soil|7|2||0|고소하고 동그란 콩",
  pintobean: "얼룩콩|bean|vine|soil|6+3|2|trellis|0|꼬투리마다 무늬가 다르다",
  adzuki: "팥|bean|fruit|soil|7|2||0|달게 졸이는 붉은 콩",
  rye: "호밀|grain|grain|soil|6|2|straw|0|검은 빵이 되는 곡식",
  winterwheat: "겨울밀|grain|grain|soil|7|23|straw|0|추위에도 자라는 밀. 겨울까지 심는다",
  buckwheat: "메밀|grain|grain|soil|5|2||0|하얀 꽃밭이 된다",
  amaranth: "아마란스|grain|grain|soil|7+3|2||0|진분홍 이삭이 늘어진다",
  quinoa: "퀴노아|grain|grain|soil|7|2||0|노랑, 빨강, 주황 이삭",
  wildrice: "와일드라이스|grain|grain|shore|9|2|straw|3|물가에서 자라는 검은 쌀",
  sugarbeet: "사탕무|craft|root|soil|6|2||0|끓이면 설탕이 된다",
  broomcorn: "빗자루수수|craft|grain|soil|8|2|straw|0|묶으면 빗자루가 된다",
  saffron: "사프란|craft|low|soil|6|2||5|꽃 하나에 붉은 실 세 가닥",
  olive: "올리브|craft|tree|tree|28+5|2|year|4|기름을 짜는 은빛 나무",
  sage: "세이지|herb|herb|soil|6+2|2||0|은빛 털이 난 부드러운 잎",
  oregano: "오레가노|herb|herb|soil|5+2|2||0|피자에 어울리는 향",
  chrysanthemum: "국화|flower|stalk|soil|5+3|2||0|자를수록 더 핀다",
  dahlia: "달리아|flower|stalk|soil|6+2|2||0|접시만 한 겹꽃",
  cosmos: "코스모스|flower|low|soil|4+2|2||0|바람에 한들거린다",
  grape: "포도|orchard|vine|soil|12+3|2|trellis+year|0|가을마다 주렁주렁 열린다",
  cranberry: "크랜베리|orchard|water|paddy|9+3|2|many|0|빨간 열매가 물 위에 가득 뜬다",
  hazelnut: "헤이즐넛|orchard|shrub|tree|14+4|2|year|0|고소한 열매가 달리는 덤불",
  apple: "사과|orchard|tree|tree|28+3|2|year|0|나무를 흔들면 떨어진다",
  pear: "배|orchard|tree|tree|28+3|2|year|0|달고 물이 많은 과일",
  persimmon: "감|orchard|tree|tree|28+3|2|year|0|겨울 전까지 매달린 주황 열매",
  pomegranate: "석류|orchard|tree|tree|28+4|2|year|0|속에 붉은 보석이 가득하다",
  walnut: "호두|orchard|tree|tree|28+4|2|year|0|단단한 껍질 속 고소한 열매",
  chestnut: "밤|orchard|tree|tree|28+4|2|year|0|가시 껍질에 싸여 떨어진다",
  oyster: "느타리버섯|mushroom|mush|log|5+2|2||0|부채처럼 겹쳐 난다",
  porcini: "포르치니|mushroom|mush|log|7|2||4|통통하고 향이 깊은 버섯",
  inkcap: "먹물버섯|mushroom|mush|log|3|2||0|길쭉한 종 모양 버섯",
  truffle: "송로버섯|mushroom|mush|log|14+5|2||6|값비싼 검은 덩이",
  // 겨울
  cornsalad: "콘샐러드|leaf|leaf|soil|5|3||0|눈 밑에서도 자라는 작은 잎",
  tatsoi: "타초이|leaf|leaf|soil|6|3||0|눈밭에 납작하게 핀 초록 꽃 모양",
  lacinato: "검은케일|leaf|leaf|soil|7+3|3||0|추울수록 달아진다",
  purplebroccoli: "보라순브로콜리|leaf|head|soil|9+2|3||0|보라색 순이 자꾸 난다",
  seakale: "갯배추|leaf|leaf|soil|10|3||0|두툼하고 은빛 도는 잎",
  witloof: "위트루프|leaf|leaf|soil|8|3||4|하얗고 뾰족한 쌉쌀한 잎",
  microgreens: "새싹채소|leaf|leaf|pot|2|3||0|이틀이면 먹는다",
  beansprout: "숙주|leaf|leaf|pot|2|3||0|화분에서 빽빽하게 자란다",
  cress: "정원냉이|leaf|leaf|pot|2|3||0|매콤하고 빠른 잎",
  parsleyroot: "파슬리뿌리|root|root|soil|8|3||0|향긋한 흰 뿌리",
  coffee: "커피|craft|shrub|pot|12+3|3|year|5|빨간 열매를 볶으면 커피가 된다",
  cacao: "카카오|craft|tree|pot|28+6|3|year|6|나무줄기에 바로 열매가 달린다",
  vanilla: "바닐라|craft|vine|pot|14+4|3|trellis|6|달콤한 향의 긴 꼬투리",
  juniper: "주니퍼|craft|shrub|tree|14+4|3|year|0|푸른 열매가 향신료가 된다",
  snowdrop: "스노드롭|flower|low|soil|5|3|year|0|눈을 뚫고 가장 먼저 핀다",
  cyclamen: "시클라멘|flower|low|soil|6+3|3||0|나비처럼 뒤집힌 꽃잎",
  hellebore: "헬레보어|flower|low|soil|7+3|3||0|눈 속에서 고개 숙인 꽃",
  poinsettia: "포인세티아|flower|stalk|pot|8|3||0|꽃처럼 붉은 잎",
  winterjasmine: "겨울재스민|flower|vine|soil|6+3|3|trellis|0|가지마다 노란 꽃",
  holly: "호랑가시나무|flower|shrub|tree|14+4|3|year|0|뾰족한 잎과 빨간 열매",
  orange: "오렌지|orchard|tree|pot|28+3|3|year|0|겨울에 익는 상큼한 과일",
  lemon: "레몬|orchard|tree|pot|28+4|3|year|0|한 해 내내 열리는 신 과일",
  kumquat: "금귤|orchard|tree|pot|20+5|3|year|0|화분에 가득 열리는 작은 귤",
  enoki: "팽이버섯|mushroom|mush|log|5+2|3||0|가늘고 긴 하얀 다발",
};
export type Crop = keyof typeof ROWS;
export interface CropDef {
  name: string; sort: Sort; form: Form; bed: Bed;
  /** 물을 준 날이 이만큼이면 다 자란다. again이면 포기가 남고, 그만큼 뒤에 다시 열린다. */
  days: number; again?: number;
  /** 자라는 철: 0 봄, 1 여름, 2 가을, 3 겨울. */
  when: number[];
  trellis: boolean; year: boolean; many: boolean; big: boolean;
  /** 줄기가 곧고 말라 짚이 되는 곡식. */
  straw: boolean;
  /** 이 농사 레벨부터 주문할 수 있다. */
  level: number;
  about: string;
  item: Crop; seed: Seed;
  /** 거두는 동작, 걸리는 시간, 손에 들어오는 때, 손놀림이 닿는 때(0..1)들. */
  clip: string; time: number; at: number; beats: number[];
  /** 낫을 쓴다. 괭이를 쓴다. */
  sickle?: boolean; hoe?: boolean;
  /** 헤치고 갈 때의 굵기와 빠르기, 키. */
  r: number; slow: number; h: number;
}
export type Seed = `seed${Capitalize<Crop>}`;
export const seedOf = (k: Crop): Seed => `seed${k[0].toUpperCase()}${k.slice(1)}` as Seed;

type Hand = Pick<CropDef, "clip" | "time" | "at" | "beats" | "sickle" | "hoe">;
/** 거두는 동작들. 동작은 src/art/model/human/rig.ts에 있다. */
const HANDS: Record<string, Hand> = {
  pull: { clip: "pull", time: 1.15, at: 0.7, beats: [0.26, 0.44] },
  pick: { clip: "pick", time: 1.3, at: 1.02, beats: [0.19, 0.43, 0.67] },
  gather: { clip: "gather", time: 1.15, at: 0.8, beats: [0.24, 0.44, 0.62] },
  reap: { clip: "reap", time: 1.2, at: 0.72, beats: [0.3, 0.48], sickle: true },
  snip: { clip: "snip", time: 1.05, at: 0.48, beats: [0.42], sickle: true },
  dig: { clip: "dig", time: 1.25, at: 0.78, beats: [0.3, 0.56], hoe: true },
  fish: { clip: "fish", time: 1.3, at: 0.8, beats: [0.3, 0.46] },
  hug: { clip: "hug", time: 1.25, at: 0.78, beats: [0.3] },
  shake: { clip: "shove", time: 0.62, at: 0.24, beats: [0.36] },
};
/** 모양마다: 거두는 동작, 굵기, 빠르기, 키. */
const BODY: Record<Form, [string, number, number, number]> = {
  root: ["pull", 0.26, 0.75, 0.6], tuber: ["dig", 0.32, 0.7, 0.6], mud: ["fish", 0.3, 0.6, 0.9], leaf: ["gather", 0.32, 0.7, 0.45], head: ["reap", 0.4, 0.6, 0.5],
  grain: ["reap", 0.32, 0.6, 1.1], fruit: ["pick", 0.36, 0.55, 1], vine: ["pick", 0.38, 0.45, 1.5], gourd: ["hug", 0.42, 0.55, 0.5], stalk: ["snip", 0.24, 0.7, 1.1],
  low: ["gather", 0.3, 0.8, 0.35], herb: ["gather", 0.34, 0.7, 0.5], shrub: ["pick", 0.42, 0.45, 1], tree: ["shake", 0.36, 0.55, 2.6], mush: ["gather", 0.36, 0.5, 0.6], water: ["fish", 0.34, 0.6, 0.5],
};
/** 모양의 보통 것과 키가 다른 것. */
const TALL: Partial<Record<Crop, number>> = {
  carrot: 0.75, tomato: 1.05, cabbage: 0.5, sunflower: 1.5, corn: 1.6, sugarcane: 1.7, bamboo: 1.6, hops: 1.8, papyrus: 1.5, sorghum: 1.4, broomcorn: 1.4, cardoon: 1.3, asparagus: 0.7, pineapple: 0.7, tulip: 0.7, daffodil: 0.7, hyacinth: 0.6, poinsettia: 0.7, celtuce: 0.7, artichoke: 0.9, wasabi: 0.4, wildrice: 1.4, teff: 0.8, millet: 0.9, taro: 1, waterchestnut: 0.8,
};
const parse = (id: Crop): CropDef => {
  const [name, sort, form, bed, span, when, tags, level, about] = ROWS[id].split("|") as [string, Sort, Form, Bed, string, string, string, string, string], [days, again] = span.split("+").map(Number), [hand, r, slow, h] = BODY[form], has = (t: string) => tags.includes(t);
  const reaped = id === "scallion" || id === "leek" ? "pull" : id === "taro" ? "fish" : id === "wasabi" ? "fish" : id === "poinsettia" || id === "rhubarb" ? "gather" : hand;
  // 해마다 나는 것은 거두어도 포기가 남는다
  return { name, sort, form, bed, days, ...((again || has("year")) && { again: again || days }), when: bed === "pot" ? [0, 1, 2, 3] : [...when].map(Number), trellis: has("trellis"), year: has("year"), many: has("many"), big: has("big"), straw: has("straw"), level: +level, about, item: id, seed: seedOf(id), ...HANDS[reaped], r, slow, h: TALL[id] ?? h };
};
export const CROPS = Object.fromEntries((Object.keys(ROWS) as Crop[]).map((k) => [k, parse(k)])) as Record<Crop, CropDef>;
export const isCrop = (name: string): name is Crop => name in CROPS;
/** 물을 주지 않아도 되는 곳: 논과 물가는 늘 물에 닿아 있고, 통나무와 나무는 스스로 자란다. */
export const fed = (bed: Bed = "soil"): boolean => bed !== "soil" && bed !== "pot";

/** 예전부터 있던 작물의 값: 파는 값, 씨앗의 값, 먹으면 되찾는 체력. */
const WORTH: Partial<Record<Crop, [number, number, number]>> = { carrot: [35, 20, 12], tomato: [40, 50, 10], cabbage: [60, 35, 14], sunflower: [50, 30, 6], apple: [20, 120, 12] };
const HEARTY: Partial<Record<Sort, number>> = { root: 12, leaf: 8, fruit: 10, bean: 9, orchard: 12, mushroom: 9, herb: 4 };
/** 날로 먹지 않는 것. */
const HARD = new Set<Crop>(["cranberry", "holly" as Crop, "olive", "luffa", "gourd", "wasabi", "cassava", "taro", "horseradish", "garlic", "ginger", "turmeric", "bamboo"].filter((k) => k in ROWS) as Crop[]);
/** 값: 오래 걸릴수록 비싸고, 여러 번이나 여러 개 나오면 하나는 싸다. 균형은 마무리 단계에서 맞춘다. */
export function worthOf(k: Crop): { price: number; cost: number; food?: number; raw?: boolean } {
  const c = CROPS[k], old = WORTH[k], long = c.form === "tree" ? 9 : c.form === "shrub" ? 7 : c.days;
  const rich = c.level ? 1 + c.level * 0.28 : 1, one = (12 + long * 9) * rich, price = Math.round((one * (c.again ? 0.55 : 1) * (c.many ? 0.45 : 1)) / 5) * 5;
  const cost = Math.max(10, Math.round((one * (c.again ? 0.95 : 0.5) * (c.form === "tree" ? 2.6 : c.form === "shrub" ? 1.8 : 1)) / 5) * 5), food = HARD.has(k) ? undefined : HEARTY[c.sort];
  return { price: old?.[0] ?? price, cost: old?.[1] ?? cost, ...((old?.[2] ?? food) && { food: old?.[2] ?? food }), ...(HEARTY[c.sort] && c.sort !== "herb" && { raw: true }), ...(k === "sunflower" && { raw: true }) };
}
