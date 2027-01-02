import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource/fredoka/latin-600.css'
import '@fontsource/fredoka/latin-700.css'
import '@fontsource/nunito/latin-700.css'
import '@fontsource/nunito/latin-800.css'
import './index.css'
import App from './App.tsx'
import { loadTrainedWeights } from './engine/ai/policyNet.ts'
import { Showcase } from './scene/Showcase.tsx'

// The AI's trained networks load in the background (the scripted AI covers until they are in)
void loadTrainedWeights()

const isShowcase = new URLSearchParams(window.location.search).has('showcase')

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    {isShowcase ? <Showcase /> : <App />}
  </StrictMode>,
)
