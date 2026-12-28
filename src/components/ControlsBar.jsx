import { useCallback } from 'react'
import { Sparkles, Pause, Play, Volume2, VolumeX } from 'lucide-react'
import './ControlsBar.css'

function ControlsBar({
  onBurst,
  isRunning,
  onToggleRunning,
  isAudioEnabled,
  onToggleAudio,
}) {
  const handleBurst = useCallback(
    (e) => {
      e.stopPropagation()
      if (onBurst) onBurst()
    },
    [onBurst]
  )

  const handleToggleRunning = useCallback(
    (e) => {
      e.stopPropagation()
      onToggleRunning()
    },
    [onToggleRunning]
  )

  const handleToggleAudio = useCallback(
    (e) => {
      e.stopPropagation()
      onToggleAudio()
    },
    [onToggleAudio]
  )

  return (
    <nav className="controls-bar" aria-label="Kontrol kembang api">
      <div className="controls-group">
        <button
          type="button"
          className="control-btn control-btn--burst"
          onClick={handleBurst}
          aria-label="Ledakkan kembang api"
        >
          <Sparkles className="control-icon" />
          <span className="control-label">Ledakkan Kembang Api</span>
        </button>

        <button
          type="button"
          className="control-btn control-btn--pause"
          onClick={handleToggleRunning}
          aria-label={isRunning ? 'Pause auto-launch' : 'Resume auto-launch'}
        >
          {isRunning ? (
            <Pause className="control-icon" />
          ) : (
            <Play className="control-icon" />
          )}
        </button>

        <button
          type="button"
          className={`control-btn control-btn--audio ${isAudioEnabled ? 'control-btn--audio-on' : 'control-btn--audio-off'}`}
          onClick={handleToggleAudio}
          aria-label={isAudioEnabled ? 'Matikan suara' : 'Nyalakan suara'}
        >
          {isAudioEnabled ? (
            <Volume2 className="control-icon" />
          ) : (
            <VolumeX className="control-icon" />
          )}
        </button>
      </div>
    </nav>
  )
}

export default ControlsBar
