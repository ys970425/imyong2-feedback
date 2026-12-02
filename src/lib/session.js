import { MODES, LESSON_SEGS, segLabel } from '../data/modes.js'
import { DEFAULT_COUNTERS, COMMON_AXES, E_INTERVIEW_AXES, ELESSON_ACTIVITY_STEPS } from '../data/presets.js'
import { uid } from './store.js'

export function newSession(modeId, base = null) {
  const m = MODES[modeId]
  if (base) {
    // 같은 조건으로 다음 사람: 설정은 그대로, 체크·시간·메모는 비움
    return {
      ...base,
      id: uid(),
      name: '',
      createdAt: Date.now(),
      updatedAt: Date.now(),
      status: 'setup',
      conds: base.conds.map((c) => ({
        ...c,
        state: 'none',
        subs: c.subs.map((x) => ({ ...x, done: false }))
      })),
      events: [],
      memo: '',
      timer: emptyTimer()
    }
  }
  const s = {
    id: uid(),
    mode: modeId,
    name: '',
    createdAt: Date.now(),
    updatedAt: Date.now(),
    status: 'setup',
    dir: 'down',
    prepOn: m.prepMin > 0,
    prepMin: m.prepMin || 5,
    limitMin: m.limitMin,
    selectedSegs: m.defaultSegs ? [...m.defaultSegs] : [],
    prepared: m.defaultPrepared ?? 0,
    immediate: m.defaultImmediate ?? 0,
    conds: [],
    counters: [
      ...DEFAULT_COUNTERS[modeId].questions.map((label) => ({ id: uid(), label, kind: 'q' })),
      ...DEFAULT_COUNTERS[modeId].habits.map((label) => ({ id: uid(), label, kind: 'h' }))
    ],
    events: [],
    memo: '',
    info: { grade: '', students: '', equip: '' },
    timer: emptyTimer()
  }
  // 기본 조건
  if (modeId === 'deep') {
    for (const g of groupsOf(s)) {
      if (g.id === 'all') continue
      COMMON_AXES.forEach((t) => s.conds.push(cond(t, g.id, [], 'axis')))
    }
  }
  if (modeId === 'einterview' || modeId === 'ecombo') {
    for (const g of groupsOf(s)) {
      if (!g.id.startsWith('imm')) continue
      E_INTERVIEW_AXES.slice(0, 3).forEach((t) => s.conds.push(cond(t, g.id, [], 'axis')))
    }
  }
  if (modeId === 'elesson' || modeId === 'ecombo') {
    for (const sid of s.selectedSegs) {
      if (sid.startsWith('act')) s.conds.push(cond(`${segLabel(sid)} 필수 단계`, sid, ELESSON_ACTIVITY_STEPS, 'steps'))
    }
  }
  return s
}

export function emptyTimer() {
  return { phase: 'idle', prepStart: null, prepEnd: null, start: null, pausedAt: null, pausedTotal: 0, laps: [], end: null }
}

export function cond(text, group, subs = [], tag = '') {
  return {
    id: uid(),
    text,
    group,
    tag,
    state: 'none',
    subs: subs.map((t) => ({ id: uid(), text: t, done: false }))
  }
}

// 조건을 붙일 수 있는 묶음(구간·문항)
export function groupsOf(s) {
  const m = MODES[s.mode]
  const out = []
  if (m.kind === 'lesson' || m.kind === 'combo') {
    for (const seg of LESSON_SEGS) if (s.selectedSegs.includes(seg.id)) out.push({ id: seg.id, label: seg.label })
  }
  if (m.kind === 'interview') {
    if (s.prepared > 0) out.push({ id: 'prep', label: '구상형' })
    for (let i = 1; i <= s.immediate; i++) out.push({ id: `imm${i}`, label: s.mode === 'einterview' ? `질문 ${i}` : `즉답형 ${i}` })
  }
  if (m.kind === 'combo') {
    for (let i = 1; i <= s.immediate; i++) out.push({ id: `imm${i}`, label: `면접 ${i}` })
  }
  out.push({ id: 'all', label: '전체' })
  return out
}

export function groupLabel(s, gid) {
  return groupsOf(s).find((g) => g.id === gid)?.label ?? '기타'
}

// 시간 체크 구간(버튼 순서)
export function segsOf(s) {
  const m = MODES[s.mode]
  const out = []
  if (m.kind === 'lesson' || m.kind === 'combo') {
    for (const seg of LESSON_SEGS) if (s.selectedSegs.includes(seg.id)) out.push({ id: seg.id, label: seg.label, group: seg.id, part: 'lesson' })
  }
  if (m.kind === 'interview') {
    for (let i = 1; i <= s.prepared; i++) out.push({ id: `p${i}`, label: `구상형 ${i}번 답`, group: 'prep', part: 'interview' })
    for (let i = 1; i <= s.immediate; i++)
      out.push({ id: `i${i}`, label: s.mode === 'einterview' ? `질문 ${i}` : `즉답형 ${i}`, group: `imm${i}`, part: 'interview' })
  }
  if (m.kind === 'combo') {
    for (let i = 1; i <= s.immediate; i++) out.push({ id: `i${i}`, label: `면접 ${i}`, group: `imm${i}`, part: 'interview' })
  }
  return out
}

// 구간·문항 수가 바뀌었을 때: 없어진 묶음의 조건은 '전체'로 옮기고, 새 묶음에는 기본 항목을 넣는다
export function syncGroups(prev, next) {
  const before = new Set(groupsOf(prev).map((g) => g.id))
  const after = groupsOf(next)
  const afterIds = new Set(after.map((g) => g.id))
  let conds = next.conds
    .filter((c) => !(c.tag === 'axis' && !afterIds.has(c.group)) && !(c.tag === 'steps' && !afterIds.has(c.group)))
    .map((c) => (afterIds.has(c.group) ? c : { ...c, group: 'all' }))
  for (const g of after) {
    if (before.has(g.id) || g.id === 'all') continue
    if (next.mode === 'deep') COMMON_AXES.forEach((t) => conds.push(cond(t, g.id, [], 'axis')))
    if ((next.mode === 'einterview' || next.mode === 'ecombo') && g.id.startsWith('imm'))
      E_INTERVIEW_AXES.slice(0, 3).forEach((t) => conds.push(cond(t, g.id, [], 'axis')))
    if ((next.mode === 'elesson' || next.mode === 'ecombo') && g.id.startsWith('act'))
      conds.push(cond(`${segLabel(g.id)} 필수 단계`, g.id, ELESSON_ACTIVITY_STEPS, 'steps'))
  }
  return { ...next, conds }
}

// ---------- 타이머 ----------
export function mainElapsed(t, now) {
  if (!t.start) return 0
  const endAt = t.end ?? t.pausedAt ?? now
  return Math.max(0, endAt - t.start - t.pausedTotal)
}

export function prepElapsed(t, now) {
  if (!t.prepStart) return 0
  return Math.max(0, (t.prepEnd ?? now) - t.prepStart)
}

export function fmt(ms, { sign = false } = {}) {
  const neg = ms <= -1000
  const total = Math.floor(Math.abs(ms) / 1000)
  const m = Math.floor(total / 60)
  const sec = total % 60
  return `${neg ? '−' : sign ? '+' : ''}${m}:${String(sec).padStart(2, '0')}`
}

export function fmtKo(ms) {
  const total = Math.round(ms / 1000)
  const m = Math.floor(total / 60)
  const sec = total % 60
  if (m === 0) return `${sec}초`
  return sec ? `${m}분 ${sec}초` : `${m}분`
}

// 구간별 걸린 시간
export function segDurations(s) {
  const segs = segsOf(s)
  const t = s.timer
  const out = []
  let prev = 0
  t.laps.forEach((at, i) => {
    if (segs[i]) out.push({ ...segs[i], ms: at - prev })
    prev = at
  })
  if (t.end && t.laps.length < segs.length) {
    const total = mainElapsed(t, t.end)
    if (total - prev > 500) out.push({ ...segs[t.laps.length], ms: total - prev, partial: true })
  }
  return out
}

// ---------- 조건 상태 ----------
export function condState(c) {
  if (c.subs.length) {
    const n = c.subs.filter((x) => x.done).length
    if (n === 0) return 'none'
    return n === c.subs.length ? 'done' : 'part'
  }
  return c.state
}

export function condStats(s) {
  const st = { done: 0, part: 0, none: 0, total: s.conds.length }
  for (const c of s.conds) st[condState(c)]++
  st.rate = st.total ? Math.round(((st.done + st.part * 0.5) / st.total) * 100) : 0
  return st
}

// ---------- 붙여넣기 해석 ----------
const NUM_WORDS = { 한: 1, 두: 2, 세: 3, 네: 4, 다섯: 5 }

export function detectGroup(text, s) {
  const groups = groupsOf(s).map((g) => g.id)
  const m = text.match(/활동\s*([123])/)
  if (m && groups.includes(`act${m[1]}`)) return `act${m[1]}`
  if (/실연하시오|시연하시오/.test(text) && /\d+\s*분/.test(text)) return 'all'
  if (/도입|동기\s*유발|학습\s*문제|활동\s*안내|선수\s*학습/.test(text) && groups.includes('intro')) return 'intro'
  if (/정리|차시\s*예고|형성\s*평가/.test(text) && groups.includes('wrap')) return 'wrap'
  if (/구상형/.test(text) && groups.includes('prep')) return 'prep'
  const im = text.match(/즉답형?\s*([12])/)
  if (im && groups.includes(`imm${im[1]}`)) return `imm${im[1]}`
  return 'all'
}

// 문제지 글 → 조건 목록. 번호(1. 2) ① 등)로 나누고, 번호가 없으면 줄 단위로 나눈다.
export function parsePasted(raw) {
  const text = raw.replace(/\r/g, '').trim()
  if (!text) return []
  const marker = /(?:^|\n)\s*(?:\(?\d{1,2}[.)]|[①-⑳]|[-•·*])\s*/g
  let parts
  if ((text.match(marker) || []).length >= 2) {
    parts = text.split(marker)
  } else {
    parts = text.split(/\n+/)
  }
  return parts.map((p) => p.replace(/\s*\n\s*/g, ' ').replace(/\s{2,}/g, ' ').trim()).filter((p) => p.length > 1)
}

// 실연 범위·시간 감지 (예: "도입-전개(활동) 부분을 15분간 수업 실연하시오")
export function detectRange(lines) {
  for (const l of lines) {
    if (!/실연|시연/.test(l)) continue
    const min = l.match(/(\d{1,2})\s*분/)
    const segs = []
    if (/도입/.test(l)) segs.push('intro')
    if (/전개|활동/.test(l)) segs.push('act1', 'act2', 'act3')
    if (/정리/.test(l)) segs.push('wrap')
    if (segs.length) return { segs, min: min ? Number(min[1]) : null, line: l }
  }
  return null
}

// 실제로 언급된 활동 번호까지만 남긴다
export function trimActs(segs, lines) {
  const used = new Set()
  for (const l of lines) for (const m of l.matchAll(/활동\s*([123])/g)) used.add(Number(m[1]))
  if (!used.size) return segs
  const max = Math.max(...used)
  return segs.filter((id) => !id.startsWith('act') || Number(id.slice(3)) <= max)
}

// 면접 문항의 요구 개수 감지: "문제점 2가지와 ... 방안을 각각 한 가지씩" 등
const STOP = new Set(['각각', '구체적으로', '모두', '총', '최소', '적어도', '각', '하나씩', '서로', '다른'])
const PARTICLE = /(을|를|이|가|은|는|와|과|도)$/

export function detectCounts(text) {
  const out = []
  const re = /(\d|한|두|세|네|다섯)\s*가지/g
  for (const m of text.matchAll(re)) {
    const n = /\d/.test(m[1]) ? Number(m[1]) : NUM_WORDS[m[1]]
    const words = text.slice(Math.max(0, m.index - 40), m.index).trim().split(/[\s,.]+/).filter(Boolean)
    const picked = []
    for (let i = words.length - 1; i >= 0 && picked.length < 2; i--) {
      let w = words[i].replace(/[<>()「」'"]/g, '')
      if (!w || STOP.has(w)) {
        if (picked.length) break
        continue
      }
      if (picked.length) {
        // 앞말이 조사로 끝나면(예: 학생들의) 거기서 멈춘다
        if (/(의|에|에서|으로|로|을|를|이|가|은|는|와|과)$/.test(w) || w.length > 4) break
        picked.unshift(w)
      } else {
        picked.unshift(w.replace(PARTICLE, ''))
      }
    }
    if (!n) continue
    // "각각 한 가지씩"은 앞 요소마다 하나씩이라는 뜻
    const before = text.slice(Math.max(0, m.index - 8), m.index)
    const after = text.slice(m.index + m[0].length, m.index + m[0].length + 2)
    const each = /각각|각/.test(before) && /씩/.test(after) && out.length
    out.push({ label: picked.join(' ') || '요소', n: each ? n * out.at(-1).n : n })
    // "그 이유를 각각 말하시오"처럼 개수 없이 붙는 이유·근거
    const tail = text.slice(m.index + m[0].length, m.index + m[0].length + 30)
    const reason = tail.match(/(이유|근거)(를|와|과)?\s*각각/)
    if (reason) out.push({ label: reason[1], n: out.at(-1).n })
  }
  return out
}

export const STATE_LABEL = { done: '완료', part: '일부', none: '미이행' }
