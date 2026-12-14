import { say, silence, speaking, lines, greetings } from './dialogue.mjs'
import { build } from './world.mjs'
import { options, winter } from './quests.mjs'
import { mirror, loadAI, interpret, listen, stopListening } from './voice.mjs'
const $ = (id) => document.getElementById(id)
const cave = (await (await fetch('./default_cave.json')).json()).locations
const menu = $('quest'),
  input = $('command'),
  ai = $('ai'),
  mic = $('mic')
let map,
  i,
  bag,
  actions,
  ready = false,
  busy = false,
  revision = 0
const report = (s) => ($('status').textContent = s)
let narrate = true
let lastLine
function story(s, role = 'narrator', spoken = s) {
  lastLine = { spoken, role }
  $('story').textContent = s
  if (narrate && navigator.userActivation.hasBeenActive) say(spoken, role)
}
$('read').classList.add('active')
$('read').onclick = () => {
  narrate = !narrate
  $('read').classList.toggle('active', narrate)
  $('read').textContent = narrate ? 'Voice on' : 'Voice off'
  if (narrate && lastLine) say(lastLine.spoken, lastLine.role)
  else silence()
}
function converse() {
  let kind = actions.find((a) =>
    ['hermit', 'troll', 'dragon', 'spirit'].includes(a.kind),
  )?.kind
  if (i === 0) kind = 'hermit'
  if (map === cave && i === 4 && bag.includes('fire')) kind = 'spirit'
  if (!kind) return false
  const name =
    map === winter
      ? { hermit: 'keeper', troll: 'giant', dragon: 'wyrm', spirit: 'well' }[
          kind
        ]
      : kind
  story(name.toUpperCase() + '  ·  ' + greetings[name], kind, greetings[name])
  return true
}
const video = document.querySelector('video')
function skip() {
  if ($('cinema').hidden) return
  video.pause()
  $('cinema').hidden = true
  converse()
}
video.onended = $('skip').onclick = skip
video.onerror = () => {
  skip()
  report('Could not play the scene. The adventure continues.')
}
function cinematic() {
  silence()
  $('cinema').hidden = false
  const film = map === winter ? 'frostwyrm' : 'starfire'
  video.poster = 'realm/art/' + film + '.png'
  video.src = 'realm/art/' + film + '.mp4'
  video.volume = 0.42
  video.muted = !narrate
  video.play().catch(() => {
    if (!$('cinema').hidden) {
      video.muted = true
      video.play().catch(skip)
    }
  })
}
const saveKey = () => 'deep-roads-1-' + menu.selectedIndex
function start(reset = false) {
  map = menu.selectedIndex ? winter : cave
  const saved = reset ? null : JSON.parse(localStorage.getItem(saveKey()))
  i = saved?.i ?? 0
  bag = saved?.bag ?? []
  localStorage.setItem('deep-quest', menu.selectedIndex)
  draw(true)
}
function draw(enter, message, line) {
  revision++
  localStorage.setItem(saveKey(), JSON.stringify({ i, bag }))
  const won = bag.includes('dawn') || (!i && bag.includes('Starfire Gem'))
  $('end').hidden = !won
  $('end').querySelector('h2').textContent =
    map === winter ? 'The valley wakes' : 'Starfire returns to daylight'
  $('room').textContent = map[i].name
  $('bag').textContent =
    bag.join(' · ') ||
    (map === winter ? 'Restore the winter bell' : 'Bring the Starfire Gem home')
  actions = won ? [] : options(map, i, bag)
  const friendly =
    (!i && bag.includes(map === winter ? 'lullaby' : 'torch')) ||
    (i === 4 && map === cave && bag.includes('fire'))
  $('actions').replaceChildren(
    ...actions.map((a) => {
      const b = document.createElement('button')
      b.textContent = a.label
      b.onclick = () => run(a)
      return b
    }),
  )
  if (friendly && !won) {
    const talk = document.createElement('button')
    talk.textContent =
      i === 4
        ? 'Talk to spirit'
        : map === winter
          ? 'Talk to keeper'
          : 'Ask hermit'
    talk.onclick = converse
    $('actions').prepend(talk)
  }
  if (line)
    story(
      '“' + line[1] + '” ' + (message.includes('“') ? '' : message),
      ...line,
    )
  else story(message || map[i].description)
  if (won) stopListening()
  build(i, map === winter, bag, actions, run, enter)
}
function run(a) {
  if (!$('cinema').hidden || !actions.includes(a)) return
  if (a.blocked) {
    const reply = {
      dragon:
        map === winter
          ? 'The note you lack lies beneath the ice. Find the well.'
          : 'You carry no enchanted blade. The forge will answer your flint.',
      troll:
        map === winter
          ? 'Bring me the keeper’s lullaby.'
          : 'No fire? Then you shall not cross. Ask the hermit if you dare.',
      spirit: 'Bring me a silver pear from the orchard.',
    }[a.kind]
    if (reply) return story('“' + reply + '”', a.kind, reply)
    return story(a.blocked)
  }
  if (a.to !== undefined) {
    i = a.to
    draw(true)
    if (actions.some((x) => x.kind === 'dragon')) cinematic()
  } else {
    bag.push(a.item)
    draw(false, a.message, lines[a.item])
  }
}
async function send(text) {
  text = text
    .toLowerCase()
    .trim()
    .replace(/[.!?]+$/, '')
  if (!text || !actions.length || !$('cinema').hidden) return
  if (busy) {
    input.value = text
    return report(
      'Finishing the previous command. Your next command is in the text field.',
    )
  }
  if (/\b(don't|do not|never|avoid|not)\b/.test(text))
    return story('No action taken.')
  if (
    /^(hello|hi\b|greetings|who are you|what do you want|ask hermit|speak to|talk to)/.test(
      text,
    ) &&
    !actions.some((a) => a.kind === 'hermit' && /talk|speak/.test(text)) &&
    converse()
  )
    return
  const look = () => story(map[i].description)
  const inventory = () =>
    story(bag.length ? 'Carrying · ' + bag.join(', ') : 'Your pack is empty.')
  if (/^look( around)?[.!?]?$/.test(text)) return look()
  if (/^inventory|^bag$/.test(text)) return inventory()
  if (
    map === cave &&
    i === 0 &&
    /some light|a light|light source/.test(text) &&
    !bag.includes('torch')
  )
    return run(actions.find((a) => a.kind === 'hermit'))
  // Match the unique object the player described even when speech recognition misses its name.
  if (
    i === 0 &&
    map === cave &&
    !bag.includes('rope') &&
    /\b(coil|cord|rope)\b/.test(text) &&
    /\b(pick|take|get|grab|collect|carry|fetch)\b/.test(text)
  )
    return run(actions.find((a) => a.item === 'rope'))
  const exact = actions.find(
    (a) => a.label.replace('→ ', '').toLowerCase() === text,
  )
  if (exact) return run(exact)
  const snapshot = revision
  if (ready) {
    busy = true
    try {
      const labels = actions.map((a) =>
        a.label === 'Talk to hermit'
          ? 'Ask old hermit for advice or a light (torch)'
          : a.label.replace('→ ', 'Go to '),
      )
      const index = await interpret(text, [
        ...labels,
        'Look around',
        'Inventory',
      ])
      if (snapshot !== revision) return
      if (index === actions.length) return look()
      if (index === actions.length + 1) return inventory()
      if (actions[index]) return run(actions[index])
    } catch (e) {
      report(e.message)
    } finally {
      busy = false
    }
  }
  const matches = actions.filter((a) => a.test.test(text))
  if (matches.length === 1) return run(matches[0])
  story('Which action do you mean? Choose one above or try different words.')
}
menu.selectedIndex = Number(localStorage.getItem('deep-quest') || 0)
menu.onchange = () => start()
$('reset').onclick = () => {
  if (confirm('Restart this expedition and clear its progress?')) start(true)
}
$('next').onclick = () => {
  menu.selectedIndex = 1 - menu.selectedIndex
  start()
}
document.querySelector('form').onsubmit = (e) => {
  e.preventDefault()
  const text = input.value
  input.value = ''
  send(text)
  input.blur()
}
mic.onclick = () => {
  silence()
  listen(
    mic,
    report,
    send,
    () => speaking() || busy || !$('cinema').hidden || document.hidden,
    () => revision,
  )
}
addEventListener('pagehide', () => {
  stopListening()
  silence()
})
ai.onclick = async () => {
  ai.disabled = true
  ai.textContent = 'Loading LFM3…'
  try {
    await loadAI((text) => {
      if (!mic.disabled && mic.textContent === '◉ Speak')
        report(text.split('. It can')[0])
    })
    ready = true
    ai.textContent = 'LFM3 · Ready'
    ai.classList.add('active')
    if (!mic.classList.contains('active'))
      report('Local language model ready · V speak · Enter type')
  } catch (e) {
    report('AI unavailable · ' + e.message)
    ai.disabled = false
    ai.textContent = 'Retry AI'
  }
}
addEventListener('keydown', (e) => {
  if (!$('cinema').hidden) {
    if (e.key === 'Escape') skip()
    return
  }
  if (e.repeat || e.target.matches('input,select,button')) return
  if (e.code === 'KeyV') mic.click()
  if (e.code === 'Enter') {
    e.preventDefault()
    input.focus()
  }
})
document.addEventListener('click', (e) => {
  if (e.target.matches('button')) e.target.blur()
})
start()
for (const panel of document.querySelectorAll('header, footer')) panel.inert = false
if (location.hostname === '127.0.0.1' || location.hostname === 'localhost') {
  const marker = mirror + '/resolve/main/ready'
  if ((await fetch(marker)).ok && !ai.disabled) ai.click()
}
