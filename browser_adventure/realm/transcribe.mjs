import { pipeline, env } from './transformers.min.js'
const root = new URL('../local_models/', import.meta.url)
env.allowLocalModels = true
env.allowRemoteModels = false
env.useBrowserCache = false
env.backends.onnx.wasm.wasmPaths = new URL('./', import.meta.url).href
env.backends.onnx.wasm.numThreads = 1
const task = 'automatic-speech-recognition'
let model,
  accelerated = false
async function installed(name) {
  if (!['localhost', '127.0.0.1'].includes(location.hostname)) return false
  const response = await fetch(new URL(name + '/ready', root)).catch(() => null)
  return response?.ok && (await response.text()).trim() === name
}
async function load(gpu) {
  env.localModelPath = root.href
  const fp = 'onnx-community/whisper-small.en'
  if (gpu && navigator.gpu && (await installed(fp))) {
    try {
      const engine = await pipeline(task, fp, {
        dtype: { encoder_model: 'fp16', decoder_model_merged: 'fp32' },
        device: 'webgpu',
      })
      accelerated = true
      return engine
    } catch (e) {
      console.warn('Using CPU speech recognition', String(e))
    }
  }
  accelerated = false
  const small = await installed('Xenova/whisper-small.en')
  if (!small) env.localModelPath = new URL('./speech/', import.meta.url).href
  return pipeline(
    task,
    small ? 'Xenova/whisper-small.en' : 'Xenova/whisper-tiny.en',
    { dtype: 'q8', device: 'wasm' },
  )
}
self.onmessage = async ({ data: { id, clip } }) => {
  try {
    if (!model) model = await load(true)
    if (!clip) return self.postMessage({ id })
    let result
    try {
      result = await model(clip)
    } catch (e) {
      if (!accelerated) throw e
      await model.dispose()
      model = await load(false)
      result = await model(clip)
    }
    self.postMessage({ id, text: result.text })
  } catch (e) {
    self.postMessage({ id, error: e.message })
  }
}
