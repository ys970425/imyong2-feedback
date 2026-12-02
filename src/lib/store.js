// 기록 저장소: 기기 브라우저(localStorage)에만 저장하고 7일이 지나면 지운다.
import { useCallback, useEffect, useState, useSyncExternalStore } from 'react'

const KEY = 'i2f.sessions.v1'
const KEEP_MS = 7 * 24 * 60 * 60 * 1000

let cache = null
const listeners = new Set()

function load() {
  if (cache) return cache
  try {
    cache = JSON.parse(localStorage.getItem(KEY) || '{}') || {}
  } catch {
    cache = {}
  }
  // 7일 지난 기록 정리
  const now = Date.now()
  let changed = false
  for (const id of Object.keys(cache)) {
    if (!cache[id] || now - (cache[id].updatedAt || 0) > KEEP_MS) {
      delete cache[id]
      changed = true
    }
  }
  if (changed) persist()
  return cache
}

function persist() {
  try {
    localStorage.setItem(KEY, JSON.stringify(cache))
  } catch {
    // 저장 공간이 가득 찬 경우 등: 화면은 계속 동작하게 둔다
  }
}

function emit() {
  for (const l of listeners) l()
}

export function uid() {
  return Math.random().toString(36).slice(2, 9) + Date.now().toString(36).slice(-4)
}

export function getSession(id) {
  return load()[id] || null
}

export function listSessions() {
  return Object.values(load()).sort((a, b) => b.updatedAt - a.updatedAt)
}

export function saveSession(s) {
  load()
  cache = { ...cache, [s.id]: { ...s, updatedAt: Date.now() } }
  persist()
  emit()
}

export function deleteSession(id) {
  load()
  const next = { ...cache }
  delete next[id]
  cache = next
  persist()
  emit()
}

function subscribe(fn) {
  listeners.add(fn)
  return () => listeners.delete(fn)
}

// 다른 탭에서 바뀐 경우도 반영
if (typeof window !== 'undefined') {
  window.addEventListener('storage', (e) => {
    if (e.key === KEY) {
      cache = null
      emit()
    }
  })
}

export function useSessions() {
  return useSyncExternalStore(subscribe, () => load())
}

export function useSession(id) {
  const all = useSessions()
  const s = all[id] || null
  const update = useCallback(
    (fn) => {
      const cur = getSession(id)
      if (!cur) return
      const next = typeof fn === 'function' ? fn(cur) : { ...cur, ...fn }
      saveSession(next)
    },
    [id]
  )
  return [s, update]
}

// 화면 갱신용 시계
export function useNow(active, interval = 200) {
  const [now, setNow] = useState(Date.now())
  useEffect(() => {
    if (!active) return
    const t = setInterval(() => setNow(Date.now()), interval)
    const onVis = () => setNow(Date.now())
    document.addEventListener('visibilitychange', onVis)
    return () => {
      clearInterval(t)
      document.removeEventListener('visibilitychange', onVis)
    }
  }, [active, interval])
  return now
}
