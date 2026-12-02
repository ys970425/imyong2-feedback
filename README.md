# 임용고시 2차 피드백

충남 초등 임용 2차 스터디에서 평가자가 쓰는 조건 체크·시간 기록 앱입니다.

- 주소: https://ys970425.github.io/imyong2-feedback/
- 모드: 심층면접, 수업실연, 영어수업실연, 영어면접, 영어 실전형(영어수업실연+영어면접 10분)
- 기록은 각 기기 브라우저에만 저장되고 7일 뒤 지워집니다. 서버와 로그인이 없습니다.
- 결과는 이미지(공유) 또는 PDF로 저장합니다.

## 수정과 배포

`main` 브랜치에 올리면 GitHub Actions가 빌드해서 GitHub Pages에 자동으로 배포합니다.

```
npm install
npm run dev     # 내 컴퓨터에서 미리 보기
npm run build   # 배포용 빌드
```

- 미리 준비한 조건·발문·버릇 목록: `src/data/presets.js`
- 모드별 기본 시간: `src/data/modes.js` (2026학년도 충남 시행계획 공고 기준, 앱에서 바꿀 수 있음)

made by 산쌤
