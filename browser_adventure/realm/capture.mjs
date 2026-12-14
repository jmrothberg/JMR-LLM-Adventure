// Collect 20 ms mono blocks on the audio thread, independent of render rate.
class Capture extends AudioWorkletProcessor {
  constructor() {
    super()
    this.block = new Float32Array(320)
    this.n = 0
  }
  process(inputs) {
    const channel = inputs[0][0]
    if (channel)
      for (const value of channel) {
        this.block[this.n++] = value
        if (this.n === 320) {
          this.port.postMessage(this.block)
          this.n = 0
        }
      }
    return true
  }
}
registerProcessor('capture', Capture)
