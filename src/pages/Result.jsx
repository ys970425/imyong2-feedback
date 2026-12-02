import { useRef, useState } from 'react'
import { MODES } from '../data/modes.js'
import { groupsOf, segDurations, mainElapsed, prepElapsed, fmt, fmtKo, condState, condStats, newSession, STATE_LABEL } from '../lib/session.js'
import { useSession, saveSession } from '../lib/store.js'
import { TopBar, Footer, Icon, toast, isKakaoInApp, openExternal } from '../components/ui.jsx'
import { Missing } from './Setup.jsx'
import { go } from '../App.jsx'

const PALETTE = ['#2F6B64', '#6FA398', '#B7D1CA', '#C39A4E', '#7D8BA6', '#B58673', '#4E5D73', '#9DB37A']

function dateText(ts) {
  const d = new Date(ts)
  const p = (n) => String(n).padStart(2, '0')
  return `${d.getFullYear()}.${p(d.getMonth() + 1)}.${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`
}

export default function Result({ id }) {
  const [s, update] = useSession(id)
  const exportRef = useRef(null)
  const [busy, setBusy] = useState('')
  if (!s) return <Missing />
  const m = MODES[s.mode]

  const fileBase = `2차피드백_${s.name || '이름없음'}_${m.title}`.replace(/\s+/g, '')

  const makePng = async () => {
    const { toBlob } = await import('html-to-image')
    const node = exportRef.current
    await document.fonts?.ready
    // 첫 호출은 폰트·이미지를 불러오느라 빠지는 경우가 있어 한 번 더 그린다
    await toBlob(node, { pixelRatio: 2, backgroundColor: '#ffffff', cacheBust: true }).catch(() => null)
    return toBlob(node, { pixelRatio: 2, backgroundColor: '#ffffff', cacheBust: true })
  }

  const download = (blob, name) => {
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = name
    document.body.appendChild(a)
    a.click()
    a.remove()
    setTimeout(() => URL.revokeObjectURL(url), 4000)
  }

  const shareImage = async () => {
    if (isKakaoInApp()) {
      toast('카카오톡 안에서는 저장이 안 돼요. 다른 브라우저로 열어 주세요.')
      return
    }
    setBusy('img')
    try {
      const blob = await makePng()
      const file = new File([blob], `${fileBase}.png`, { type: 'image/png' })
      if (navigator.canShare?.({ files: [file] })) {
        try {
          await navigator.share({ files: [file], title: '2차 피드백 결과' })
        } catch (e) {
          if (e?.name !== 'AbortError') download(blob, file.name)
        }
      } else {
        download(blob, file.name)
        toast('이미지를 저장했어요')
      }
    } catch {
      toast('이미지를 만들지 못했어요. 다시 눌러 주세요.')
    } finally {
      setBusy('')
    }
  }

  const savePdf = async () => {
    if (isKakaoInApp()) {
      toast('카카오톡 안에서는 저장이 안 돼요. 다른 브라우저로 열어 주세요.')
      return
    }
    setBusy('pdf')
    try {
      const [{ jsPDF }, blob] = await Promise.all([import('jspdf'), makePng()])
      const dataUrl = await new Promise((r) => {
        const fr = new FileReader()
        fr.onload = () => r(fr.result)
        fr.readAsDataURL(blob)
      })
      const img = await new Promise((r) => {
        const i = new Image()
        i.onload = () => r(i)
        i.src = dataUrl
      })
      const pdf = new jsPDF({ unit: 'mm', format: 'a4' })
      const pw = 210
      const ph = 297
      const margin = 10
      const w = pw - margin * 2
      const h = (img.height / img.width) * w
      let y = 0
      const usable = ph - margin * 2
      while (y < h) {
        if (y > 0) pdf.addPage()
        pdf.addImage(dataUrl, 'PNG', margin, margin - y, w, h)
        y += usable
      }
      download(pdf.output('blob'), `${fileBase}.pdf`)
      toast('PDF를 저장했어요')
    } catch {
      toast('PDF를 만들지 못했어요. 다시 눌러 주세요.')
    } finally {
      setBusy('')
    }
  }

  const nextPerson = () => {
    const n = newSession(s.mode, s)
    saveSession(n)
    go(`/setup/${n.id}`)
  }

  return (
    <div className="page">
      <TopBar title="결과" onBack={() => go('/')} right={<button className="btn btn-sm" onClick={() => go(`/run/${s.id}`)}>체크 고치기</button>} />
      <main>
        <div className="wrap wrap-narrow">
          {isKakaoInApp() && (
            <div className="banner" style={{ marginTop: 0, marginBottom: 12 }}>
              카카오톡 안에서는 결과 저장이 안 될 수 있어요.
              <button className="btn btn-sm" onClick={openExternal}>
                다른 브라우저로 열기
              </button>
            </div>
          )}
          <Report s={s} />
          <div className="result-actions">
            <button className="btn btn-primary btn-lg" onClick={shareImage} disabled={!!busy}>
              <Icon name="share" size={18} /> {busy === 'img' ? '만드는 중…' : '이미지로 보내기'}
            </button>
            <button className="btn btn-lg" onClick={savePdf} disabled={!!busy}>
              <Icon name="file" size={18} /> {busy === 'pdf' ? '만드는 중…' : 'PDF 저장'}
            </button>
            <button className="btn btn-lg" onClick={nextPerson}>
              <Icon name="copy" size={18} /> 같은 조건으로 다음 사람
            </button>
            <button className="btn btn-lg btn-ghost" onClick={() => go('/')}>
              처음으로
            </button>
          </div>
          <p className="muted" style={{ textAlign: 'center' }}>
            기록은 이 기기에만 7일 동안 남아요. 필요하면 이미지로 저장해 두세요.
          </p>
        </div>
      </main>
      <Footer />
      {/* 이미지 저장용: 화면 크기와 상관없이 같은 폭으로 그린다 */}
      <div style={{ position: 'fixed', left: -10000, top: 0, pointerEvents: 'none' }} aria-hidden="true">
        <div ref={exportRef} style={{ background: '#fff', padding: 0 }}>
          <Report s={s} exporting />
        </div>
      </div>
    </div>
  )
}

function Report({ s, exporting }) {
  const m = MODES[s.mode]
  const t = s.timer
  const total = mainElapsed(t, t.end ?? Date.now())
  const prep = prepElapsed(t, t.prepEnd ?? t.end ?? Date.now())
  const limit = s.limitMin * 60000
  const durs = segDurations(s)
  const st = condStats(s)
  const groups = groupsOf(s)
  const overMs = total - limit
  const habitN = s.events.filter((e) => s.counters.find((c) => c.id === e.cid)?.kind === 'h').length
  const qN = s.events.length - habitN

  const scale = Math.max(total, limit) || 1
  const colorOf = (i) => PALETTE[i % PALETTE.length]

  // 영어 실전형: 실연·면접 합계
  let combo = null
  if (m.kind === 'combo') {
    const lessonMs = durs.filter((d) => d.part === 'lesson').reduce((a, d) => a + d.ms, 0)
    const interviewMs = durs.filter((d) => d.part === 'interview').reduce((a, d) => a + d.ms, 0)
    combo = { lessonMs, interviewMs }
  }

  const missed = s.conds.filter((c) => condState(c) !== 'done')
  const segLabelOf = (segId) => {
    if (segId === 'prep-time') return '구상'
    const d = durs.find((x) => x.id === segId)
    return d?.label ?? null
  }

  return (
    <div className={`report ${exporting ? 'export' : ''}`}>
      <div className="report-head">
        <div>
          <div className="mode">{m.title}{m.sub ? ` · ${m.sub}` : ''}</div>
          <div className="who">{s.name || '이름 없음'}</div>
        </div>
        <div className="date num">{dateText(t.end || s.updatedAt)}</div>
      </div>

      <div className="kpis">
        <div className="kpi">
          <div className="k">조건 달성</div>
          <div className="v num">
            {st.rate}
            <small>%</small>
          </div>
          <div className="muted num">
            완료 {st.done} · 일부 {st.part} · 미이행 {st.none}
          </div>
        </div>
        <div className="kpi">
          <div className="k">{m.kind === 'interview' ? '답변 시간' : m.kind === 'combo' ? '실연+면접' : '실연 시간'}</div>
          <div className={`v num ${overMs > 0 ? 'over' : ''}`}>{fmt(total)}</div>
          <div className="muted num">{overMs > 0 ? `${fmtKo(overMs)} 초과` : `제한 ${s.limitMin}분 · ${fmtKo(-overMs)} 남음`}</div>
        </div>
        <div className="kpi">
          <div className="k">{t.prepStart ? '구상 시간' : '기록한 횟수'}</div>
          {t.prepStart ? (
            <>
              <div className={`v num ${prep > s.prepMin * 60000 ? 'over' : ''}`}>{fmt(prep)}</div>
              <div className="muted num">제한 {s.prepMin}분</div>
            </>
          ) : (
            <>
              <div className="v num">{qN + habitN}</div>
              <div className="muted num">
                발문 {qN} · 버릇 {habitN}
              </div>
            </>
          )}
        </div>
      </div>

      {durs.length > 0 && (
        <div className="r-sec">
          <h4>
            시간 분배 <span>검은 선 = 제한 {s.limitMin}분</span>
          </h4>
          <div className="stack">
            {durs.map((d, i) => (
              <i key={i} style={{ width: `${(d.ms / scale) * 100}%`, background: colorOf(i) }}>
                {d.ms / scale > 0.09 ? d.label : ''}
              </i>
            ))}
            <span className="limit-mark" style={{ left: `calc(${(limit / scale) * 100}% - 1px)` }} />
          </div>
          <div className="axis num">
            <span>0:00</span>
            <span>{fmt(scale)}</span>
          </div>
          {combo && (
            <div className="kpis" style={{ gridTemplateColumns: '1fr 1fr', margin: '12px 0 0' }}>
              <div className="kpi">
                <div className="k">실연 (목표 {m.lessonTargetMin}분)</div>
                <div className={`v num ${combo.lessonMs > m.lessonTargetMin * 60000 ? 'over' : ''}`}>{fmt(combo.lessonMs)}</div>
              </div>
              <div className="kpi">
                <div className="k">면접 (목표 {m.interviewTargetMin}분)</div>
                <div className={`v num ${combo.interviewMs > m.interviewTargetMin * 60000 ? 'over' : ''}`}>{fmt(combo.interviewMs)}</div>
              </div>
            </div>
          )}
          <table className="t-table num">
            <tbody>
              {durs.map((d, i) => (
                <tr key={i}>
                  <td>
                    <span className="sw" style={{ background: colorOf(i) }} />
                    {d.label}
                    {d.partial ? ' (중간에 마침)' : ''}
                  </td>
                  <td>{fmtKo(d.ms)}</td>
                  <td>{Math.round((d.ms / (total || 1)) * 100)}%</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {s.conds.length > 0 && (
        <div className="r-sec">
          <h4>
            조건 체크 <span>{missed.length ? `놓친 조건 ${missed.length}개` : '모두 완료'}</span>
          </h4>
          {groups.map((g) => {
            const list = s.conds.filter((c) => c.group === g.id)
            if (!list.length) return null
            return (
              <div key={g.id} style={{ marginBottom: 6 }}>
                {groups.length > 1 && <div className="dim-label" style={{ margin: '10px 0 2px' }}>{g.label}</div>}
                {list.map((c) => {
                  const cs = condState(c)
                  return (
                    <div key={c.id} className={`r-cond ${cs !== 'done' ? 'miss' : ''}`}>
                      <span className={`st ${cs}`}>{STATE_LABEL[cs]}</span>
                      <span className="tx">
                        {c.text}
                        {c.subs.length > 0 && cs === 'part' && (
                          <span className="g">빠짐: {c.subs.filter((x) => !x.done).map((x) => x.text).join(', ')}</span>
                        )}
                      </span>
                    </div>
                  )
                })}
              </div>
            )
          })}
        </div>
      )}

      {s.counters.length > 0 && (
        <div className="r-sec">
          <h4>횟수</h4>
          <div className="r-counts">
            {s.counters.map((c) => {
              const ev = s.events.filter((e) => e.cid === c.id)
              const where = {}
              ev.forEach((e) => {
                const l = segLabelOf(e.seg)
                if (l) where[l] = (where[l] || 0) + 1
              })
              const w = Object.entries(where)
                .map(([k, v]) => `${k} ${v}`)
                .join(' · ')
              return (
                <div key={c.id} className="r-count">
                  <span>
                    {c.label} {w && <span className="w">({w})</span>}
                  </span>
                  <b className="num" style={{ color: ev.length ? (c.kind === 'h' ? 'var(--over)' : 'var(--accent)') : 'var(--ink-3)' }}>{ev.length}회</b>
                </div>
              )
            })}
          </div>
        </div>
      )}

      {s.memo?.trim() && (
        <div className="r-sec">
          <h4>메모</h4>
          <div className="r-memo">{s.memo.trim()}</div>
        </div>
      )}

      <div className="report-foot">made by 산쌤</div>
    </div>
  )
}
