import { createRoot } from 'react-dom/client'
import App from './App'
import '@fontsource-variable/onest'
import '@fontsource-variable/unbounded'
import '@fontsource/ibm-plex-mono/500.css'
import './index.css'
import './ui/instruments.css'
import './ui/menus.css'
import './ui/compact.css'

createRoot(document.getElementById('root')!).render(<App />)
