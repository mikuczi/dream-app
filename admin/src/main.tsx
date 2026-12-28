import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { preloadFeatures } from 'motion/react'
import App from './App'
import { Crash } from './components/Crash'
import { watchErrors } from './lib/errorReport'
import './styles.css'

// Layout animations (the sliding nav highlight and segmented pills) load on first use; fetch them now.
void preloadFeatures()
watchErrors()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Crash>
      <App />
    </Crash>
  </StrictMode>,
)
