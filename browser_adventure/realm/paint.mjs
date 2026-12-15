import { DiffusionPipeline, Generator } from './diffusers.min.js'
const model = 'prism-ml/bonsai-image-ternary-4B-mlx-2bit'
let pipe,
  last = 0
const update = (status) => postMessage({ status })
self.onmessage = async ({ data: { prompt, seed } }) => {
  try {
    if (!pipe) {
      update('Checking WebGPU…')
      const available = await DiffusionPipeline.checkAvailability(model)
      if (!available.ok) throw Error(available.reason)
      pipe = await DiffusionPipeline.from_pretrained(model, {
        progress_callback: (e) => {
          if (e.loaded && performance.now() - last > 400) {
            last = performance.now()
            update(
              'Bonsai · ' +
                (e.component || 'weights').replaceAll('_', ' ') +
                ' ' +
                Math.round(e.loaded / 1048576) +
                ' MB' +
                (e.total ? ' / ' + Math.round(e.total / 1048576) + ' MB' : ''),
            )
          }
        },
      })
    }
    update('Painting…')
    const { images } = await pipe({
      prompt,
      width: 512,
      height: 512,
      generator: new Generator().manual_seed(seed),
      progress_callback: (stage, n, total) =>
        update('Painting · ' + stage + (total ? ' ' + n + '/' + total : '')),
    })
    postMessage({ blob: await images[0].toBlob() })
  } catch (e) {
    postMessage({ error: e.message || String(e) })
  }
}
