# 작업 요령

```
npm run model -- hair   # 이름에 hair가 들어간 모델을 Blockbench로 뽑는다 (빼면 전부, 30초쯤)
npm run shot -- hero    # 장면을 찍는다 (records/shots). SHOT_SCALE=2면 선명하게
node tools/check.mjs    # 빌드한 시안의 단추를 모두 눌러 오류를 본다
npm run build           # 타입 검사와 빌드
```

- Blockbench는 처음 한 번 소스에서 빌드한다 (`.cache/blockbench`, 저장소에 올리지 않는다).
- 도구의 뿌리는 `RoastedBeer24/alles`의 브랜치 `claude/relaxed-goodall-6jwdj6`에서 가져왔다.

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
