// 모드 정의. 시간 기본값은 2026학년도 충남 제2차 시험 시행계획 공고 기준(GPT 리서치)이며 설정 화면에서 바꿀 수 있다.

export const MODES = {
  deep: {
    id: 'deep',
    title: '심층면접',
    desc: '구상형 1문항 · 즉답형 2문항',
    prepMin: 10,
    limitMin: 10,
    kind: 'interview',
    defaultPrepared: 3, // 구상형 답 개수
    defaultImmediate: 2 // 즉답형 문항 수
  },
  lesson: {
    id: 'lesson',
    title: '수업실연',
    desc: '구간별 조건 체크 · 발문 기록',
    prepMin: 15,
    limitMin: 15,
    kind: 'lesson',
    defaultSegs: ['intro', 'act1', 'act2', 'act3']
  },
  elesson: {
    id: 'elesson',
    title: '영어수업실연',
    desc: '활동 흐름과 필수 단계',
    prepMin: 10,
    limitMin: 5,
    kind: 'lesson',
    defaultSegs: ['act1', 'act2', 'act3']
  },
  einterview: {
    id: 'einterview',
    title: '영어면접',
    desc: '즉답형 · 시간 안에 답하기',
    prepMin: 0,
    limitMin: 5,
    kind: 'interview',
    defaultPrepared: 0,
    defaultImmediate: 2
  },
  ecombo: {
    id: 'ecombo',
    title: '영어 실전형',
    sub: '영어수업실연 + 영어면접',
    desc: '10분 안에 실연과 즉답을 이어서',
    prepMin: 10,
    limitMin: 10,
    kind: 'combo',
    defaultSegs: ['act1', 'act2', 'act3'],
    defaultImmediate: 2,
    lessonTargetMin: 5,
    interviewTargetMin: 5
  }
}

export const MODE_ORDER = ['deep', 'lesson', 'elesson', 'einterview', 'ecombo']

export const LESSON_SEGS = [
  { id: 'intro', label: '도입' },
  { id: 'act1', label: '활동1' },
  { id: 'act2', label: '활동2' },
  { id: 'act3', label: '활동3' },
  { id: 'wrap', label: '정리' }
]

export const segLabel = (id) => LESSON_SEGS.find((s) => s.id === id)?.label ?? id
