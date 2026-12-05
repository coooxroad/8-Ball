# 보상 연출 효과음 — GPT 에셋 콘셉트 (12-05)

지금은 `web/audio.js`에서 합성한 소리(`line`, `count`, `bonus`, `total`, `rise`, `ring`)를 쓴다.
아래 소리는 녹음 질감이 필요해 합성만으로는 부족하다. 파일이 오면 `web/sound/`에 넣고 `SND.fx(file)`로 바꿔 끼운다.

## 모든 파일 공통

- 형식: WAV, 모노, 44.1 kHz, 최고 레벨 −1 dBFS.
- 시작: 앞에 무음 없이 바로 시작한다.
- 끝: 자연스럽게 사라지게 한다. 잘려서 '틱' 소리가 나면 안 된다.
- 금지: 음악, 목소리, 리버브 꼬리를 넣지 않는다. 마른 소리여야 게임 안에서 겹쳐 써도 지저분하지 않다.
- 톤: 당구장의 나무, 가죽, 황동 질감. 아케이드처럼 '삐용' 하는 전자음은 피한다.

## 1. `coin-one-1/2/3.wav` — 동전 한 닢이 지갑에 들어옴 (0.15초, 3가지)

동전 아이콘이 지갑에 하나씩 닿을 때마다 난다. 지금은 `SND.tap`을 쓴다.

> A single small brass coin dropping onto a small pile of coins in a leather pouch, close-miked, dry, 0.15 seconds, bright short clink with a soft leather thud underneath, no reverb. Make 3 slight variations in pitch and contact.

## 2. `stamp.wav` — 보너스 줄이 찍힘 (0.3초)

보너스 줄이 쾅 내려올 때 지금 합성한 '쿵' 소리 밑에 깐다.

> A heavy rubber stamp pressed hard onto thick paper on a solid wooden desk, close and dry, 0.3 seconds, a firm low thump with a tiny paper crackle, satisfying and weighty, no reverb.

## 3. `coin-pour.wav` — 합계가 지갑으로 쏟아짐 (0.9초)

합계가 지갑으로 날아갈 때 한 번 난다.

> A small handful of brass coins poured into a leather pouch, 0.9 seconds, starts with a quick cascade and settles with a few last clinks, close, dry, warm.

## 4. `forge-hit.wav` — 큐 강화 타격 (1.2초)

강화 연출의 타격 순간에 난다. 지금 합성한 `ring`을 이것으로 바꾼다.

> A single small hammer strike on a jeweler's anvil, followed by a bright clean metallic ring that decays over about 1 second, crisp attack, no echo, feels precious and rewarding rather than industrial.

## 5. `div-up.wav` — 단계 승급 (1.4초)

등급 링이 터질 때 난다. 지금은 `SND.good`을 돌려 쓴다.

> A short triumphant sting: two quick rising notes of warm muted brass with a soft bell shimmer on top, 1.4 seconds, celebratory but understated, like a classy billiards hall, no drums.

## 6. `div-down.wav` — 단계 강등 (0.8초)

등급이 내려갈 때 난다. 지금은 `SND.bad`를 돌려 쓴다.

> Two soft descending notes on a muted felt-hammer piano, 0.8 seconds, gentle and sympathetic, not mocking, dry.
