import { useMemo, useState } from 'react'
import { MODES, MODE_ORDER } from '../data/modes.js'
import { newSession } from '../lib/session.js'
import { saveSession, useSessions, deleteSession } from '../lib/store.js'
import { Footer, Icon, isKakaoInApp, openExternal, Modal } from '../components/ui.jsx'
import { go } from '../App.jsx'

const MODE_ICON = { deep: 'chat', lesson: 'board', elesson: 'globe', einterview: 'mic', ecombo: 'layers' }

function timeText(m) {
  if (m.id === 'ecombo') return `구상 ${m.prepMin}분 · 실연+면접 ${m.limitMin}분`
  if (m.prepMin) return `구상 ${m.prepMin}분 · ${m.kind === 'interview' ? '답변' : '실연'} ${m.limitMin}분`
  return `답변 ${m.limitMin}분`
}

function ago(ts) {
  const d = Date.now() - ts
  if (d < 60e3) return '방금'
  if (d < 3600e3) return `${Math.floor(d / 60e3)}분 전`
  if (d < 86400e3) return `${Math.floor(d / 3600e3)}시간 전`
  return `${Math.floor(d / 86400e3)}일 전`
}

export default function Home() {
  const all = useSessions()
  const list = useMemo(() => Object.values(all).sort((a, b) => b.updatedAt - a.updatedAt), [all])
  const [del, setDel] = useState(null)
  const kakao = isKakaoInApp()

  const start = (modeId) => {
    const s = newSession(modeId)
    saveSession(s)
    go(`/setup/${s.id}`)
  }

  const open = (s) => {
    if (s.status === 'done') go(`/result/${s.id}`)
    else if (s.status === 'running') go(`/run/${s.id}`)
    else go(`/setup/${s.id}`)
  }

  return (
    <div className="page">
      <main>
        <div className="wrap">
          {kakao && (
            <div className="banner">
              카카오톡 안에서는 결과 이미지 저장이 안 될 수 있어요.
              <button className="btn btn-sm" onClick={openExternal}>
                다른 브라우저로 열기
              </button>
            </div>
          )}
          <div className="hero">
            <h2>임용고시 2차 피드백</h2>
            <p>시연을 보면서 조건을 체크하고, 구간별 시간을 기록하세요.</p>
          </div>

          <div className="modes">
            {MODE_ORDER.map((id) => {
              const m = MODES[id]
              return (
                <button key={id} className="card mode-card" onClick={() => start(id)}>
                  <div className="mode-icon">
                    <Icon name={MODE_ICON[id]} size={19} />
                  </div>
                  <div className="t">{m.title}</div>
                  {m.sub && <div className="s">{m.sub}</div>}
                  <div className="d">{m.desc}</div>
                  <div className="time">{timeText(m)}</div>
                </button>
              )
            })}
          </div>

          {list.length > 0 && (
            <div className="recent">
              <div className="label">
                최근 기록 <span className="hint">이 기기에 7일 동안 보관돼요</span>
              </div>
              <div className="card">
                {list.map((s) => (
                  <div className="recent-item" key={s.id}>
                    <button className="main" onClick={() => open(s)}>
                      <div className="nm">{s.name || '이름 없음'}</div>
                      <div className="meta">
                        {MODES[s.mode]?.title} · {ago(s.updatedAt)}
                      </div>
                    </button>
                    <span className={`badge ${s.status === 'running' ? 'go' : ''}`}>
                      {s.status === 'done' ? '완료' : s.status === 'running' ? '이어서 하기' : '설정 중'}
                    </span>
                    <button className="x" onClick={() => setDel(s)} aria-label="삭제">
                      <Icon name="trash" size={17} />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </main>
      <Footer />
      {del && (
        <Modal onClose={() => setDel(null)}>
          <h3>이 기록을 지울까요?</h3>
          <p className="muted">
            {del.name || '이름 없음'} · {MODES[del.mode]?.title}. 지우면 되돌릴 수 없어요.
          </p>
          <div className="row" style={{ justifyContent: 'flex-end', marginTop: 16 }}>
            <button className="btn btn-ghost" onClick={() => setDel(null)}>
              취소
            </button>
            <button
              className="btn btn-primary"
              onClick={() => {
                deleteSession(del.id)
                setDel(null)
              }}
            >
              지우기
            </button>
          </div>
        </Modal>
      )}
    </div>
  )
}
