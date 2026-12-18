import { createRoot } from 'react-dom/client'
import App from './App'
import WindowFrame from './WindowFrame'
import { errorMessage, startDesktopBackend } from './backend'
import './tailwind.css'
import './style.css'
import './retro.css'
import './visual-themes.css'
import './release-062.css'
import './overhaul-064.css'
import './playback-064.css'
import './ui-070.css'
import './listening-room.css'

const container = document.getElementById('root')
if (!container) throw new Error('Root element is missing.')
const root = createRoot(container)
root.render(<WindowFrame><div className="boot-screen">Starting ReePlay…</div></WindowFrame>)
startDesktopBackend()
  .then(() => root.render(<WindowFrame><App /></WindowFrame>))
  .catch(error => root.render(<WindowFrame><div className="boot-screen"><h1>Could not start ReePlay</h1><p>{errorMessage(error)}</p></div></WindowFrame>))
