import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { registerSW } from 'virtual:pwa-register'
import App from './App.jsx'
import './styles.css'

// 새 버전이 올라오면 다음에 열 때 자동으로 바뀐다. 진행 중인 기록은 기기에 저장되어 있어 사라지지 않는다.
registerSW({ immediate: true })

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>
)
