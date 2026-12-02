import { useEffect, useRef, useState } from 'react'
import { MODES } from '../data/modes.js'
import { groupsOf, segsOf, mainElapsed, prepElapsed, fmt, condState } from '../lib/session.js'
import { useSession, useNow } from '../lib/store.js'
import { TopBar, Footer, Icon, Modal } from '../components/ui.jsx'
import { Missing } from './Setup.jsx'
import { go } from '../App.jsx'

// 타이머가 도는 동안 화면이 꺼지지 않게 한다
function useWakeLock(active) {
  useEffect(() => {
    if (!active || !('wakeLock' in navigator)) return
    let lock = null
    let dead = false
    const req = async () => {
      try {
        lock = await navigator.wakeLock.request('screen')
      } catch {
        /* 지원 안 하는 기기 */
      }
    }
    const onVis = () => document.visibilityState === 'visible' && !dead && req()
    req()
    document.addEventListener('visibilitychange', onVis)
    return () => {
      dead = true
      document.removeEventListener('visibilitychange', onVis)
      lock?.release?.().catch(() => {})
    }
  }, [active])
}

export default function Run({ id }) {
  const [s, update] = useSession(id)
  const t = s?.timer
  const live = !!t && (t.phase === 'prep' || (t.phase === 'main' && !t.pausedAt))
  const now = useNow(live)
  useWakeLock(live)
  const [confirmEnd, setConfirmEnd] = useState(false)
  const memoRef = useRef(null)

  if (!s) return <Missing />
  const m = MODES[s.mode]
  const segs = segsOf(s)
  const limit = s.limitMin * 60000
  const el = mainElapsed(t, now)
  const idx = Math.min(t.laps.length, segs.length - 1)
  const cur = segs[idx]
  const next = segs[t.laps.length + 1]
  const lastLap = t.laps.at(-1) ?? 0
  const curGroup = cur?.group

  // ----- 타이머 조작 -----
  const setTimer = (fn) => update((c) => ({ ...c, timer: fn(c.timer, Date.now()) }))
  const startPrep = () => setTimer((x, n) => ({ ...x, phase: 'prep', prepStart: n }))
  const startMain = () => setTimer((x, n) => ({ ...x, phase: 'main', prepEnd: x.prepStart ? x.prepEnd ?? n : null, start: n, pausedAt: null, pausedTotal: 0, laps: [] }))
  const lap = () => {
    if (!segs.length) return finish()
    const n = Date.now()
    update((c) => {
      const x = c.timer
      const at = mainElapsed(x, n)
      const laps = [...x.laps, at]
      if (laps.length >= segs.length) {
        return { ...c, status: 'done', timer: { ...x, laps, end: x.pausedAt ?? n, phase: 'done' } }
      }
      return { ...c, timer: { ...x, laps } }
    })
    if (t.laps.length + 1 >= segs.length) go(`/result/${s.id}`)
  }
  const undo = () => setTimer((x) => ({ ...x, laps: x.laps.slice(0, -1) }))
  const pause = () => setTimer((x, n) => (x.pausedAt ? { ...x, pausedTotal: x.pausedTotal + (n - x.pausedAt), pausedAt: null } : { ...x, pausedAt: n }))
  const finish = () => {
    const n = Date.now()
    update((c) => ({ ...c, status: 'done', timer: { ...c.timer, end: c.timer.pausedAt ?? n, prepEnd: c.timer.prepEnd ?? (c.timer.prepStart ? n : null), phase: 'done' } }))
    go(`/result/${s.id}`)
  }

  // ----- 조건·카운터 -----
  const toggle = (cid, to) =>
    update((c) => ({ ...c, conds: c.conds.map((x) => (x.id === cid ? { ...x, state: x.state === to ? 'none' : to } : x)) }))
  const toggleSub = (cid, sid) =>
    update((c) => ({
      ...c,
      conds: c.conds.map((x) => (x.id === cid ? { ...x, subs: x.subs.map((y) => (y.id === sid ? { ...y, done: !y.done } : y)) } : x))
    }))
  const segNow = t.phase === 'main' ? cur?.id : t.phase === 'prep' ? 'prep-time' : null
  const bump = (cid) => update((c) => ({ ...c, events: [...c.events, { cid, t: mainElapsed(c.timer, Date.now()), seg: segNow }] }))
  const unbump = (cid) =>
    update((c) => {
      const i = c.events.map((e) => e.cid).lastIndexOf(cid)
      if (i < 0) return c
      return { ...c, events: c.events.filter((_, j) => j !== i) }
    })
  const stamp = () => {
    const tag = t.phase === 'main' ? `[${cur?.label ?? ''} ${fmt(el)}] ` : ''
    update((c) => ({ ...c, memo: (c.memo ? c.memo.replace(/\s*$/, '\n') : '') + tag }))
    setTimeout(() => {
      const ta = memoRef.current
      if (ta) {
        ta.focus()
        ta.selectionStart = ta.selectionEnd = ta.value.length
      }
    }, 0)
  }

  // ----- 표시 -----
  let clock = '0:00'
  let over = false
  let phaseText = '시작 전'
  let sub = ''
  if (t.phase === 'idle') {
    clock = fmt(s.dir === 'down' ? limit : 0)
    phaseText = '시작 전'
    sub = s.prepOn ? `구상 ${s.prepMin}분 → ${m.kind === 'interview' ? '답변' : '실연'} ${s.limitMin}분` : `${s.limitMin}분`
  } else if (t.phase === 'prep') {
    const pe = prepElapsed(t, now)
    const pl = s.prepMin * 60000
    over = pe > pl
    clock = s.dir === 'down' ? (over ? fmt(pe - pl, { sign: true }) : fmt(pl - pe)) : fmt(pe)
    phaseText = '구상 중'
    sub = over ? '구상 시간이 지났어요' : `구상 ${s.prepMin}분`
  } else if (t.phase === 'done') {
    clock = fmt(el)
    over = el > limit
    phaseText = '끝남'
    sub = '체크를 고친 뒤 결과를 다시 보세요'
  } else {
    over = el > limit
    clock = s.dir === 'down' ? (over ? fmt(el - limit, { sign: true }) : fmt(limit - el)) : fmt(el)
    phaseText = t.pausedAt ? '일시정지' : over ? '시간 초과' : m.kind === 'interview' ? '답변 중' : '실연 중'
    if (segs.length) sub = `${cur.label} · ${fmt(el - lastLap)}`
    if (m.kind === 'combo') {
      const lessonEnd = (() => {
        const li = segs.findIndex((x) => x.part === 'interview')
        return li > 0 && t.laps.length >= li ? t.laps[li - 1] : null
      })()
      sub += lessonEnd == null ? ` · 실연 목표 ${m.lessonTargetMin}:00` : ` · 실연 ${fmt(lessonEnd)} 걸림`
    }
  }

  // 진행 막대: 제한 시간 기준
  const bars = []
  if (t.phase === 'main') {
    let prev = 0
    const denom = Math.max(limit, el)
    t.laps.forEach((at, i) => {
      bars.push({ w: ((at - prev) / denom) * 100, c: i % 2 ? 'var(--accent-mid)' : 'var(--accent)' })
      prev = at
    })
    bars.push({ w: ((el - prev) / denom) * 100, c: over ? 'var(--over)' : 'var(--ink-3)' })
  }

  // 조건 정렬: 지금 구간 → 전체 → 나머지
  const groups = groupsOf(s)
  const nowList = s.conds.filter((c) => c.group === curGroup)
  const allList = s.conds.filter((c) => c.group === 'all')
  const rest = groups.filter((g) => g.id !== curGroup && g.id !== 'all')
  const doneN = s.conds.filter((c) => condState(c) === 'done').length
  const countOf = (cid) => s.events.filter((e) => e.cid === cid).length

  const infoBits = [s.info?.grade, s.info?.students, s.info?.equip].filter(Boolean)

  return (
    <div className="page">
      <TopBar
        title={`${s.name || '이름 없음'} · ${m.title}`}
        onBack={() => go(t.phase === 'idle' ? `/setup/${s.id}` : '/')}
        right={
          t.phase === 'idle' || t.phase === 'done' ? null : (
            <button className="btn btn-sm" onClick={() => setConfirmEnd(true)}>
              마치기
            </button>
          )
        }
      />
      <main className="run-main">
        <div className="wrap run">
          <div className="run-left">
            {infoBits.length > 0 && (
              <div className="card info-card">
                {s.info.grade && (
                  <span>
                    학년 <b>{s.info.grade}</b>
                  </span>
                )}
                {s.info.students && (
                  <span>
                    학생 <b>{s.info.students}</b>
                  </span>
                )}
                {s.info.equip && (
                  <span>
                    기자재 <b>{s.info.equip}</b>
                  </span>
                )}
              </div>
            )}
            <div className="card timer-card">
              <div className="clock-row">
                <div>
                  <div className="phase">
                    <span className={`dot ${live ? 'live' : t.pausedAt ? 'paused' : ''}`} />
                    {phaseText}
                  </div>
                  <div className={`clock num ${over ? 'over' : ''}`}>{clock}</div>
                </div>
                <div className="clock-sub num">{sub}</div>
              </div>
              {t.phase === 'main' && (
                <div className="progress">
                  {bars.map((b, i) => (
                    <i key={i} style={{ width: `${b.w}%`, background: b.c }} />
                  ))}
                </div>
              )}

              {t.phase === 'idle' && (
                <div className="setup-grid" style={{ gap: 8, marginTop: 16 }}>
                  {s.prepOn && (
                    <button className="lap-btn" onClick={startPrep}>
                      구상 시작<small>{s.prepMin}분</small>
                    </button>
                  )}
                  <button className={s.prepOn ? 'btn btn-lg btn-block' : 'lap-btn'} onClick={startMain}>
                    {s.prepOn ? '구상 건너뛰고 바로 시작' : m.kind === 'interview' ? '답변 시작' : '실연 시작'}
                  </button>
                </div>
              )}
              {t.phase === 'done' && (
                <button className="lap-btn finish" style={{ marginTop: 16 }} onClick={() => go(`/result/${s.id}`)}>
                  결과 보기
                </button>
              )}
              {t.phase === 'prep' && (
                <button className="lap-btn" style={{ marginTop: 16 }} onClick={startMain}>
                  {m.kind === 'interview' ? '답변 시작' : '실연 시작'}
                  <small>구상 끝</small>
                </button>
              )}
              {t.phase === 'main' && (
                <>
                  {segs.length > 0 && <div className="current-seg">지금: {cur.label}</div>}
                  <button className={`lap-btn ${!next ? 'finish' : ''}`} onClick={lap}>
                    {segs.length ? `${cur.label} 끝` : '마치기'}
                    {segs.length > 0 && <small>{next ? `다음: ${next.label}` : '누르면 결과로'}</small>}
                  </button>
                  <div className="ctrl">
                    <button className="btn" onClick={undo} disabled={!t.laps.length}>
                      <Icon name="undo" size={17} /> 되돌리기
                    </button>
                    <button className="btn" onClick={pause}>
                      <Icon name={t.pausedAt ? 'play' : 'pause'} size={15} /> {t.pausedAt ? '계속' : '멈춤'}
                    </button>
                  </div>
                  {t.laps.length > 0 && (
                    <div className="laps num">
                      {t.laps.map((at, i) => (
                        <div className="lap" key={i}>
                          <span className="n">{segs[i]?.label}</span>
                          <span>{fmt(at - (t.laps[i - 1] ?? 0))}</span>
                        </div>
                      ))}
                      <div className="lap cur">
                        <span className="n">{cur?.label}</span>
                        <span>{fmt(el - lastLap)}</span>
                      </div>
                    </div>
                  )}
                </>
              )}
            </div>
          </div>

          <div className="run-right">
            <div className="card panel">
              <div className="panel-head">
                <h3>조건 체크</h3>
                <span className="score num">
                  {doneN} / {s.conds.length}
                </span>
              </div>
              {s.conds.length === 0 && <p className="muted">설정에서 조건을 넣으면 여기에 나와요.</p>}
              {nowList.length > 0 && (
                <>
                  <div className="now-label">
                    <span className="dot live" style={{ width: 6, height: 6 }} />
                    지금 · {groups.find((g) => g.id === curGroup)?.label}
                  </div>
                  {nowList.map((c) => (
                    <Check key={c.id} c={c} toggle={toggle} toggleSub={toggleSub} />
                  ))}
                </>
              )}
              {allList.length > 0 && (
                <>
                  <div className="dim-label">전체</div>
                  {allList.map((c) => (
                    <Check key={c.id} c={c} toggle={toggle} toggleSub={toggleSub} />
                  ))}
                </>
              )}
              {rest.map((g) => {
                const list = s.conds.filter((c) => c.group === g.id)
                if (!list.length) return null
                return (
                  <div key={g.id}>
                    <div className="dim-label">{g.label}</div>
                    {list.map((c) => (
                      <Check key={c.id} c={c} toggle={toggle} toggleSub={toggleSub} />
                    ))}
                  </div>
                )
              })}
            </div>

            {s.counters.length > 0 && (
              <div className="card panel">
                <div className="panel-head">
                  <h3>횟수</h3>
                  <span className="score">누를 때마다 +1</span>
                </div>
                <div className="counters">
                  {s.counters.map((c) => (
                    <Counter key={c.id} c={c} n={countOf(c.id)} onPlus={() => bump(c.id)} onMinus={() => unbump(c.id)} />
                  ))}
                </div>
              </div>
            )}

            <div className="card panel">
              <div className="panel-head">
                <h3>메모</h3>
                <button className="btn btn-sm" onClick={stamp} disabled={t.phase !== 'main'}>
                  지금 시각 넣기
                </button>
              </div>
              <textarea
                ref={memoRef}
                className="textarea"
                rows={5}
                placeholder="잘한 점, 고칠 점, 인상적인 발문 등"
                value={s.memo}
                onChange={(e) => update({ memo: e.target.value })}
              />
            </div>
          </div>
        </div>
      </main>
      <Footer />
      {confirmEnd && (
        <Modal onClose={() => setConfirmEnd(false)}>
          <h3>여기서 마칠까요?</h3>
          <p className="muted">지금까지 기록으로 결과를 만들어요. 남은 구간은 기록되지 않아요.</p>
          <div className="row" style={{ justifyContent: 'flex-end', marginTop: 16 }}>
            <button className="btn btn-ghost" onClick={() => setConfirmEnd(false)}>
              계속하기
            </button>
            <button className="btn btn-primary" onClick={finish}>
              마치고 결과 보기
            </button>
          </div>
        </Modal>
      )}
    </div>
  )
}

function Check({ c, toggle, toggleSub }) {
  const st = condState(c)
  const hasSubs = c.subs.length > 0
  return (
    <div className={`check ${st}`} role="group">
      <button
        className="box"
        onClick={() => (hasSubs ? c.subs.forEach((x) => (st === 'done' ? true : !x.done) && toggleSub(c.id, x.id)) : toggle(c.id, 'done'))}
        aria-label="완료"
      >
        {st === 'done' && <Icon name="check" size={16} stroke={3} />}
        {st === 'part' && <span style={{ fontWeight: 800, fontSize: 14 }}>–</span>}
      </button>
      <div className="body" onClick={() => !hasSubs && toggle(c.id, 'done')} style={{ cursor: hasSubs ? 'default' : 'pointer' }}>
        <div className="tx">{c.text}</div>
        {hasSubs && (
          <div className="subs-row">
            {c.subs.map((x) => (
              <button
                key={x.id}
                className={`sub ${x.done ? 'on' : ''}`}
                onClick={(e) => {
                  e.stopPropagation()
                  toggleSub(c.id, x.id)
                }}
              >
                {x.text}
              </button>
            ))}
          </div>
        )}
      </div>
      {!hasSubs && (
        <button className={`part-btn ${st === 'part' ? 'on' : ''}`} onClick={() => toggle(c.id, 'part')}>
          일부
        </button>
      )}
    </div>
  )
}

function Counter({ c, n, onPlus, onMinus }) {
  const [k, setK] = useState(0)
  return (
    <div className={`counter ${c.kind}`}>
      <button
        className="plus"
        onClick={() => {
          onPlus()
          setK((v) => v + 1)
        }}
      >
        <span className="nm">{c.label}</span>
        <span key={k} className={`ct num ${k ? 'bump' : ''} ${n ? '' : 'zero'}`}>
          {n}
        </span>
      </button>
      <button className="minus" onClick={onMinus} disabled={!n} aria-label={`${c.label} 하나 빼기`}>
        −
      </button>
    </div>
  )
}
