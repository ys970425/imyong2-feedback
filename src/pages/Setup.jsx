import { useMemo, useState } from 'react'
import { MODES, LESSON_SEGS } from '../data/modes.js'
import {
  LESSON_CONDITIONS,
  ELESSON_CONDITIONS,
  ELEMENT_TYPES,
  E_ELEMENT_TYPES,
  VIEWPOINTS,
  QUESTION_TYPES,
  HABITS,
  ENGLISH_TOPICS
} from '../data/presets.js'
import {
  cond,
  groupsOf,
  syncGroups,
  parsePasted,
  detectGroup,
  detectRange,
  trimActs,
  detectCounts,
  emptyTimer
} from '../lib/session.js'
import { useSession, uid } from '../lib/store.js'
import { TopBar, Footer, Stepper, Seg, Icon, Modal, toast } from '../components/ui.jsx'
import { go } from '../App.jsx'

const catOf = (gid) => (gid.startsWith('act') ? 'act' : gid)

export default function Setup({ id }) {
  const [s, update] = useSession(id)
  const [modal, setModal] = useState(null)
  if (!s) return <Missing />
  const m = MODES[s.mode]
  const groups = groupsOf(s)
  const isLessonish = m.kind === 'lesson' || m.kind === 'combo'
  const isInterviewish = m.kind === 'interview' || m.kind === 'combo'

  const set = (patch) =>
    update((cur) => {
      const next = { ...cur, ...patch }
      return syncGroups(cur, next)
    })

  const toggleSeg = (sid) => {
    const has = s.selectedSegs.includes(sid)
    if (has && s.selectedSegs.length === 1) return
    const sel = has ? s.selectedSegs.filter((x) => x !== sid) : [...s.selectedSegs, sid]
    set({ selectedSegs: LESSON_SEGS.map((x) => x.id).filter((x) => sel.includes(x)) })
  }

  const addConds = (list) => update((cur) => ({ ...cur, conds: [...cur.conds, ...list] }))
  const removeCond = (cid) => update((cur) => ({ ...cur, conds: cur.conds.filter((c) => c.id !== cid) }))
  const moveCond = (cid, group) => update((cur) => ({ ...cur, conds: cur.conds.map((c) => (c.id === cid ? { ...c, group } : c)) }))

  const start = () => {
    update((cur) => ({ ...cur, status: 'running', timer: cur.timer?.start || cur.timer?.prepStart ? cur.timer : emptyTimer() }))
    go(`/run/${s.id}`)
  }

  return (
    <div className="page">
      <TopBar title={`${m.title} 준비`} onBack={() => go('/')} />
      <main>
        <div className="wrap wrap-narrow setup-grid">
          {/* 기본 */}
          <div className="card">
            <div className="section">
              <div className="label">시연하는 사람</div>
              <input className="input" placeholder="이름 (예: 김수험)" value={s.name} maxLength={20} onChange={(e) => update({ name: e.target.value })} />
            </div>
            <div className="section">
              <div className="label">시간</div>
              <div className="setup-grid" style={{ gap: 14 }}>
                <div className="row-between">
                  <div className="row" style={{ gap: 10 }}>
                    <button className={`chip soft ${s.prepOn ? 'on' : ''}`} onClick={() => update({ prepOn: !s.prepOn })}>
                      {s.prepOn ? '✓ ' : ''}구상 시간도 재기
                    </button>
                  </div>
                  {s.prepOn && <Stepper value={s.prepMin} min={1} max={30} onChange={(v) => update({ prepMin: v })} suffix="분" />}
                </div>
                <div className="row-between">
                  <span>{m.kind === 'interview' ? '답변 시간' : m.kind === 'combo' ? '실연+면접 전체' : '실연 시간'}</span>
                  <Stepper value={s.limitMin} min={1} max={40} onChange={(v) => update({ limitMin: v })} suffix="분" />
                </div>
                <div className="row-between">
                  <span>시계 보기</span>
                  <Seg
                    value={s.dir}
                    onChange={(v) => update({ dir: v })}
                    options={[
                      { value: 'down', label: '남은 시간' },
                      { value: 'up', label: '0부터' }
                    ]}
                  />
                </div>
                {m.kind === 'combo' && (
                  <p className="muted" style={{ margin: 0 }}>
                    실연과 면접을 한 타이머로 이어서 잽니다. 목표는 실연 {m.lessonTargetMin}분 · 면접 {m.interviewTargetMin}분이고, 실연이 길어지면 면접 시간이 줄어요.
                  </p>
                )}
              </div>
            </div>
          </div>

          {/* 구간 */}
          <div className="card">
            {isLessonish && (
              <div className="section">
                <div className="label">
                  실연 구간 <span className="hint">문제에서 실연하라는 구간만 켜세요</span>
                </div>
                <div className="chips">
                  {LESSON_SEGS.map((x) => (
                    <button key={x.id} className={`chip ${s.selectedSegs.includes(x.id) ? 'on' : ''}`} onClick={() => toggleSeg(x.id)}>
                      {x.label}
                    </button>
                  ))}
                </div>
              </div>
            )}
            {isInterviewish && (
              <div className="section setup-grid" style={{ gap: 14 }}>
                <div className="label" style={{ margin: 0 }}>
                  {m.kind === 'combo' ? '면접' : '문항'} <span className="hint">답이 끝날 때마다 버튼을 눌러 시간을 나눠 기록해요</span>
                </div>
                {s.mode === 'deep' && (
                  <div className="row-between">
                    <span>구상형 답 개수</span>
                    <Stepper value={s.prepared} min={0} max={8} onChange={(v) => set({ prepared: v })} suffix="개" />
                  </div>
                )}
                <div className="row-between">
                  <span>{s.mode === 'deep' ? '즉답형 문항' : '질문 수'}</span>
                  <Stepper value={s.immediate} min={m.kind === 'combo' ? 1 : 0} max={4} onChange={(v) => set({ immediate: v })} suffix="개" />
                </div>
              </div>
            )}
          </div>

          {/* 조건 */}
          <div className="card">
            <div className="section">
              <div className="row-between" style={{ marginBottom: 12 }}>
                <div>
                  <div className="h2">체크할 조건</div>
                  <div className="muted">시연 중에 지금 구간의 조건이 맨 위로 올라와요.</div>
                </div>
              </div>
              <div className="row" style={{ gap: 8 }}>
                <button className="btn btn-sm btn-primary" onClick={() => setModal('paste')}>
                  <Icon name="paste" size={16} /> 문제 붙여넣기
                </button>
                {isInterviewish && (
                  <button className="btn btn-sm" onClick={() => setModal('element')}>
                    <Icon name="plus" size={16} /> 답변 요소 만들기
                  </button>
                )}
                <button className="btn btn-sm" onClick={() => setModal('custom')}>
                  <Icon name="plus" size={16} /> 직접 쓰기
                </button>
              </div>
              <PresetBox s={s} groups={groups} addConds={addConds} removeCond={removeCond} />
            </div>
            <div className="section">
              <CondList s={s} groups={groups} removeCond={removeCond} moveCond={moveCond} />
            </div>
          </div>

          {/* 학급 실태 */}
          {s.mode === 'lesson' && (
            <div className="card">
              <div className="section">
                <div className="label">
                  학급 실태 <span className="hint">선택 · 시연 화면 위에 작게 보여요</span>
                </div>
                <div className="grid-2">
                  <input className="input" placeholder="학년 (예: 1학년)" value={s.info.grade} onChange={(e) => update({ info: { ...s.info, grade: e.target.value } })} />
                  <input className="input" placeholder="학생 수 (예: 24명, 4모둠)" value={s.info.students} onChange={(e) => update({ info: { ...s.info, students: e.target.value } })} />
                </div>
                <input
                  className="input"
                  style={{ marginTop: 12 }}
                  placeholder="기자재 (예: 칠판, TV, 교과서)"
                  value={s.info.equip}
                  onChange={(e) => update({ info: { ...s.info, equip: e.target.value } })}
                />
              </div>
            </div>
          )}

          {/* 관찰 항목 */}
          <CounterSetup s={s} update={update} />

          <div className="sticky-bottom">
            <button className="btn btn-primary btn-lg btn-block" onClick={start}>
              <Icon name="play" size={16} /> 시작 화면으로
            </button>
          </div>
        </div>
      </main>
      <Footer />

      {modal === 'paste' && <PasteModal s={s} groups={groups} update={update} set={set} onClose={() => setModal(null)} />}
      {modal === 'element' && <ElementModal s={s} groups={groups} addConds={addConds} onClose={() => setModal(null)} />}
      {modal === 'custom' && <CustomModal groups={groups} addConds={addConds} onClose={() => setModal(null)} />}
    </div>
  )
}

function Missing() {
  return (
    <div className="page">
      <TopBar title="기록을 찾을 수 없어요" onBack={() => go('/')} />
      <main>
        <div className="wrap">
          <p className="muted">7일이 지나 지워졌거나 다른 기기에서 만든 기록이에요.</p>
          <button className="btn btn-primary" onClick={() => go('/')}>
            처음으로
          </button>
        </div>
      </main>
    </div>
  )
}
export { Missing }

function PresetBox({ s, groups, addConds, removeCond }) {
  const m = MODES[s.mode]
  const choices = groups
  const [gid, setGid] = useState(choices[0]?.id ?? 'all')
  const g = choices.find((x) => x.id === gid) ? gid : choices[0]?.id
  let items = []
  if (m.kind === 'interview' || (m.kind === 'combo' && g.startsWith('imm'))) {
    items = s.mode === 'deep' ? VIEWPOINTS : ['질문에 맞는 답변', '요구 개수 충족', '이유와 답변 연결', '교육적 타당성', '초등학생 수준 고려', '실행 가능한 방법', '개인 질문에 구체적 답변', '시간 안에 답변 완료']
    if (s.mode === 'deep' && g === 'all') items = ['답변 간 중복 없음', '질문에 직접 답변', '학생 존중', '실행 가능성']
  } else {
    const src = s.mode === 'lesson' ? LESSON_CONDITIONS : ELESSON_CONDITIONS
    items = src[catOf(g)] || []
  }
  const existing = new Map(s.conds.filter((c) => c.group === g).map((c) => [c.text, c.id]))
  return (
    <div className="preset-box">
      <div className="label" style={{ marginBottom: 8 }}>
        미리 준비한 조건 <span className="hint">눌러서 넣기 · 다시 누르면 빼기</span>
      </div>
      <div className="tabs" style={{ marginBottom: 12 }}>
        {choices.map((x) => (
          <button key={x.id} className={`chip soft ${x.id === g ? 'on' : ''}`} onClick={() => setGid(x.id)}>
            {x.label}
          </button>
        ))}
      </div>
      <div className="chips">
        {items.map((t) => {
          const cid = existing.get(t)
          return (
            <button key={t} className={`chip ${cid ? 'added' : 'add'}`} onClick={() => (cid ? removeCond(cid) : addConds([cond(t, g)]))}>
              {t}
            </button>
          )
        })}
      </div>
    </div>
  )
}

function CondList({ s, groups, removeCond, moveCond }) {
  if (!s.conds.length)
    return <p className="muted" style={{ margin: 0 }}>아직 조건이 없어요. 문제를 붙여넣거나 위에서 골라 넣으세요.</p>
  return (
    <div>
      {groups.map((g) => {
        const list = s.conds.filter((c) => c.group === g.id)
        if (!list.length) return null
        return (
          <div key={g.id}>
            <div className="group-title">
              {g.label} <span className="muted">{list.length}</span>
            </div>
            <div className="cond-list">
              {list.map((c) => (
                <div className="cond-edit" key={c.id}>
                  <div className="tx">
                    {c.text}
                    {c.subs.length > 0 && <div className="subs">{c.subs.map((x) => x.text).join(' · ')}</div>}
                  </div>
                  <select className="tag-select" value={c.group} onChange={(e) => moveCond(c.id, e.target.value)} aria-label="구간 바꾸기">
                    {groups.map((x) => (
                      <option key={x.id} value={x.id}>
                        {x.label}
                      </option>
                    ))}
                  </select>
                  <button className="x" onClick={() => removeCond(c.id)} aria-label="빼기">
                    <Icon name="x" size={16} />
                  </button>
                </div>
              ))}
            </div>
          </div>
        )
      })}
    </div>
  )
}

function PasteModal({ s, groups, update, set, onClose }) {
  const m = MODES[s.mode]
  const interviewOnly = m.kind === 'interview'
  const [text, setText] = useState('')
  const [target, setTarget] = useState(groups[0]?.id ?? 'all')
  const lines = useMemo(() => parsePasted(text), [text])
  const range = useMemo(() => (m.kind !== 'interview' ? detectRange(lines) : null), [lines, m.kind])
  const [useRange, setUseRange] = useState(true)
  const counts = useMemo(() => (interviewOnly || target.startsWith('imm') || target === 'prep' ? detectCounts(text) : []), [text, interviewOnly, target])

  const rangeSegs = range ? trimActs(range.segs, lines) : null
  // 범위를 적용했다고 가정한 상태로 구간 감지
  const probe = rangeSegs && useRange ? { ...s, selectedSegs: rangeSegs } : s
  const rows = lines.filter((l) => !(range && l === range.line)).map((l) => ({ text: l, group: interviewOnly ? target : detectGroup(l, probe) }))
  const [overrides, setOverrides] = useState({})
  const [skip, setSkip] = useState({})

  const apply = () => {
    if (rangeSegs && useRange) set({ selectedSegs: rangeSegs, ...(range.min ? { limitMin: range.min } : {}) })
    const add = []
    if (counts.length && (interviewOnly || target.startsWith('imm') || target === 'prep')) {
      for (const c of counts) for (let i = 1; i <= c.n; i++) add.push(cond(`${c.label} ${i}`, target, [], 'el'))
    } else {
      rows.forEach((r, i) => {
        if (skip[i]) return
        add.push(cond(r.text, overrides[i] ?? r.group))
      })
    }
    update((cur) => ({ ...cur, conds: [...cur.conds, ...add] }))
    toast(`${add.length}개를 넣었어요`)
    onClose()
  }

  const previewGroups = groupsOf(probe)
  const nAdd = counts.length ? counts.reduce((a, c) => a + c.n, 0) : rows.filter((_, i) => !skip[i]).length

  return (
    <Modal onClose={onClose}>
      <h3>문제 붙여넣기</h3>
      <p className="muted" style={{ marginTop: 0 }}>
        {interviewOnly
          ? '문항을 붙여넣으면 "2가지", "세 가지" 같은 말을 찾아 답변 요소 칸을 만들어요.'
          : '조건 목록을 붙여넣으면 번호마다 하나씩 나누고, "도입·활동1·정리" 같은 말로 구간을 붙여요.'}{' '}
        사진 속 글자는 아이패드 라이브 텍스트나 갤럭시·구글 렌즈로 복사할 수 있어요.
      </p>
      {(interviewOnly || m.kind === 'combo') && (
        <div className="tabs" style={{ margin: '10px 0' }}>
          {groups
            .filter((g) => (interviewOnly ? g.id !== 'all' : true))
            .map((g) => (
              <button key={g.id} className={`chip soft ${g.id === target ? 'on' : ''}`} onClick={() => setTarget(g.id)}>
                {g.label}
              </button>
            ))}
        </div>
      )}
      <textarea className="textarea" rows={7} autoFocus placeholder="여기에 붙여넣기" value={text} onChange={(e) => setText(e.target.value)} />

      {range && (
        <label className="banner" style={{ background: 'var(--accent-soft)', color: 'var(--accent)', cursor: 'pointer' }}>
          <input type="checkbox" checked={useRange} onChange={(e) => setUseRange(e.target.checked)} />
          실연 범위를 찾았어요: {rangeSegs.map((x) => LESSON_SEGS.find((y) => y.id === x)?.label).join(' · ')}
          {range.min ? ` · ${range.min}분` : ''} — 적용하기
        </label>
      )}

      {text.trim() && (
        <div style={{ marginTop: 14 }}>
          <div className="label">넣을 항목 미리보기</div>
          {counts.length ? (
            <div className="chips">
              {counts.map((c, i) => (
                <span key={i} className="chip added">
                  {c.label} × {c.n}
                </span>
              ))}
            </div>
          ) : (
            <div className="cond-list">
              {rows.map((r, i) => (
                <div className="cond-edit" key={i} style={{ opacity: skip[i] ? 0.4 : 1 }}>
                  <div className="tx">{r.text}</div>
                  <select className="tag-select" value={overrides[i] ?? r.group} onChange={(e) => setOverrides({ ...overrides, [i]: e.target.value })}>
                    {previewGroups.map((g) => (
                      <option key={g.id} value={g.id}>
                        {g.label}
                      </option>
                    ))}
                  </select>
                  <button className="x" onClick={() => setSkip({ ...skip, [i]: !skip[i] })} aria-label="빼기">
                    <Icon name={skip[i] ? 'plus' : 'x'} size={16} />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
      <div className="row" style={{ justifyContent: 'flex-end', marginTop: 16 }}>
        <button className="btn btn-ghost" onClick={onClose}>
          취소
        </button>
        <button className="btn btn-primary" onClick={apply} disabled={!nAdd && !(range && useRange)}>
          {nAdd}개 넣기
        </button>
      </div>
    </Modal>
  )
}

function ElementModal({ s, groups, addConds, onClose }) {
  const targets = groups.filter((g) => g.id === 'prep' || g.id.startsWith('imm'))
  const [target, setTarget] = useState(targets[0]?.id)
  const types = s.mode === 'deep' ? ELEMENT_TYPES : E_ELEMENT_TYPES
  const [a, setA] = useState(types[0])
  const [b, setB] = useState('')
  const [n, setN] = useState(2)
  const isEnglish = s.mode !== 'deep'

  const add = () => {
    const list = []
    for (let i = 1; i <= n; i++) {
      if (b) list.push(cond(`${a} ${i} · ${b} ${i}`, target, [`${a} ${i}`, `${b} ${i}`], 'el'))
      else list.push(cond(`${a} ${i}`, target, [], 'el'))
    }
    addConds(list)
    toast(`${list.length}칸을 만들었어요`)
  }

  return (
    <Modal onClose={onClose}>
      <h3>답변 요소 만들기</h3>
      <p className="muted" style={{ marginTop: 0 }}>
        예: "문제점 2가지와 각각의 해결 방안" → 문제점, 짝 요소 해결 방안, 2개
      </p>
      <div className="label" style={{ marginTop: 14 }}>
        어느 문항
      </div>
      <div className="tabs">
        {targets.map((g) => (
          <button key={g.id} className={`chip soft ${g.id === target ? 'on' : ''}`} onClick={() => setTarget(g.id)}>
            {g.label}
          </button>
        ))}
      </div>
      <div className="label" style={{ marginTop: 16 }}>
        요소
      </div>
      <div className="chips">
        {types.map((t) => (
          <button key={t} className={`chip ${t === a ? 'on' : ''}`} onClick={() => setA(t)}>
            {t}
          </button>
        ))}
      </div>
      <div className="label" style={{ marginTop: 16 }}>
        짝 요소 <span className="hint">"각각", "~에 따른"이 있을 때</span>
      </div>
      <div className="chips">
        <button className={`chip ${!b ? 'on' : ''}`} onClick={() => setB('')}>
          없음
        </button>
        {types
          .filter((t) => t !== a)
          .map((t) => (
            <button key={t} className={`chip ${t === b ? 'on' : ''}`} onClick={() => setB(t)}>
              {t}
            </button>
          ))}
      </div>
      <div className="row-between" style={{ marginTop: 16 }}>
        <span>개수</span>
        <Stepper value={n} min={1} max={5} onChange={setN} suffix="개" />
      </div>
      {isEnglish && (
        <details style={{ marginTop: 16 }}>
          <summary className="muted" style={{ cursor: 'pointer' }}>
            영어면접 기출 주제 보기
          </summary>
          <ul style={{ paddingLeft: 18, margin: '8px 0 0', fontSize: 14, color: 'var(--ink-2)' }}>
            {ENGLISH_TOPICS.map((t, i) => (
              <li key={i}>
                {t.year} · {t.type} · {t.text}
              </li>
            ))}
          </ul>
        </details>
      )}
      <div className="row" style={{ justifyContent: 'flex-end', marginTop: 18 }}>
        <button className="btn btn-ghost" onClick={onClose}>
          닫기
        </button>
        <button className="btn btn-primary" onClick={add} disabled={!target}>
          {n}칸 만들기
        </button>
      </div>
    </Modal>
  )
}

function CustomModal({ groups, addConds, onClose }) {
  const [text, setText] = useState('')
  const [g, setG] = useState(groups[0]?.id ?? 'all')
  const add = () => {
    const t = text.trim()
    if (!t) return
    addConds([cond(t, g)])
    setText('')
    toast('넣었어요')
  }
  return (
    <Modal onClose={onClose}>
      <h3>조건 직접 쓰기</h3>
      <div className="tabs" style={{ margin: '12px 0' }}>
        {groups.map((x) => (
          <button key={x.id} className={`chip soft ${x.id === g ? 'on' : ''}`} onClick={() => setG(x.id)}>
            {x.label}
          </button>
        ))}
      </div>
      <input
        className="input"
        autoFocus
        placeholder="예: 모둠 규칙을 학생과 함께 정한다"
        value={text}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => e.key === 'Enter' && !e.nativeEvent.isComposing && add()}
      />
      <div className="row" style={{ justifyContent: 'flex-end', marginTop: 16 }}>
        <button className="btn btn-ghost" onClick={onClose}>
          닫기
        </button>
        <button className="btn btn-primary" onClick={add} disabled={!text.trim()}>
          넣기
        </button>
      </div>
    </Modal>
  )
}

function CounterSetup({ s, update }) {
  const [tab, setTab] = useState('q')
  const [custom, setCustom] = useState('')
  const has = new Set(s.counters.map((c) => c.label))
  const toggle = (label, kind) => {
    if (has.has(label)) update((cur) => ({ ...cur, counters: cur.counters.filter((c) => c.label !== label) }))
    else update((cur) => ({ ...cur, counters: [...cur.counters, { id: uid(), label, kind }] }))
  }
  const addCustom = () => {
    const t = custom.trim()
    if (!t || has.has(t)) return
    update((cur) => ({ ...cur, counters: [...cur.counters, { id: uid(), label: t, kind: tab === 'q' ? 'q' : 'h' }] }))
    setCustom('')
  }
  return (
    <div className="card">
      <div className="section">
        <div className="h2">횟수 세기</div>
        <div className="muted" style={{ marginBottom: 12 }}>
          시연 중 누를 때마다 +1. 몇 번째 구간에서 나왔는지도 함께 남아요.
        </div>
        <div className="chips" style={{ marginBottom: 14 }}>
          {s.counters.length === 0 && <span className="muted">없음</span>}
          {s.counters.map((c) => (
            <span key={c.id} className="chip added" style={{ paddingRight: 6 }}>
              {c.label}
              <button className="x" style={{ width: 22, height: 22 }} onClick={() => toggle(c.label)} aria-label="빼기">
                <Icon name="x" size={13} />
              </button>
            </span>
          ))}
        </div>
        <Seg
          value={tab}
          onChange={setTab}
          options={[
            { value: 'q', label: '발문' },
            { value: 'h', label: '버릇' }
          ]}
        />
        <div className="chips" style={{ marginTop: 12 }}>
          {tab === 'q'
            ? QUESTION_TYPES.filter((q) => !has.has(q.label)).map((q) => (
                <button key={q.label} className="chip add" title={q.ex} onClick={() => toggle(q.label, 'q')}>
                  {q.label}
                </button>
              ))
            : Object.values(HABITS)
                .flat()
                .filter((h) => !has.has(h))
                .map((h) => (
                  <button key={h} className="chip add" onClick={() => toggle(h, 'h')}>
                    {h}
                  </button>
                ))}
        </div>
        <div className="row" style={{ marginTop: 12, flexWrap: 'nowrap' }}>
          <input
            className="input"
            placeholder={tab === 'q' ? '다른 발문 직접 쓰기' : '다른 버릇 직접 쓰기'}
            value={custom}
            onChange={(e) => setCustom(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && !e.nativeEvent.isComposing && addCustom()}
          />
          <button className="btn" onClick={addCustom} disabled={!custom.trim()}>
            넣기
          </button>
        </div>
      </div>
    </div>
  )
}
