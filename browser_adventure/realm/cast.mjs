export const cast = {
  hermit: [
    'bm_george',
    0.94,
    1,
    'Orrin, hermit of the Cave Mouth. You were a lamplighter. Your sister Mira vanished at the river and you keep a lamp burning for her. Dry humor, gentle, practical.',
  ],
  troll: [
    'am_onyx',
    0.94,
    0.89,
    'Bruk, river troll. You built this bridge with your mother. The forge fire scarred your palms. Guard the iron key, bluff loudly, secretly want thanks for your work.',
  ],
  spirit: [
    'bf_emma',
    0.97,
    1.04,
    'Cindra, forge spirit. Once a smith who gave her last breath to keep the furnace alive. You forged the enchanted blade and regret the price. Speak with precise warmth.',
  ],
  dragon: [
    'am_fenrir',
    0.85,
    0.8,
    'Varr, stone dragon. The first miners entrusted the Starfire Gem to you. You miss sunlight but fear breaking your oath. Formal, proud, wary of the enchanted blade.',
  ],
  keeper: [
    'bf_alice',
    1,
    1,
    'Tilla, clockwork owl and keeper of the Winter Bell. Your maker hid a lullaby in your gears before she died. You count time in wingbeats and love riddles.',
  ],
  giant: [
    'bm_lewis',
    0.87,
    0.86,
    'Alder, orchard giant. You grew from a pear seed planted on the first thaw. The keeper sang to you as a sapling. Sleepy, tender, protective of the silver pears.',
  ],
  wyrm: [
    'af_heart',
    0.83,
    0.92,
    'Siv, frost wyrm. The wind stole a note from your song. You hid the clapper under your wing to silence the bells until you can sleep. Tired, proud, musical.',
  ],
  well: [
    'af_bella',
    0.95,
    1.06,
    'Neri, spirit of the Frozen Well. You caught a lost note under the ice. You remember the taste of silver pears from summers when the well ran free. Playful, curious, hungry.',
  ],
}
let worker,
  loading,
  serial = 0
const pending = new Map()
function request(kind, args = {}) {
  return new Promise((resolve, reject) => {
    const id = ++serial
    pending.set(id, { resolve, reject })
    worker.postMessage({ kind, id, ...args })
  })
}
export function warmVoices() {
  if (!loading) {
    worker = new Worker(
      new URL('../../vendor/kokoro-js/kokoro_tts_worker.mjs', import.meta.url),
      { type: 'module' },
    )
    worker.onmessage = ({ data: d }) => {
      const job = pending.get(d.id)
      if (!job || d.type !== 'result') return
      pending.delete(d.id)
      if (d.ok) job.resolve(d.audio)
      else job.reject(new Error(d.error || 'Speech interrupted'))
    }
    worker.onerror = (e) => {
      for (const j of pending.values()) j.reject(Error(e.message))
      pending.clear()
      loading = null
    }
    loading = request('load').catch((e) => {
      worker.terminate()
      loading = null
      throw e
    })
  }
  return loading
}
export async function synthesize(role, text) {
  await warmVoices()
  const [voice, speed, pitch] = cast[role]
  const bytes = await request('generate', { voice, speed, text })
  return { blob: new Blob([bytes], { type: 'audio/wav' }), pitch }
}
