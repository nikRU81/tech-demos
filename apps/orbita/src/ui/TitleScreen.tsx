import { useEffect } from 'react'
import { Play } from 'lucide-react'
import { gameAsset } from '../game/environment'
import './title.css'

export function TitleScreen({ onPlay }: { onPlay: () => void }) {
  useEffect(() => {
    function start(event: KeyboardEvent) {
      if (event.target !== document.body || event.altKey || event.ctrlKey || event.metaKey || event.repeat)
        return
      if (event.key === 'Enter' || event.code === 'Space') {
        event.preventDefault()
        onPlay()
      }
    }
    window.addEventListener('keydown', start)
    return () => window.removeEventListener('keydown', start)
  }, [onPlay])

  return (
    <main className="title-screen">
      <img src={gameAsset('/scenery/dawn.webp')} alt="" draggable="false" fetchPriority="high" />
      <div>
        <h1>Орбита</h1>
        <button type="button" onClick={onPlay}>
          <Play aria-hidden="true" fill="currentColor" />
          Играть
        </button>
      </div>
    </main>
  )
}
