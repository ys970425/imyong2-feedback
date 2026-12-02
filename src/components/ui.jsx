import { useEffect, useState } from 'react'

export function Footer() {
  return <div className="footer">made by 산쌤</div>
}

export function TopBar({ title, onBack, right }) {
  return (
    <header className="topbar">
      <div className="wrap topbar-in">
        {onBack && (
          <button className="back" onClick={onBack} aria-label="뒤로">
            <Icon name="back" />
          </button>
        )}
        <h1>{title}</h1>
        {right}
      </div>
    </header>
  )
}

export function Stepper({ value, min = 0, max = 99, onChange, suffix = '' }) {
  return (
    <div className="stepper">
      <button onClick={() => onChange(Math.max(min, value - 1))} disabled={value <= min} aria-label="줄이기">
        −
      </button>
      <span className="num">
        {value}
        {suffix}
      </span>
      <button onClick={() => onChange(Math.min(max, value + 1))} disabled={value >= max} aria-label="늘리기">
        +
      </button>
    </div>
  )
}

export function Seg({ options, value, onChange }) {
  return (
    <div className="seg" role="tablist">
      {options.map((o) => (
        <button key={o.value} className={o.value === value ? 'on' : ''} onClick={() => onChange(o.value)} role="tab" aria-selected={o.value === value}>
          {o.label}
        </button>
      ))}
    </div>
  )
}

let toastFn = null
export function toast(msg) {
  toastFn?.(msg)
}
export function ToastHost() {
  const [msg, setMsg] = useState('')
  useEffect(() => {
    toastFn = (m) => setMsg(m)
    return () => (toastFn = null)
  }, [])
  useEffect(() => {
    if (!msg) return
    const t = setTimeout(() => setMsg(''), 2200)
    return () => clearTimeout(t)
  }, [msg])
  return msg ? <div className="toast">{msg}</div> : null
}

export function Modal({ onClose, children }) {
  useEffect(() => {
    const on = (e) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', on)
    return () => window.removeEventListener('keydown', on)
  }, [onClose])
  return (
    <div className="modal-bg" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()} role="dialog">
        {children}
      </div>
    </div>
  )
}

const PATHS = {
  back: 'M15 5l-7 7 7 7',
  check: 'M5 12.5l4.5 4.5L19 7.5',
  x: 'M6 6l12 12M18 6L6 18',
  plus: 'M12 5v14M5 12h14',
  undo: 'M9 14L4 9l5-5M4 9h10a6 6 0 010 12h-3',
  pause: 'M8 5v14M16 5v14',
  play: 'M7 5l12 7-12 7z',
  stop: 'M6 6h12v12H6z',
  share: 'M12 15V3m0 0L7 8m5-5l5 5M5 13v6a2 2 0 002 2h10a2 2 0 002-2v-6',
  file: 'M14 3H7a2 2 0 00-2 2v14a2 2 0 002 2h10a2 2 0 002-2V8l-5-5zM14 3v5h5',
  copy: 'M9 9h10v10H9zM5 15V5h10',
  mic: 'M12 3a3 3 0 00-3 3v6a3 3 0 006 0V6a3 3 0 00-3-3zM5 11a7 7 0 0014 0M12 18v3',
  board: 'M3 5h18v11H3zM8 20h8M12 16v4',
  chat: 'M4 5h16v11H8l-4 4z',
  globe: 'M12 3a9 9 0 100 18 9 9 0 000-18zM3 12h18M12 3c2.5 3 2.5 15 0 18M12 3c-2.5 3-2.5 15 0 18',
  layers: 'M12 3l9 5-9 5-9-5 9-5zM3 13l9 5 9-5',
  trash: 'M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13',
  paste: 'M9 4h6v3H9zM7 5H5v16h14V5h-2M8 12h8M8 16h5'
}

export function Icon({ name, size = 20, stroke = 2 }) {
  const fill = name === 'play' || name === 'stop' ? 'currentColor' : 'none'
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill={fill} stroke="currentColor" strokeWidth={stroke} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={PATHS[name]} />
    </svg>
  )
}

export function isKakaoInApp() {
  return /KAKAOTALK/i.test(navigator.userAgent)
}

export function openExternal() {
  window.location.href = 'kakaotalk://web/openExternal?url=' + encodeURIComponent(window.location.href)
}
