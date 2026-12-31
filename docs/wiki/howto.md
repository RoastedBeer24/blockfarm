# 작업 요령

## 시험판 (play.html)

```
npm run dev                        # 개발 서버. /play.html이 게임, /는 그림 시안 보기
npm test                           # 계산 시험 (src/sim)
node tools/build-check.mjs         # 짓기를 진짜 마우스로 해 본다
node tools/guide-check.mjs         # 처음 안내와 달력을 끝까지 해 본다 (폴더를 적으면 사진도 남긴다)
npx tsx tools/fuzz.ts 1 60          # 마구 조작하며 말이 안 되는 상태를 찾는다 (씨앗, 판수). 끝에 []가 나오면 깨끗하다
node tools/play-check.mjs          # 빌드한 시험판을 키보드와 마우스로 눌러 본다. 겹침과 깜빡임도 잰다
node tools/play-shot.mjs open      # 정해진 입력으로 돌리며 찍는다 (records/play)
```

- `src/sim/`은 순수한 계산이다. DOM, Three.js, 시계, `Math.random`을 쓰지 않는다. 1/60초씩 돈다. 나중에 방장이 이것을 돌린다.
- `src/play/`는 화면, 조작, 이펙트, 소리다. 계산이 남긴 `events`를 보고 이펙트와 소리를 낸다.
- 공격의 숫자는 `src/sim/weapons.ts`. 때리는 때(`from`, `to`)를 바꾸면 `rig.ts`의 동작도 맞춘다. 동작은 길이 1로 적고 계산의 진행에 맞춰 돌린다 (`Actor.drive`).
- 막는 자리는 모델의 블록에서 나온다 (`Walls`). 0.26칸보다 낮으면 걸어 오르고, 키(1.88칸)보다 높으면 밑으로 지나간다. 머리 높이까지 올라오는 것은 몸이 아니라 머리 굵기로 막는다. 나무의 잎은 막지 않는다.
- 헤치고 가는 것은 `farm.ts`의 `SOFT`에 둘레와 빠르기를 적는다. 사람 곁에서 눕는 것은 `actor.ts`의 `bend`가 한다.
- 땅에 있는 것을 들 수 있게 하려면 `KINDS`에 무게 한 줄, `sim/hoist.ts`의 `LOOSE`에 한 줄을 더한다. 박혀 있으면 `rooted`, 부서져도 돌아와야 하면 `LASTING`, 가방에 들어가면 `PICKED`에도 적는다. `grip-check`, `deeds-check`, `farm-check`의 목록에도 넣는다.
- 칸에 맞춰 짓는 것: `sim/tiles.ts`의 `TILES` 한 줄, `items.ts`에 물건(`tile` 또는 `floor`), `craft.ts`에 만드는 법, 모델 `bed-이름`과 팔 `bed-이름arm`(+X로 반 칸), 가방 모습 `loot-이름`. 벽은 `blocksOf`가 만든다.
- 추위, 더위, 마르기, 얼기의 숫자는 `sim/climate.ts`에만 적는다. 날씨 이름으로 갈라 적지 말고 `air()`나 `warmth()`의 온도로 정한다.
- 물건의 성질(무게, 재질, 체력)은 `world.ts`의 `KINDS`, 재질의 규칙은 `matter.ts`의 `NATURE`에 한 줄씩 적는다. 불, 물, 무게를 물건마다 따로 짜지 않는다.
- 시험판에 물건을 놓는 자리는 `src/maps.ts`의 `loose`.

```
npm run model -- hair   # 이름에 hair가 들어간 모델을 Blockbench로 뽑는다 (빼면 전부, 30초쯤)
npm run shot -- hero    # 장면을 찍는다 (records/shots). SHOT_SCALE=2면 선명하게
node tools/room-check.mjs     # 집과 가게 안: 겹침, 닿는 자리, 드나들기, 지붕, 깜빡임. 뒤에 배치, 드나들기, 가구, 깜빡임(과 방 번호 둘)을 주면 그것만
node tools/damp-check.mjs     # 물자국이 꺼졌다 켜지지 않는가 (40초쯤)
node tools/truth-check.mjs    # 보이는 것이 계산과 같은가, 144Hz에서도 고르게 움직이는가 (20초쯤). 뒤에 숫자를 주면 다른 순서
node tools/far-check.mjs        # 멀리서 난 소리, 소리의 한계, 안내 상자가 얼굴을 덮는가 (40초쯤)
node tools/guest-check.mjs      # 손님이 단추로 한 일이 방장의 세상에서도 그대로인가 (30초쯤)
node tools/midway-check.mjs     # 창을 열었거나 겨누던 중에 하루가 끝나거나 쓰러질 때 (30초쯤)
node tools/chest-check.mjs      # 보관 상자와 도감: F로 열기, 넣고 꺼내기, 닫히는 때, 창 크기, 뚜껑의 깜빡임 (20초쯤). 폴더를 주면 사진을 남긴다
node tools/crops-check.mjs show 0,1   # 작물: 모델과 깜빡임(계절), hand 마우스로 심고 거두기, load 400칸의 속도. 나눠서 나란히 돌린다
node tools/crop-sheet.mjs 폴더 plant 0  # 작물을 한 장에 늘어놓는다. plant, loot, dark(윤곽만)와 계절 0..3
node tools/season-check.mjs     # 계절과 날씨: 색, 얼음 두께, 번개, 시듦, 저장, 우편함, 깜빡임 (1분). 폴더를 주면 사진을 남긴다. monkey는 FARM=1 SKY=3,blizzard처럼 계절과 날씨를 정해 돌린다
node tools/farm-check.mjs       # 진짜 농장: 처음 모습, 치우기, 밭, 연못, 깜빡임, 옛 저장 (40초쯤). 다른 도구는 시험장(?yard)에서 돈다. monkey와 rooms는 FARM=1이면 농장에서
node tools/rooms-check.mjs      # 함께하기의 드문 상황: 네 명, 다섯째, 방이 둘, 오래 말이 없던 손님 (1분쯤)
node tools/monkey-check.mjs 7 45 room   # 아무렇게나 누르기: 씨앗, 초, room이면 손님으로. 여러 씨앗을 함께 돌린다
DICE=101 node tools/grip-check.mjs all   # 부품, 키, 체격, 자세를 아무렇게나 섞은 사람으로 잰다. 깜빡임은 SEED=1 node tools/flicker.mjs dice
LOOK=9 SIZE=1.06 node tools/grip-check.mjs   # 다른 차림(0~11)과 키(0.9~1.06)로 잰다
node tools/grip-check.mjs     # 손에 든 것이 제 몸과 땅을 뚫는가, 자세가 튀는가 (40초쯤). 뒤에 이름을 주면 그것만, all이면 모두 보인다
npx tsx tools/hair-check.ts        # 뒷머리, 앞머리, 옆머리의 모든 조합에서 살이 비치는 좁은 틈을 찾는다 (40초쯤). 이름을 주면 그 조합만. 머리를 고치면 돌린다
node tools/flicker.mjs hat extra   # 깜빡임. 이름을 주면 그 묶음만 (preset top hair scene wear extra hat new face held lock kin). 한꺼번에 돌리면 느리니 두세 묶음씩 나눈다
node tools/check.mjs    # 빌드한 시안의 단추를 모두 눌러 오류를 본다
npm run build           # 타입 검사와 빌드
```

- Blockbench는 처음 한 번 소스에서 빌드한다 (`.cache/blockbench`, 저장소에 올리지 않는다).
- 도구의 뿌리는 `RoastedBeer24/alles`의 브랜치 `claude/relaxed-goodall-6jwdj6`에서 가져왔다.

### 구조물과 불
- 탈 수 있는 구조물은 `src/render/farm.ts`의 `FIXED`에 재질과 튼튼함을 적으면 된다. 막는 모양은 모델에서 저절로 나온다.
- 그을림과 사라짐은 `Stand.char(번호, 그을림, 사라짐)`. 탄 것이 있을 때만 무거운 재질로 바뀐다.

### 남는 것, 액체
- `src/sim/stuff.ts`의 `LEAVE`에 부서지면, 타면 남는 것과 돌아오는 날을 적는다. 액체는 `LIQUIDS`.
- 액체의 움직임은 `src/sim/liquid.ts`(덩이끼리 밀고 당김), 그림은 `src/play/pools.ts`다. 덩이를 따로 그리지 않고 무게를 한 판에 더해 넘는 자리만 칠하므로 저절로 이어진다. 물을 더할 때는 `spill`만 부른다.
- 상황에 따라 고를 동작은 `World.offers`가 정한다. 화면은 이름과 그림만 붙인다.

### 더하는 법: 표에 한 줄
계산은 갈래별 파일로 나뉘고 `world.ts`가 모은다: `combat`(싸움), `elements`(불, 물, 번개, 얼음), `farm`(밭과 하루), `objects`(물건), `slime`, `work`(일). 종류는 표가 정하고, 코드에 이름을 적지 않는다.
- **물건**: `items.ts`의 `ITEM`에 한 줄 (이름, 값, 먹기, 굽기, 땔감, 씨앗, 주문 값)과 `loot-이름` 모델 하나. 바닥에 떨어진 것, 손에 든 것, 아이콘이 모두 이 모델에서 나온다 (`render/icons.ts`가 켤 때 찍는다). 찍는 각도를 바꾸려면 `panel.ts`의 `PHOTOS`. 물건이 아닌 표시(밀치기, 설정)는 `ui.ts`의 `DRAW`에 pixelfx로 그린다.
- **제작**: `src/sim/craft.ts`의 `RECIPES`에 한 줄 (재료, 자리, 시간). 놓는 물건이면 `ITEM`에 `place`, 종류의 성질은 `KINDS`, 부서지고 타면 남는 것은 `LEAVE`와 `BURN`. 만든 몸은 `made`가 참이고 아침에 돌아오지 않으며 따로 저장된다. 창과 툴팁, 비쳐 보이는 모습은 저절로 나온다.
- **그릇**: 모델은 속을 비우고, 수면의 높이와 너비는 `core.ts`의 `VESSEL`에 적는다. 무게는 `fillTo`로만 바꾼다.
- **작물**: `items.ts`의 `CROPS`에 한 줄 (자라는 날, 다시 열리는 날, 수확하는 동작과 때, 크기)과 `ITEM`에 작물과 씨앗. 작물 모델 하나면 싹에서 다 자란 모습까지 저절로 그린다 (`render/plants.ts`).
- **일**: `jobs.ts`의 `JOBS`에 한 줄 (이름, 동작, 시간, 결과가 나는 때, 다가설 거리, 결과). 언제 할 수 있는지는 `work.ts`의 `offers`. 동작은 `human/rig.ts`. 상태는 `p.job` 하나에만 둔다. 소리와 이펙트는 `main.ts`의 `jobDone`.
- **도구가 있어야 하는 일**: `JOBS`의 `needs`. 그것을 들고 있을 때만 고르는 판과 안내에 나온다. 저절로 꺼내 쓰지 않는다.
- **타는 빠르기**: `stuff.ts`의 `BURN`에 이름마다 붙기까지의 배수와 다 타는 시간.
- **고르는 일**: 재료를 골라야 하는 일은 `JOBS`에 `uses`(쓸 수 있는 물건)를 적는다. 그러면 창이 저절로 뜬다. 무엇이 되는지는 `station.ts`의 `RESULT`에 한 줄.
- **외형**: 부품 모델을 하나 더하고 `looks.ts`의 `SLOTS`에서 그 칸의 목록에 `이름:부르는 말`을 적는다. 꾸미는 창의 사진은 저절로 찍힌다 (`play/booth.ts`). 새 칸이나 색 채널을 더하면 `art/model/index.ts`의 `settleSlots`, `upgrade`(옛 저장), `tools/flicker.mjs`의 조합에도 더한다.
- **머리와 얼굴**: `hair.ts`의 `make` 하나에서 앞쪽 가닥(`clump`의 "F")은 `bang-`, 나머지는 `hair-`로 나뉜다. 눈썹, 입, 표식은 `body.ts`에 글자로 그린다. 표식은 앞머리보다 아래에 있어야 보인다.
- **조작과 설정**: `options.ts`의 `ACTIONS`에 한 줄이면 키 바꾸는 창에 나온다. 화면에 키 이름을 쓸 때는 글자로 적지 말고 `keyOf`를 쓴다.
- **도구**: `weapons.ts`의 `TOOLS` 끝에 한 줄. 재질마다의 보정은 `bite`, `bag.ts`의 `TOOLS`와 `WIELD`.
- 동작은 몸의 무게가 어디에 실리는지부터 정한다.
- 밭은 몸(`Body`)이 칸마다 하나씩 있고 비면 사라진 상태다. 땅 그림은 칸마다 따로 칠하되 이랑은 세계 자리로 정해져 이어진다 (`ground.ts`의 `soilAt`).
- 새 물건이나 규칙을 더하면 `tests/burn.test.ts`와 `tests/water-weight.test.ts`의 표에 걸리는지 본다.

- **올리기 전에 `node tools/deeds-check.mjs`를 돌린다.** 모든 동작을 진짜 화면에서 해 보고, 끝에는 1분 반을 아무 순서로 섞어 한다. 계산만은 `tests/chaos.test.ts`가 24번 섞어 본다.

### 함께하기
- 방장이 모두의 입력을 모아 순간마다 나누고, 저마다 같은 계산을 돌린다 (`src/play/net.ts`, `src/sim/sync.ts`). 그래서 `src/sim`에는 시계와 난수와 화면의 값을 들이지 않는다. `w.self`와 `w.me`는 화면만 쓴다.
- `World`에 새 상태를 더하면 `sync.ts`의 `FLAT`이나 `snapshot`에도 더한다. 빠뜨리면 `tests/sync.test.ts`가 어긋난다고 알려 준다.
- 화면의 사건은 `who`로 누구의 일인지 가린다. 다른 사람의 일이면 말과 흔들림은 저절로 막힌다 (`muted`).
- 올리기 전에 `node tools/together-check.mjs`를 돌린다. 두 창을 이어 15초를 마구 놀아 본다.
- 다른 기기와 이으려면 `Wire` 하나를 새로 만들면 된다.

### 하루와 툴바
- 빛깔은 `sky.ts`의 `KEYS`에 시각마다 한 줄. 빛을 셈하지 않는 재질은 `TINT`를 곱해야 밤에 혼자 밝지 않다.
- 앞의 것으로 할 수 있는 일은 `World.offers`. 첫째가 톡 눌렀을 때 하는 일이다.
- 저장을 바꾸면 `Save.v`를 올리고, 앞 판의 저장도 읽히게 한다 (`farm.ts`의 `load`, `saves.ts`의 `adopt`). 놓인 물건(`YARD`)의 수를 바꾸면 물건의 자리만 처음으로 돌아간다.

### 창과 화면
- 메인 화면, 멈춤, 저장, 꾸미기, 설정, 조작은 `menu.ts`. 놀이와는 `Host`로만 이야기한다. 창이 떠 있으면 `paused()`가 참이고 키를 받지 않는다.
- 새 세상은 `flow.ts`의 `build()`가 만든다. 화면에 새로 남기는 것이 생기면 여기서 걷어 낸다.
- 시험 도구는 `__play.begin()`으로 메인 화면을 건너뛴다.
- 저장은 세 칸과 자동 칸(1분마다, 창을 닫을 때)이다. 자동 저장은 손으로 저장한 칸을 건드리지 않는다.
- 도넛 판은 거의 비치게 두고, 가리킨 조각만 진하게 한다.
- 쓰러지는 나무는 `render/felling.ts`. 때는 `stuff.ts`의 `FALL`이 정하고 계산과 화면이 함께 쓴다.
- 도넛 판은 대상 둘레에 두르고 가운데를 비운다. 대상을 가리면 밀려날 자리가 보이지 않는다.
- 밀려날 자리(`World.foresee`)는 실제 움직임의 셈을 그림자에게 시켜 본다. 따로 식을 두지 않는다.

- 가방 창은 크기를 정해 두고, 가방(기본)과 만들기는 그 안의 탭이다. 새 탭도 같은 창에 넣고, 넘치는 것은 안에서 굴린다.

### 화면 틀과 아이콘
- `src/play/ui.ts`의 `DRAW`에 24칸 그림을 더하면 `icon("이름")`으로 쓴다. 1배(24)나 2배(48)로만 보인다.

## 깜빡임

`node tools/flicker.mjs` (먼저 빌드한다. 40초쯤)가 옷차림과 동작, 장면마다 잰다. "겹침"은 같은 깊이에서 다투는 픽셀, "떨림"은 가만히 서 있는데 바뀌었다 되돌아온 픽셀이다. 가장 심한 장면은 `records/flicker/`에 남는다.

막는 장치는 넷이고, 새 모델과 옷에는 저절로 걸린다.

1. 겹친 면: `src/art/model/settle.ts`가 뽑기 전에 찾아 그 면만 0.03단위씩 민다. 함께 입는 부품끼리도 견준다. **새 칸을 만들면 `index.ts`의 `settleSlots`에 넣는다.** 앞 칸의 부품을 고치면 뒤 칸도 달라지므로 전부 다시 뽑는다.
2. 옷 겹 사이의 그림자: 캐릭터는 제 몸의 그림자를 받지 않는다 (`actor.ts`의 `toon`에서 `selfless`). 장면의 해는 `SUN`을 따른다.
3. 멀리서 지글거리는 무늬: 줄인 그림을 미리 만든다 (`pixelTexture`). 텍스처의 면마다 여백을 두어 이웃 색이 섞이지 않는다.
4. 속에 묻힌 면의 모서리가 점점이 새는 것: 카메라와 나란한 면을 뒤로 보낸다 (`dropEdgeOn`). 모델의 재질은 모두 `toon`으로 만든다.

## 젤리 재질

- 이름이 `gel-`로 시작하는 부품은 비쳐 보이는 껍질로 그린다 (`src/render/gel.ts`). 속에 든 것은 따로 보통 부품으로 만들어 함께 입힌다: `wear(["slime", "gel-slime"])`.
- 깊이를 먼저 그리고 맨 앞 면만 한 번 섞는다. 그래서 블록을 겹쳐 지어도 속 면이 비치지 않는다.
- 무늬를 픽셀 칸에 맞출 때는 면보다 조금 안쪽에서 잰다. 면이 칸의 경계에 놓이면 점점이 지글거린다.
- 색이 다른 슬라임은 `GREEN` 같은 묶음을 하나 더 적으면 된다.

## 물건 놓기

- `src/render/place.ts`가 모델의 블록으로 실제 차지하는 자리를 잰다. 풀과 꽃은 빈자리에만 저절로 심긴다.
- 큰 물건은 `src/render/farm.ts`의 `set`에 자리를 적고, `node tools/check.mjs`로 겹침과 땅 어긋남을 본다.
- 걷기의 충돌도 이 자리를 쓴다.

## 머리 만들기

- `hair.ts`의 `base`로 머리통을 덮고 `clump`(끝이 좁아지는 가닥)를 겹친다. 관자놀이에 맨살이 보이면 안 된다.
- `npm run shot -- cut-`으로 앞, 옆, 뒤, 위 네 방향을 본다. 앞에서만 보고 넘기지 않는다.
- 챙 있는 모자를 쓰면 `hairCrown`과 `hairTop`을 숨긴다.

## 단위

16단위 = 게임의 한 칸 = 밭 한 칸. 텍스처는 1단위에 2픽셀이라 모델과 땅 모두 한 칸이 32픽셀이다. 캐릭터는 -Z, 물건은 +Z가 앞이다. 키는 약 1.8칸.

## 캐릭터의 구조

- 뼈대와 동작은 `src/art/model/human/rig.ts` 하나뿐이다. 모든 부품이 이것을 함께 쓴다. **뼈는 늘리기만 하고 옮기지 않는다.**
- 부품은 칸마다 하나: 얼굴(`body.ts`), 머리(`hair.ts`), 윗옷, 아래옷, 신발, 모자, 장신구, 도구(`wear.ts`). 정수리를 덮는 모자는 `looks.ts`의 `COVER`에도 적는다.
- 부품을 더하려면 해당 파일에 적고 `npm run model`로 뽑은 뒤 `src/looks.ts`의 목록에 한 줄 넣는다.
- 서 있는 자세는 `rig.ts`의 `stands`에 하나, `looks.ts`의 `POSES`에 한 줄. `POSE=이름 BUILD=1.1 node tools/grip-check.mjs`로 잰다.
- 머리 끝(`tip`)과 앞머리 한 가닥(`streak`)은 `hair.ts`의 `tint`가 뽑을 때 저절로 칠한다. 새 머리를 만들 때 따로 할 일은 없다.
- 등에 메는 것은 이름이 `extra-`로 시작하고 `model/index.ts`의 `BACK`에도 적는다 (목에 두르는 것과 함께 입어 서로 떼어 놓아야 한다).
- 색은 `src/art/dye.ts`의 채널(피부, 머리, 눈, 윗옷, 단, 아래옷, 신발, 장식)로 칠한다. `D.top`처럼 채널의 색띠를 쓰면 염색되고, `from("#...")`로 만든 색은 고정된다.
- 게임은 입은 부품을 뼈대 있는 메시 하나로 합친다 (`src/render/actor.ts`). 몇 겹을 입어도 몸과 외곽선 두 번만 그린다.
- 저장하고 주고받을 외형은 `Look` 하나다 (부품 이름과 색).
- 표정은 `faceOpen`, `faceBlink`, `faceSmile` 뼈를 켜고 끈다. 모자를 쓰면 `hairTop`을 숨긴다.

## 바람, 모자, 그릇을 더할 때
- 바람에 흔들리는 것: `src/render/actor.ts`의 `SWAY`에 이름과 [눕는 정도, 빠르기]를 적는다. 없으면 흔들리지 않는다.
- 새 모자: `src/render/fit.ts`의 `HATS`에 갈래(shell, cap, ring, perch)와 속의 크기를 적고 `tools/fit-shot.mjs`로 본다. 앞머리가 어울리지 않는 머리는 `src/looks.ts`의 `BARE`에 넣는다.
- 새 그릇: `KINDS`에 `cap`을 주면 붓기, 뜨기, 채우기, 씻기가 저절로 된다. `tests/vessel.test.ts`에 한 줄 더한다.
- 재질의 되튐과 끌림은 `NATURE`의 `bounce`, `grip`이다.
- 새 무기나 도구: `weapons.ts`에 `forge({ mass, … })`로 적는다. 시간과 스태미나는 롱소드(1.6kg)를 휘두를 때의 값으로 적고 무게에 따른 차이는 forge가 매긴다. 이어 하는 일의 휘두르기가 연격과 다르면 `work`에 둔다.

## 능력치와 기술에 쓰임을 더할 때
- 셈은 `src/sim/growth.ts`의 `mod(점수)`와 `levelOf(경험치)`로 한다. 체력과 스태미나의 끝은 100이 아니라 `maxHealth(p)`, `maxStamina(p)`다.
- 새 쓰임은 `STATS`나 `SKILLS`의 설명에도 적는다. 인물 탭과 능력 탭이 이 글을 그대로 보인다.
- 기술이 늘 자리에서 `this.gain(p, "farm", 몫)`을 부른다.
- 새 몬스터가 미끄러워 잡히지 않는다면 `KINDS`에 `slips: true`를 적는다. 적지 않으면 무게와 근력에 따라 저절로 들린다.

## 불을 더할 때
- `burning.push({ x, y, z, s, key, wide })`. 움직이는 것에 붙은 불은 꼭 `key`를 준다 (없으면 자리로 가려서, 움직일 때마다 새 불로 여긴다). `wide`가 크면 낮고 넓게, 작으면 가늘게 탄다.
- 수확하는 데 낫이 필요한 작물은 `CROPS`의 `sickle: true`다.

## 계절과 날씨를 더할 때
- 날씨가 하는 일은 `sim/season.ts`의 `skies`(1초에 열 번)와 `turn`(새벽)에 넣는다. 세기는 `force("rain", "storm")`처럼 묻는다. 새 상태는 `sync.ts`의 FLAT과 저장에 함께 적는다.
- 새 모델은 `render/season.ts`의 `coatOf`에서 무엇을 물들일지 정한다. 풀빛인 점만 바뀐다. 철에 사라지는 것은 `shrinks`에 넣는다 (그림자와 테두리도 함께 사라진다).
- 셰이더에 적는 색은 화면의 색보다 훨씬 어둡게 적는다 (빛이 곱해지기 전의 값이라 0.6이면 이미 흰 눈이다).

## 작물을 더할 때
1. `src/sim/crops.ts`의 ROWS에 한 줄: 이름, 갈래, 모양, 심는 곳, 날, 철, 특징, 레벨, 설명. 거두는 동작은 모양에서 온다.
2. `src/art/model/crops.ts`의 ART에 같은 이름으로 모습을 적는다. 부품은 `plant.ts`에 있다. 거두면 없어지는 열매는 `fruit` 뼈에, 겨울에 남는 가지는 `bough` 뼈에 놓는다.
3. `npx tsx tools/model.ts "crop-이름|loot-이름"`으로 뽑고 `npx vite build` 뒤 `crop-sheet.mjs`로 본다.
4. `npx vitest run tests/crops.test.ts`와 `crops-check.mjs`를 돌린다.
- 새 자리(bed)를 더하면 `farm.ts`의 `canSet`, `plants.ts`의 SEAT, `field.ts`의 `crops`를 함께 고친다.

## 물건을 담는 상자를 더할 때
- 든 것은 `Body.store`에 두고, 옮기는 것은 `Input.trade`에 `box`(몸의 번호)를 적어 보낸다. 화면에서 바로 고치면 함께하는 사람과 어긋난다.
- 새 상자는 `chest.ts`의 `opens`와 `craft.ts`의 `build`가 그 종류를 알아보게 한다. 여닫는 뚜껑은 모델에 뼈 `lid`를 두면 `field.ts`의 `raise`가 돌린다.
- 없어지는 길(부서짐, 탐, 가방에 넣기, 저장)마다 든 것이 어디로 가는지 정한다. `tests/chest.test.ts`가 수가 늘거나 줄지 않는지 센다.

## 나무와 재료를 더할 때 (43판)
- 새 나무는 `woods.ts`의 `WOODS`에 한 줄, `TREES`에 어느 나무가 그것인지, `things.ts`의 `TIMBER`에 빛깔을 적고 모델을 뽑는다. 통나무, 판자, 나무 물건이 모두 생긴다.
- 나무마다 따로 있어야 하는 물건은 `items.ts`의 `WOODEN`에 적고, 모델은 `inWoods`로 만든다. 화면은 `core.ts`의 `GRAINED`에 종류를 더한다.
- 아무것이나 되는 재료는 제작표에 태그(`"#trunk": 2`)로 적는다. 새 태그는 `TAGS`와 `TAG_NAMES`에 적는다.
- 농장의 붙박이를 넣거나 빼면 저장의 차례가 밀린다. 새 것은 `farm.ts`의 `late`처럼 맨 뒤에 두고, 빼는 것은 `rim.beyond`처럼 표시만 해서 `Farm.moved`에 남긴다.

## 무기 스킬을 더할 때 (59판)
- `sim/arts.ts`의 `ARTS`에 한 줄(이름, 끼울 장비, 배우는 레벨, 움직임), `rig.ts`에 스킬 이름과 같은 동작, `ui.ts`에 그림을 더하고 `npx tsx tools/model.ts '^body$'`로 뽑는다. 저장, 함께하기, 장비 탭, 단추는 저절로 따라온다.
- 동작에서 치는 때는 `from`과 `to`를 `time`으로 나눈 값에 맞춘다. 있는 동작의 때만 옮길 때는 `retime`을 쓴다.
- 띄우기(`up`), 끌어오기(`pull`), 땅 울리기(`slam`), 언 것 깨기(`crack`), 막기(`guard`), 여러 번 치기(`waves`)는 표에 적기만 하면 된다.
- NPC에게 배우는 스킬은 `level`을 비우고, 배울 때 `Player.taught`에 넣는다.
- `tools/grip-check.mjs`와 `tools/deeds-check.mjs`의 스킬 목록에도 더한다.

## 무기를 더할 때 (60판)
- 있는 분류의 새 무기는 `sim/weapons.ts`에 `make(이름, 분류, {...})` 한 줄과 `Arm`의 이름, `TOOLS`의 맨 뒤(번호가 입력과 저장에 쓰인다)에 더한다. 무게와 길이는 분류의 범위 안이어야 하고 `tests/breeds.test.ts`가 잰다.
- 화면은 `wear.ts`의 `held-…` 모델, `bag.ts`(`Tool`, `TOOLS`, `WIELD`), `ui.ts`의 그림, `panel.ts`의 `PHOTOS`에 더한다.
- 왼손에 드는 것은 뼈 `off`에 만든다(방패 `off-shield`, 활 `held-bow`). 활시위(`cordA`, `cordB`)와 메긴 화살(`nock`)은 `actor.ts`의 `string`이 당긴 만큼 움직인다.
- 걸으면서 하는 자세(막기, 당기기)는 동작이 아니라 `rig.ts`의 `SHIELDED`, `DRAWN`을 `me.over`로 덧댄다. 각도를 조금씩 바꿀 때는 `overName`을 적어야 매 장마다 처음부터 섞이지 않는다.
- 새 분류는 `BREEDS`에 한 줄과 `rig.ts`의 동작, `arts.ts`의 `fits`에 어느 스킬이 맞는지 적는다. 두 손 무기는 `hands: 2`로 적으면 서기, 걷기, 달리기가 두 손 자세(`idle-two`, `walk-two`, `run-two`)가 된다. 휘두르는 동작은 `toTwo`로 감싸 그 자세로 끝나게 한다.
- `tools/grip-check.mjs`(이름, 번호, 스킬), `tools/deeds-check.mjs`, `tools/flicker.mjs`의 목록에도 더한다.

## 주문을 더할 때 (62판)
- `sim/arts.ts`의 `ARTS`에 한 줄(`fits`는 촉매의 분류, `mana`, `spell: true`, `clip`), `sim/spells.ts`의 `CAST`에 하는 일, `ui.ts`에 그림, `field.ts`의 `HUE`에 빛깔을 적는다. 가리킨 자리에 내리는 것이면 `main.ts`의 `wide`에 너비도 적는다.
- `level`을 비우면 레벨로 배우지 않는다. 배울 때 `Player.taught`에 넣는다.
- 있는 규칙을 먼저 부른다: 불 `scald`, 냉기 `frost`, 번개 `zap`, 물 `drench`, 회복 `soothe`, 굳히기 `stagger`.
- 동작은 긴 지팡이 `wave2`(내밀기)와 `lift2`(들기), 손에 쥐는 것 `raise`, 하프 `strum`이다.
- 새 촉매는 손에서 위아래로 3칸을 넘지 않게 만든다. 크면 때릴 때 머리와 팔에 닿는다.

## 놀이 화면의 파일 (66판에 나눔)

`src/play/main.ts` 하나에 있던 것을 하는 일대로 나눴다. 고칠 때는 해당하는 파일만 연다.

| 파일 | 하는 일 |
|---|---|
| `core.ts` | 무대, 농장, 카메라, 가방, 조작처럼 모두가 쓰는 것. 다른 조각을 부르지 않는다. 여러 조각이 바꾸는 값은 `now`에 모은다 |
| `acts.ts` | 가리킨 것과 고르는 판, 살피기, 누른 것을 입력으로 옮기기(`read`) |
| `happen.ts` | 한 순간 나아가고(`tick`, `advance`), 사건을 소리와 이펙트로 옮기기 |
| `folk.ts` / `field.ts` | 사람 그리기 / 생물, 화살, 주문, 작물, 붙박이 그리기 |
| `panel.ts` / `flow.ts` / `room.ts` | 화면 위의 알림 / 저장, 시작, 함께하기, 창, 밤 / 꾸미는 방 |
| `main.ts` | 조각을 잇고, 장마다 그리고(`draw`), 시계를 돌린다 |

- 위에서 바로 실행되는 줄은 `core`의 것만 쓴다. 다른 조각의 것은 함수 안에서만 부른다. 그래야 서로 불러도 차례가 꼬이지 않는다.
- 다른 조각의 `let`은 읽기만 할 수 있다. 여럿이 바꿔야 하면 `now`로 옮긴다. 지금 다루는 사람은 `enact`로 바꾼다.
- 계산을 빠르게 고칠 때는 앞뒤로 같은 입력을 넣어 상태가 똑같은지 견준다.
