let engine, transcriber, recording
export const id = 'LFM3-1.7B-q8f16_1-MLC'
export const mirror = new URL('../local_models/' + id, import.meta.url).href
export async function loadAI(progress) {
  const w = await import('./webllm.js')
  const entry = {
    model_id: id,
    model: 'https://huggingface.co/mlc-ai/' + id,
    model_lib: new URL(
      id.replace('-MLC', '_cs256-webgpu.wasm'),
      import.meta.url,
    ).href,
    required_features: ['shader-f16'],
    overrides: { context_window_size: 4096 },
  }
  if (
    ['127.0.0.1', 'localhost'].includes(location.hostname) &&
    (await fetch(mirror + '/resolve/main/ready').catch(() => null))?.ok
  )
    entry.model = mirror
  engine = await w.CreateMLCEngine(id, {
    appConfig: { model_list: [entry], cacheBackend: 'opfs' },
    initProgressCallback: progress,
  })
}
export async function interpret(command, labels, context = '') {
  const prompt =
    context +
    '\n' +
    'You match player requests to available adventure game actions. Select exactly one matching action. If unsure, unrelated, negated or impossible choose 0. Output only the integer ID, no explanation.\n' +
    labels.map((s, i) => i + 1 + ' = ' + s).join('\n')
  const result = await engine.chat.completions.create({
    messages: [
      { role: 'system', content: prompt },
      { role: 'user', content: command.slice(0, 300) },
    ],
    temperature: 0,
    max_tokens: 8,
    extra_body: { enable_thinking: false },
  })
  const reply = result.choices[0].message.content
    .replace(/<think>[\s\S]*?<\/think>/g, '')
    .trim()
  return /^\d+$/.test(reply) ? Number(reply) - 1 : -1
}
let loading
async function recognizer() {
  const worker = new Worker(new URL('./transcribe.mjs', import.meta.url), {
    type: 'module',
  })
  let count = 0
  const pending = new Map()
  worker.onmessage = ({ data: { id, error, text } }) => {
    const job = pending.get(id)
    if (!job) return
    pending.delete(id)
    if (error) job.reject(new Error(error))
    else job.resolve({ text })
  }
  worker.onerror = (e) => {
    for (const job of pending.values()) job.reject(new Error(e.message))
    pending.clear()
    loading = transcriber = null
    worker.terminate()
  }
  function submit(clip) {
    const id = ++count
    return new Promise((resolve, reject) => {
      pending.set(id, { resolve, reject })
      worker.postMessage({ id, clip }, clip ? [clip.buffer] : [])
    })
  }
  try {
    await submit()
    return submit
  } catch (e) {
    worker.terminate()
    throw e
  }
}
export function stopListening() {
  recording?.stop()
}
export async function listen(button, report, send, paused, revision) {
  if (recording) {
    stopListening()
    return
  }
  if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia) {
    report('Microphone access requires HTTPS or localhost.')
    return
  }
  const ctx = new AudioContext()
  let stream,
    node,
    processing = false,
    frames = [],
    speech = 0,
    quiet = 0,
    noise = 0.001,
    turn
  const session = (recording = {
    stop() {
      if (recording !== session) return
      recording = null
      stream?.getTracks().forEach((t) => t.stop())
      node?.disconnect()
      ctx.close()
      button.classList.remove('active', 'hearing')
      button.setAttribute('aria-pressed', 'false')
      button.textContent = '◉ Speak'
      report('Microphone off')
    },
  })
  const active = () => recording === session
  const reset = () => {
    if (speech >= 5) button.classList.remove('hearing')
    frames = []
    speech = quiet = 0
  }
  button.classList.add('active')
  button.setAttribute('aria-pressed', 'true')
  button.textContent = '■ Stop mic'
  report('Loading local speech recognition…')
  try {
    await ctx.resume()
    if (!transcriber) {
      loading ??= recognizer().catch((e) => {
        loading = null
        throw e
      })
      transcriber = await loading
    }
    if (!active()) return
    await ctx.audioWorklet.addModule(new URL('./capture.mjs', import.meta.url))
    if (!active()) return
    stream = await navigator.mediaDevices.getUserMedia({
      audio: {
        channelCount: 1,
        echoCancellation: true,
        noiseSuppression: true,
        autoGainControl: true,
      },
    })
    if (!active()) {
      stream.getTracks().forEach((t) => t.stop())
      return
    }
    stream.getAudioTracks()[0].onended = session.stop
    node = new AudioWorkletNode(ctx, 'capture')
    ctx.createMediaStreamSource(stream).connect(node).connect(ctx.destination)
    report('Listening · Pause to send · Tap Stop mic to finish')
    node.port.onmessage = async ({ data }) => {
      if (!active() || processing || paused()) {
        reset()
        return
      }
      let sum = 0
      for (const v of data) sum += v * v
      const rms = Math.sqrt(sum / data.length)
      frames.push(data)
      if (rms > Math.max(0.006, noise * 3)) {
        if (!speech) turn = revision()
        speech++
        quiet = 0
      } else if (!speech) {
        noise = noise * 0.96 + rms * 0.04
        if (frames.length > 14) frames.shift()
      } else quiet++
      if (speech === 5 && quiet === 0) {
        button.classList.add('hearing')
        report('Hearing you… Pause to send.')
      }
      if (quiet < 38 && frames.length < 650) return
      if (speech < 5) {
        reset()
        return
      }
      const clip = new Float32Array(frames.length * 320)
      frames.forEach((frame, j) => clip.set(frame, j * 320))
      reset()
      processing = true
      report('Transcribing…')
      try {
        const result = await transcriber(clip)
        if (!active()) return
        const text = result.text.trim()
        if (!text || /^\[.*\]$/.test(text)) {
          report('Listening · Please repeat')
          return
        }
        if (turn !== revision()) {
          report('Room changed · Listening')
          return
        }
        report('Sending “' + text + '”')
        await send(text)
        if (active()) report('Sent “' + text + '” · Mic on')
      } catch (e) {
        if (active()) report('Speech: ' + e.message)
      } finally {
        processing = false
      }
    }
  } catch (e) {
    if (active()) {
      session.stop()
      report('Microphone: ' + e.message)
    }
  }
}

export async function respond(messages, previous) {
  for (let attempt = 0; attempt < 2; attempt++) {
    const result = await engine.chat.completions.create({
      messages,
      temperature: attempt ? 0.95 : 0.69,
      top_p: 0.92,
      frequency_penalty: 0.25,
      presence_penalty: 0,
      max_tokens: 85,
      extra_body: { enable_thinking: false },
    })
    const answer = result.choices[0].message.content
      .replace(/<think>[\s\S]*?<\/think>/g, '')
      .replace(/\*[^*]+\*/g, '')
      .trim()
      .split('\n')[0]
      .replace(/^["“]|["”]$/g, '')
      .replace(
        /^(?:hermit|dragon|spirit|troll|keeper|well|wyrm|giant):\s*/i,
        '',
      )
      .match(/[^.!?]+[.!?]+|[^.!?]+$/g)
      ?.slice(0, 2)
      .join('')
      .trim()
    if (answer && !previous.includes(answer) && answer.length < 360)
      return answer
  }
  throw Error('Try asking differently.')
}

export async function invent(role, room, exchange, request) {
  const { design, forms } = await import('./relics.mjs')
  const schema = JSON.stringify({
    type: 'object',
    properties: {
      form: { type: 'string', enum: forms },
      title: { type: 'string' },
      motif: { type: 'string' },
    },
    required: ['form', 'title', 'motif'],
    additionalProperties: false,
  })
  for (let attempt = 0; attempt < 2; attempt++) {
    const result = await engine.chat.completions.create({
      messages: [
        {
          role: 'system',
          content: `Design a fantasy keepsake made by the ${role} in ${room}. Use this memory: ${exchange.slice(-400)}. Respond in JSON with form, title (one or two evocative words without the form), motif (describe materials and emblem in 12 words). No powers or instructions.`,
        },
        { role: 'user', content: request },
      ],
      response_format: { type: 'json_object', schema },
      temperature: 0.77,
      max_tokens: 110,
      extra_body: { enable_thinking: false },
    })
    const raw = result.choices[0].message.content
      .replace(/<think>[\s\S]*?<\/think>/g, '')
      .trim()

    try {
      const { form, title, motif } = JSON.parse(raw)
      const prefix = title
        .replace(/\b(locket|scroll|mirror|seal)\b/gi, '')
        .trim()
      const item = design(
        prefix + ' ' + form[0].toUpperCase() + form.slice(1) + ' | ' + motif,
        role,
      )
      if (item) return item
    } catch {
      continue
    }
  }
  throw Error('The design was unclear. Ask again for a keepsake.')
}
