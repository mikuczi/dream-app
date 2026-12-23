import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { preloadFeatures } from 'motion/react'
import App from './App'
import './styles.css'

// Layout animations (the sliding nav highlight and segmented pills) load on first use; fetch them now.
void preloadFeatures()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
