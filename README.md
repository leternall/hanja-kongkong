# 한자 콩콩
교재 〈한자가 어휘력이다 1단계〉 순서로 하루 한 과씩 복습하는 웹앱. 설치·빌드 없이 파일 그대로 돌아간다.
- 내용 추가: `data.js`의 `HANJA`와 `DAYS`만 고친다. `book`과 `extra` 단어 수는 같게 둔다(교재 50% / 교재 밖 50%). 교재 문장·그림은 옮기지 않는다.
- 문제 규칙·난이도: `logic.js`의 `LEVELS`. 화면: `app.js`, `style.css`.
- 검사: `npm test`. 내 PC에서 보기: `python -m http.server 8770` 후 `http://localhost:8770`.
- 기록은 기기 안(localStorage)에만 저장된다.
- 목소리: `voice.js`가 화면 글자를 말하듯 읽을 문장으로 바꾸고, `tools/make_voice.py`가 녹음해 `voice/`에 묶는다. 내용을 고치면 `make`, `pack` 순서로 다시 돌린다(새 문장만 녹음). `tools/check_voice.py`로 받아쓰기 검사를 한다. 음성은 AI 모델 Supertonic 3로 만들었다.
