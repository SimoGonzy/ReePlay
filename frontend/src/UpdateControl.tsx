import { useEffect, useRef, useState } from 'react'
import { isTauri, invoke } from '@tauri-apps/api/core'
import { relaunch } from '@tauri-apps/plugin-process'
import { check, type Update } from '@tauri-apps/plugin-updater'
import { ArrowDownToLine, RefreshCw } from 'lucide-react'
import { GlassButton } from './components/liquid-glass/glass-button'
import { errorMessage, startDesktopBackend, stopDesktopBackend } from './backend'

export function useUpdateManager() {
  const [available, setAvailable] = useState<Update | null>(null)
  const [checking, setChecking] = useState(false)
  const [installing, setInstalling] = useState(false)
  const [supported, setSupported] = useState<boolean | null>(null)
  const [notice, setNotice] = useState('')
  const [checked, setChecked] = useState(false)
  const [progress, setProgress] = useState<number | null>(null)
  const checkingRef = useRef(false)

  async function checkForUpdates(showResult: boolean) {
    if (checkingRef.current) return
    checkingRef.current = true
    setChecking(true)
    setNotice('')
    try {
      const found = await check()
      setAvailable(found)
      setChecked(true)
      if (!found && showResult) setNotice('ReePlay is up to date.')
    } catch (error) {
      setChecked(false)
      setNotice(`Could not check for updates: ${errorMessage(error)}`)
    } finally {
      checkingRef.current = false
      setChecking(false)
    }
  }

  useEffect(() => {
    if (!isTauri()) return
    void invoke<boolean>('supports_in_app_updates').then(setSupported).catch(() => undefined)
    void checkForUpdates(false)
  }, [])

  async function installUpdate() {
    if (!available || !supported || installing) return
    setInstalling(true)
    setNotice('Downloading update…')
    let received = 0
    let total: number | undefined
    try {
      await available.download(event => {
        if (event.event === 'Started') {
          total = event.data.contentLength
          setProgress(0)
        } else if (event.event === 'Progress') {
          received += event.data.chunkLength
          if (total) setProgress(Math.min(100, Math.round(received / total * 100)))
        } else if (event.event === 'Finished') {
          setProgress(100)
          setNotice('Installing update…')
        }
      })
      await stopDesktopBackend()
      await available.install()
      await relaunch()
    } catch (error) {
      setNotice(`Update failed: ${errorMessage(error)}`)
      void startDesktopBackend().catch(() => undefined)
    } finally {
      setInstalling(false)
    }
  }

  return { available, checking, installing, supported, notice, progress, checked, checkForUpdates, installUpdate }
}

export type UpdateManager = ReturnType<typeof useUpdateManager>

export default function UpdateControl({ manager }: { manager: UpdateManager }) {
  const { available, checking, installing, supported, notice, progress, checkForUpdates, installUpdate } = manager
  if (!isTauri()) return <p className="update-note">Update checks are available in the desktop app.</p>
  return <section className="update-control" aria-label="App updates">
    {available ? <>
      <p className="update-available"><ArrowDownToLine size={16} /> ReePlay {available.version} is available</p>
      {supported === true ? <GlassButton size="sm" material="tinted" className="update-button bg-[var(--accent)] text-[var(--accent-text)]" onClick={() => void installUpdate()} disabled={installing}>{installing ? 'Updating…' : 'Update now'}</GlassButton>
        : supported === false ? <p className="update-note">Download the new .deb from GitHub Releases, or switch to the AppImage for future in-app updates.</p> : null}
    </> : <GlassButton size="sm" material="tinted" className="update-button bg-[var(--surface)] text-[var(--text)]" onClick={() => void checkForUpdates(true)} disabled={checking || installing} icon={<RefreshCw size={14} />} iconPosition="start">{checking ? 'Checking…' : 'Check for updates'}</GlassButton>}
    {progress !== null && installing && <div className="update-progress" role="progressbar" aria-label="Update download" aria-valuenow={progress} aria-valuemin={0} aria-valuemax={100}><span style={{ width: `${progress}%` }} /></div>}
    {notice && <small className="update-note" role="status">{notice}</small>}
  </section>
}
