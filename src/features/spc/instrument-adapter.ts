/** Adapter boundary for future shop-floor sources. An adapter supplies raw readings only. */
export interface InstrumentAdapter {
  readonly transport: 'usb' | 'bluetooth' | 'other'
  open(signal: AbortSignal): Promise<AsyncIterable<{
    instrumentId: string
    observedAt: string
    unit: string
    value: number
  }>>
}
