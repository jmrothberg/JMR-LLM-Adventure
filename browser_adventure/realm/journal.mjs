const el = (id) => document.getElementById(id)
const bubble = el('thought'),
  dialog = el('journal'),
  paint = el('paint')
let pages = [],
  selected,
  live,
  timer,
  worker,
  job,
  queue = [],
  enabled = localStorage.getItem('deep-paint') === 'on',
  status = '',
  action
const urls = new Map()
const cache = () => caches.open('deep-illustrations-v1')
const key = (p) => new URL('./visions/' + p.id, import.meta.url).href
const src = (p) => urls.get(p.id) || 'realm/art/' + p.vista + '.png'
const label = () => {
  el('book').textContent = pages.length
    ? 'Journal · ' + pages.length
    : 'Journal'
}
function progress() {
  paint.textContent = enabled ? 'Pause local art' : 'Enable local art · 3.9 GB'
  el('paintStatus').textContent =
    status ||
    (enabled
      ? 'Bonsai · New memories are painted on this device.'
      : 'The room artwork is shown until you enable Diffusers.js. The first download needs about 3.9 GB and WebGPU.')
  if (live)
    bubble.querySelector('span').textContent = urls.has(live.id)
      ? 'View memory'
      : enabled
        ? 'Painting…'
        : 'Illustrate'
}
function stop(message) {
  worker?.terminate()
  worker = job = null
  queue = []
  enabled = false
  localStorage.removeItem('deep-paint')
  status = message
  progress()
}
function next() {
  if (job || !enabled || !queue.length) return
  if (!navigator.gpu)
    return stop(
      'Local art needs WebGPU. Journal entries and keepsakes still work.',
    )
  job = queue.shift()
  status = 'Preparing local art…'
  progress()
  if (!worker) {
    try {
      worker = new Worker(new URL('./paint.mjs', import.meta.url), {
        type: 'module',
      })
    } catch (e) {
      return stop('Local painting unavailable · ' + e.message)
    }
    worker.onerror = (e) =>
      stop(e.message || 'Local art unavailable. You can retry.')
    worker.onmessage = async ({ data }) => {
      if (data.status) {
        status = data.status
        progress()
        return
      }
      if (data.error) return stop('Painting paused · ' + data.error)
      const p = job
      job = null
      if (pages.includes(p)) {
        display(p, data.blob)
        try {
          await (await cache()).put(key(p), new Response(data.blob))
        } catch {
          status = 'Storage full. This picture is available for this session.'
        }
      }
      if (enabled) {
        if (!status.startsWith('Storage')) status = ''
        progress()
        next()
      }
    }
  }
  worker.postMessage({
    seed: parseInt(job.id.slice(0, 7), 16),
    prompt: job.prompt,
  })
}
function schedule(p) {
  if (!enabled || !p || urls.has(p.id) || p === job) return
  queue = queue.filter((x) => x !== p)
  queue.unshift(p)
  next()
}
function display(p, blob) {
  if (!pages.includes(p) || urls.has(p.id)) return
  const url = URL.createObjectURL(blob)
  urls.set(p.id, url)
  if (selected === p) el('plate').src = url
  if (live === p) showThought(p)
  document.dispatchEvent(
    new CustomEvent('illustrated', { detail: { page: p, url } }),
  )
  if (p.relic)
    document.dispatchEvent(
      new CustomEvent('relicart', { detail: { role: p.relic, url } }),
    )
}
export function resetJournal(list, clear, handle) {
  if (clear && globalThis.caches)
    for (const p of pages)
      cache()
        .then((c) => c.delete(key(p)))
        .catch(() => {})
  for (const url of urls.values()) URL.revokeObjectURL(url)
  urls.clear()
  queue = []
  pages = list
  action = handle
  selected = null
  hideThought()
  label()
  if (!globalThis.caches) return
  for (const p of pages)
    cache()
      .then((c) => c.match(key(p)))
      .then(async (r) => {
        if (r) display(p, await r.blob())
      })
      .catch(() => {})
}
export function illustration(role) {
  return urls.get(pages.find((p) => p.relic === role)?.id)
}
export function hideThought() {
  clearTimeout(timer)
  live = null
  bubble.hidden = true
}
function showThought(p) {
  clearTimeout(timer)
  live = p
  bubble.dataset.role = p.role
  bubble.querySelector('img').src = src(p)
  bubble.style.opacity = '1'
  bubble.hidden = false
  progress()
  timer = setTimeout(
    () => {
      bubble.style.opacity = '0'
      timer = setTimeout(hideThought, 750)
    },
    enabled && !urls.has(p.id) ? 90000 : 14000,
  )
}
export function entry({
  role,
  title,
  text,
  room,
  vista,
  scene,
  relic,
  kind = 'Memory',
}) {
  let page = pages.find(
    (p) => p.title === title && p.text === text && p.room === room,
  )
  if (!page) {
    page = {
      id: crypto.randomUUID(),
      role,
      title,
      text,
      room,
      vista,
      relic,
      kind,
      prompt:
        'Luminous high fantasy oil painting, cinematic light, intricate detail, no lettering. ' +
        room +
        '. ' +
        scene,
    }
    pages.push(page)
    label()
  }
  if (role) showThought(page)
  schedule(page)
  return page
}
export function painting(page) {
  return { data: page, url: src(page) }
}
export function open(p) {
  selected = p
  el('plate').hidden = !p
  if (p) el('plate').src = src(p)
  const portal = el('enterArt')
  portal.hidden = p?.kind !== 'Hidden memory'
  portal.onclick = () => {
    dialog.close()
    document.dispatchEvent(new CustomEvent('gallery', { detail: p }))
  }
  el('caption').textContent = p ? p.kind + ' · ' + p.room : 'Field notes'
  el('subject').textContent = p?.title || 'Your first memory'
  el('passage').textContent =
    p?.text ||
    'Talk to a creature to record a memory. Ask for a keepsake, collect it, then use it to find a hidden story.'
  const btn = el('relicAction')
  const item = p?.relic && action(p.relic, false)
  btn.hidden = !item
  if (item) {
    btn.textContent = item
    btn.onclick = () => {
      dialog.close()
      action(p.relic, true)
    }
  }
  el('pages').replaceChildren(
    ...pages
      .slice()
      .reverse()
      .map((x) => {
        const b = document.createElement('button')
        b.classList.toggle('active', x === p)
        b.textContent = x.title
        b.onclick = () => open(x)
        return b
      }),
  )
  progress()
  schedule(p)
  if (!dialog.open) dialog.showModal()
}
export function browse() {
  open(pages.at(-1))
}
el('book').onclick = browse
el('closeJournal').onclick = () => dialog.close()
bubble.onclick = () => open(live)
paint.onclick = () => {
  if (enabled) return stop('Local painting paused. Your pictures are saved.')
  enabled = true
  localStorage.setItem('deep-paint', 'on')
  status = ''
  progress()
  schedule(selected)
}
