import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import { Showcase } from './scene/Showcase.tsx'

const isShowcase = new URLSearchParams(window.location.search).has('showcase')

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    {isShowcase ? <Showcase /> : <App />}
  </StrictMode>,
)
