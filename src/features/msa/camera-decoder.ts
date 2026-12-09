type Detector = { detect: (frame: HTMLVideoElement) => Promise<{ rawValue: string }[]> }
type DetectorConstructor = new (options: { formats: string[] }) => Detector

export async function makeCameraDecoder() {
  const NativeDetector = (globalThis as typeof globalThis & { BarcodeDetector?: DetectorConstructor }).BarcodeDetector
  if (NativeDetector) {
    try {
      const native = new NativeDetector({ formats: ['qr_code'] })
      return async (video: HTMLVideoElement) => (await native.detect(video))[0]?.rawValue
    } catch { /* Fall back to local canvas decoding. */ }
  }
  const { default: decode } = await import('jsqr')
  const canvas = document.createElement('canvas')
  const context = canvas.getContext('2d', { willReadFrequently: true })
  if (!context) throw new Error('camera-decoder-unavailable')
  return async (video: HTMLVideoElement) => {
    if (!video.videoWidth || !video.videoHeight) return undefined
    const scale = Math.min(1, 800 / Math.max(video.videoWidth, video.videoHeight))
    canvas.width = Math.max(1, Math.round(video.videoWidth * scale))
    canvas.height = Math.max(1, Math.round(video.videoHeight * scale))
    context.drawImage(video, 0, 0, canvas.width, canvas.height)
    return decode(context.getImageData(0, 0, canvas.width, canvas.height).data, canvas.width, canvas.height)?.data
  }
}
