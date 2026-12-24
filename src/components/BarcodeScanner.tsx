import { useEffect, useRef, useState } from 'react'
import wasmUrl from 'zxing-wasm/reader/zxing_reader.wasm?url'
import { Button, inputCls, Sheet } from './ui'

/** Live camera barcode reader, with typing the number as a fallback. */
export function BarcodeScanner({ busy, error, onCode, onClose }: { busy: boolean; error?: string; onCode: (code: string) => void; onClose: () => void }) {
  const video = useRef<HTMLVideoElement>(null)
  const [cameraError, setCameraError] = useState('')
  const [typed, setTyped] = useState('')
  const [run, setRun] = useState(0)
  const onCodeRef = useRef(onCode)
  onCodeRef.current = onCode

  useEffect(() => {
    let stopped = false
    let stream: MediaStream | undefined
    let timer: number | undefined
    async function start() {
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment', width: { ideal: 1280 } }, audio: false })
        if (stopped || !video.current) return stream.getTracks().forEach((t) => t.stop())
        video.current.srcObject = stream
        await video.current.play()
        // Loaded only when you open the scanner, and served from this site.
        const { BarcodeDetector, prepareZXingModule } = await import('barcode-detector/ponyfill')
        prepareZXingModule({ overrides: { locateFile: (path: string, prefix: string) => (path.endsWith('.wasm') ? wasmUrl : prefix + path) } })
        const detector = new BarcodeDetector({ formats: ['ean_13', 'ean_8', 'upc_a', 'upc_e'] })
        const scan = async () => {
          if (stopped || !video.current) return
          const [hit] = await detector.detect(video.current).catch(() => [])
          if (stopped) return
          if (hit) onCodeRef.current(hit.rawValue)
          else timer = window.setTimeout(scan, 150)
        }
        scan()
      } catch (e) {
        if (!stopped) setCameraError((e as Error).name === 'NotAllowedError' ? 'Camera access is off. Allow it in your settings, or type the number below.' : "Couldn't start the camera. Type the number below.")
      }
    }
    start()
    return () => { stopped = true; window.clearTimeout(timer); stream?.getTracks().forEach((t) => t.stop()) }
  }, [run])

  return (
    <Sheet open onClose={onClose} title="Scan barcode">
      {cameraError ? <p className="mb-3 rounded-control bg-raised p-4 text-sm text-slate-300">{cameraError}</p> : (
        <div className="relative mb-3 aspect-[4/3] overflow-hidden rounded-card bg-black">
          <video ref={video} playsInline muted className="h-full w-full object-cover" />
          <div className="pointer-events-none absolute inset-x-8 top-1/2 h-24 -translate-y-1/2 rounded-control border-2 border-accent" />
        </div>
      )}
      <p className="mb-3 text-center text-sm text-slate-400" role="status">{busy ? 'Looking it up…' : error ?? 'Hold the barcode inside the box.'}</p>
      {error && !cameraError && <Button variant="ghost" className="mb-3 w-full" onClick={() => setRun((n) => n + 1)}>Scan again</Button>}
      <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); if (/^\d{8,14}$/.test(typed)) onCode(typed) }}>
        <input className={inputCls} inputMode="numeric" aria-label="Barcode number" placeholder="Or type the number" value={typed} onChange={(e) => setTyped(e.target.value.replace(/\D/g, ''))} />
        <Button type="submit" disabled={busy || !/^\d{8,14}$/.test(typed)}>Find</Button>
      </form>
      <p className="mt-3 text-center text-xs text-slate-500">Product data from Open Food Facts. Check it against the label.</p>
    </Sheet>
  )
}
