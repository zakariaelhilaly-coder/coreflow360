import { useEffect, useRef, useState } from 'react'
import { QRCodeCanvas } from 'qrcode.react'
import { Camera, Download, QrCode } from 'lucide-react'

import { passportPrefix, parseInstrumentPassport } from './passport-format'

export function PassportLabel({ id, code, en }: { id:string; code:string; en?:boolean }) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const [shown,setShown] = useState(false)
  function download() {
    if (!canvas.current) return
    const link = document.createElement('a')
    link.href = canvas.current.toDataURL('image/png')
    link.download = `q-nexus-${code}-qr.png`
    link.click()
  }
  return <div className="msa-qr">
    <button type="button" aria-expanded={shown} onClick={() => setShown(!shown)}><QrCode size={16} />{en ? 'Instrument QR' : 'QR de l’instrument'}</button>
    {shown && <div><QRCodeCanvas ref={canvas} value={passportPrefix+id} size={160} marginSize={4} level="M"
      title={code} /><button type="button" onClick={download}><Download size={16} />{en ? 'Download label' : 'Télécharger l’étiquette'}</button></div>}
  </div>
}

export function PassportScan({ en, found }: { en?:boolean; found:(id:string)=>boolean }) {
  const video = useRef<HTMLVideoElement>(null)
  const receiver = useRef(found)
  const [scanning,setScanning] = useState(false)
  const [message,setMessage] = useState<'unavailable'|'missing'>()
  useEffect(() => { receiver.current = found }, [found])
  useEffect(() => {
    if (!scanning || !video.current) return
    const element = video.current
    let cancelled = false
    let stream: MediaStream | undefined
    let timer: ReturnType<typeof setTimeout> | undefined
    async function start() {
      try {
        const decoder = await (await import('./camera-decoder')).makeCameraDecoder()
        if (cancelled) return
        stream = await navigator.mediaDevices.getUserMedia({ video:{ facingMode:'environment' },audio:false })
        if (cancelled) { stream.getTracks().forEach(track => track.stop()); return }
        element.srcObject = stream
        await element.play()
        async function frame() {
          if (cancelled) return
          try {
            const match = await decoder(element)
            if (cancelled) return
            if (match) {
              const id = parseInstrumentPassport(match)
              setMessage(id && receiver.current(id) ? undefined : 'missing')
              setScanning(false)
              return
            }
            timer = setTimeout(() => void frame(), 180)
          } catch { if (!cancelled) { setMessage('unavailable'); setScanning(false) } }
        }
        void frame()
      } catch { if (!cancelled) { setMessage('unavailable'); setScanning(false) } }
    }
    const stopWhenHidden = () => { if (document.hidden) setScanning(false) }
    document.addEventListener('visibilitychange', stopWhenHidden)
    void start()
    return () => {
      document.removeEventListener('visibilitychange', stopWhenHidden)
      cancelled = true
      clearTimeout(timer)
      stream?.getTracks().forEach(track => track.stop())
      element.srcObject = null
    }
  }, [scanning])
  return <>
    <button type="button" onClick={() => {
      if (!navigator.mediaDevices?.getUserMedia) { setMessage('unavailable'); return }
      setMessage(undefined); setScanning(!scanning)
    }}><Camera size={16} />{scanning ? (en ? 'Stop' : 'Arrêter') : (en ? 'Scan QR' : 'Scanner le QR')}</button>
    {scanning && <video className="msa-scan" ref={video} muted playsInline />}
    {message && <small role="status">{message === 'missing'
      ? (en ? 'Instrument is unavailable in this scope.' : 'Instrument indisponible dans ce périmètre.')
      : (en ? 'QR camera unavailable. Search by code.' : 'Caméra QR indisponible. Recherchez par code.')}</small>}
  </>
}
