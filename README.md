# RandomHub

`index.html`을 열어 게임을 시작할 수 있습니다. 웹 서버로 제공해도 됩니다.

- `js/` — 게임 코드와 생성된 모델·효과음 데이터
- `css/` — 화면 스타일
- `assets/` — 게임에서 사용하는 이미지와 음악
- `source/` — 모델과 효과음 제작에 사용한 원본 파일
- `tools/` — 원본에서 게임 데이터를 생성하는 도구
- `tests/` — 경주 로직 테스트

경주 테스트는 `node --test`로 실행합니다. 원본을 수정한 뒤에는 프로젝트 폴더에서 `node tools/build-race.cjs`와 `node tools/build-clips.cjs`로 데이터를 다시 생성할 수 있습니다.
