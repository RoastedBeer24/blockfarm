# 작업 요령

## 시험판 (play.html)

```
npm run dev                        # 개발 서버. /play.html이 게임, /는 그림 시안 보기
npm test                           # 계산 시험 (src/sim)
node tools/play-check.mjs          # 빌드한 시험판을 키보드, 마우스, 터치로 눌러 본다. 겹침과 깜빡임도 잰다
node tools/play-shot.mjs open      # 정해진 입력으로 돌리며 찍는다 (records/play)
```

- `src/sim/`은 순수한 계산이다. DOM, Three.js, 시계, `Math.random`을 쓰지 않는다. 1/60초씩 돈다. 나중에 방장이 이것을 돌린다.
- `src/play/`는 화면, 조작, 이펙트, 소리다. 계산이 남긴 `events`를 보고 이펙트와 소리를 낸다.
- 공격의 숫자는 `src/sim/weapons.ts`. 때리는 때(`from`, `to`)를 바꾸면 `rig.ts`의 동작도 맞춘다. 동작은 길이 1로 적고 계산의 진행에 맞춰 돌린다 (`Actor.drive`).
- 막는 자리는 모델의 블록에서 나온다 (`Walls`). 0.26칸보다 낮으면 걸어 오르고, 키(1.88칸)보다 높으면 밑으로 지나간다. 머리 높이까지 올라오는 것은 몸이 아니라 머리 굵기로 막는다. 나무의 잎은 막지 않는다.
- 헤치고 가는 것은 `farm.ts`의 `SOFT`에 둘레와 빠르기를 적는다. 사람 곁에서 눕는 것은 `actor.ts`의 `bend`가 한다.
- 물건의 성질(무게, 재질, 체력)은 `world.ts`의 `KINDS`, 재질의 규칙은 `matter.ts`의 `NATURE`에 한 줄씩 적는다. 불, 물, 무게를 물건마다 따로 짜지 않는다.
- 시험판에 물건을 놓는 자리는 `src/play/main.ts`의 `YARD`.

```
npm run model -- hair   # 이름에 hair가 들어간 모델을 Blockbench로 뽑는다 (빼면 전부, 30초쯤)
npm run shot -- hero    # 장면을 찍는다 (records/shots). SHOT_SCALE=2면 선명하게
node tools/check.mjs    # 빌드한 시안의 단추를 모두 눌러 오류를 본다
npm run build           # 타입 검사와 빌드
```

- Blockbench는 처음 한 번 소스에서 빌드한다 (`.cache/blockbench`, 저장소에 올리지 않는다).
- 도구의 뿌리는 `RoastedBeer24/alles`의 브랜치 `claude/relaxed-goodall-6jwdj6`에서 가져왔다.

### 붙박이와 불
- 탈 수 있는 붙박이는 `src/render/farm.ts`의 `FIXED`에 재질과 튼튼함을 적으면 된다. 막는 모양은 모델에서 저절로 나온다.
- 그을림과 사라짐은 `Stand.char(번호, 그을림, 사라짐)`. 탄 것이 있을 때만 무거운 재질로 바뀐다.

### 남는 것, 액체
- `src/sim/stuff.ts`의 `LEAVE`에 부서지면, 타면 남는 것과 돌아오는 날을 적는다. 액체는 `LIQUIDS`.
- 상황에 따라 고를 동작은 `World.offers`가 정한다. 화면은 이름과 그림만 붙인다.

### 더하는 법: 표에 한 줄
계산은 갈래별 파일로 나뉘고 `world.ts`가 모은다: `combat`(싸움), `elements`(불, 물, 번개, 얼음), `farm`(밭과 하루), `objects`(물건), `slime`, `work`(일). 종류는 표가 정하고, 코드에 이름을 적지 않는다.
- **물건**: `items.ts`의 `ITEM`에 한 줄 (이름, 값, 먹기, 굽기, 땔감, 씨앗, 주문 값). 그림은 `ui.ts`의 `DRAW`에, 모델은 `loot-이름`. 씨앗은 모델이 없어도 된다.
- **작물**: `items.ts`의 `CROPS`에 한 줄 (자라는 날, 다시 열리는 날, 거두는 동작과 때, 크기)과 `ITEM`에 작물과 씨앗. 작물 모델 하나면 싹에서 다 자란 모습까지 저절로 그린다 (`render/plants.ts`).
- **일**: `jobs.ts`의 `JOBS`에 한 줄 (이름, 동작, 시간, 결과가 나는 때, 다가설 거리, 결과). 언제 할 수 있는지는 `work.ts`의 `offers`. 동작은 `human/rig.ts`. 상태는 `p.job` 하나에만 둔다. 소리와 이펙트는 `main.ts`의 `jobDone`.
- **연장**: `weapons.ts`의 `TOOLS` 끝에 한 줄, `bag.ts`의 `TOOLS`와 `WIELD`.
- 동작은 몸의 무게가 어디에 실리는지부터 정한다.
- 밭은 몸(`Body`)이 칸마다 하나씩 있고 비면 사라진 상태다. 땅 그림은 칸마다 따로 칠하되 이랑은 세계 자리로 정해져 이어진다 (`ground.ts`의 `soilAt`).
- 새 물건이나 규칙을 더하면 `tests/burn.test.ts`와 `tests/water-weight.test.ts`의 표에 걸리는지 본다.

- **올리기 전에 `node tools/deeds-check.mjs`를 돌린다.** 모든 동작을 진짜 화면에서 해 보고, 끝에는 1분 반을 아무 순서로 섞어 한다. 계산만은 `tests/chaos.test.ts`가 24번 섞어 본다.

### 하루와 툴바
- 빛깔은 `sky.ts`의 `KEYS`에 시각마다 한 줄. 빛을 셈하지 않는 재질은 `TINT`를 곱해야 밤에 혼자 밝지 않다.
- 앞의 것으로 할 수 있는 일은 `World.offers`. 첫째가 톡 눌렀을 때 하는 일이다.
- 저장을 바꾸면 `Save.v`를 올린다.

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
- 부품은 칸마다 하나: 얼굴(`body.ts`), 머리(`hair.ts`), 윗옷, 아래옷, 신발, 모자, 도구(`wear.ts`).
- 부품을 더하려면 해당 파일에 적고 `npm run model`로 뽑은 뒤 `src/looks.ts`의 목록에 한 줄 넣는다.
- 색은 `src/art/dye.ts`의 채널(피부, 머리, 눈, 윗옷, 단, 아래옷, 신발, 장식)로 칠한다. `D.top`처럼 채널의 색띠를 쓰면 염색되고, `from("#...")`로 만든 색은 고정된다.
- 게임은 입은 부품을 뼈대 있는 메시 하나로 합친다 (`src/render/actor.ts`). 몇 겹을 입어도 몸과 외곽선 두 번만 그린다.
- 저장하고 주고받을 외형은 `Look` 하나다 (부품 이름과 색).
- 표정은 `faceOpen`, `faceBlink`, `faceSmile` 뼈를 켜고 끈다. 모자를 쓰면 `hairTop`을 숨긴다.
