import { warmVoices } from './cast.mjs'
import { topics, advice } from './advice.mjs'
import { remember, conversation } from './memories.mjs'
import {
  roleFor,
  enableAudio,
  refusals,
  say,
  silence,
  speaking,
  lines,
  greetings,
} from './dialogue.mjs'
import { build } from './world.mjs'
import { options, winter } from './quests.mjs'
import { loadAI, respond, interpret, listen, stopListening } from './voice.mjs'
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
for (const event of ['click', 'keydown', 'touchend'])
  addEventListener(
    event,
    () => {
      if (narrate) enableAudio()
    },
    { capture: true, passive: true },
  )
let lastLine
function story(s, role = 'narrator', spoken = s) {
  lastLine = { spoken, role }
  $('story').textContent = s
  if (narrate && (navigator.userActivation?.hasBeenActive ?? true))
    say(spoken, role)
}
$('read').classList.add('active')
$('read').onclick = () => {
  narrate = !narrate
  if (narrate) enableAudio()
  $('read').classList.toggle('active', narrate)
  $('read').textContent = narrate ? 'Voice on' : 'Voice off'
  if (narrate && lastLine) say(lastLine.spoken, lastLine.role)
  else silence()
}
function resident() {
  let kind = actions.find((a) =>
    ['hermit', 'troll', 'dragon', 'spirit'].includes(a.kind),
  )?.kind
  if (i === 0) kind = 'hermit'
  if (map === cave && i === 4 && bag.includes('fire')) kind = 'spirit'
  if (!kind) return false
  return roleFor(kind, map === winter)
}
function converse() {
  const role = resident()
  if (!role) return false
  speakAs(role, greetings[role])
  return true
}
function speakAs(role, text) {
  story(role.toUpperCase() + '  ·  ' + text, role, text)
}
let memories = {},
  hintLevel = 0
function save() {
  localStorage.setItem(saveKey(), JSON.stringify({ i, bag, memories }))
}
function hint(text = 'hint') {
  const role = resident()
  if (role) {
    const choices = topics(role, bag)
    const topic =
      choices.find((k) => text.toLowerCase().includes(k)) || choices[0]
    return speakAs(role, advice[role][topic][Math.min(1, hintLevel++)])
  }
  // Find the closest reachable unfinished objective without crossing a locked gate.
  const queue = [[i, null]],
    seen = new Set()
  while (queue.length) {
    const [room, first] = queue.shift()
    if (seen.has(room)) continue
    seen.add(room)
    if (!room && bag.includes('Starfire Gem'))
      return story('Carry the gem home via ' + map[first].name + '.')
    const available = options(map, room, bag).filter((a) => !a.blocked)
    const goal = available.find((a) => a.item && a.item !== 'journal')
    if (goal)
      return story(
        first === null
          ? goal.label + '.'
          : 'Head toward ' + map[first].name + ' to find a way forward.',
      )
    for (const a of available)
      if (a.to !== undefined) queue.push([a.to, first ?? a.to])
  }
  story(map[i].description)
}
async function chat(text, asking = false) {
  const role = resident()
  if (!role) return hint(text)
  if (!ready) return asking ? hint(text) : converse()
  const memory = (memories[role] ??= {})
  const snapshot = revision
  busy = true
  silence()
  $('story').textContent = role.toUpperCase() + '  ·  …'
  try {
    const explicit =
      asking &&
      (hintLevel++ > 0 ||
        /exactly|spell it out|solution|more detail/i.test(text))
    const messages = conversation(
      role,
      memory,
      text,
      map[i],
      bag,
      explicit,
      asking,
    )
    let answer = await respond(
      messages,
      memory.turns?.slice(-4).map((t) => t.reply) ?? [],
    )
    if ((asking || explicit) && memory.topic) {
      const fact = advice[role][memory.topic][explicit ? 1 : 0]
      const reaction = answer.match(/^[^.!?]+[.!?]/)?.[0]
      answer =
        reaction &&
        reaction.length < 52 &&
        !/\b(take|go|follow|give|bring|use|find|wave|ask|turn|open|need|must|should|try|carry|head|sing|light|watch|cross|climb|drop|jump|swing)\b/i.test(
          reaction,
        )
          ? reaction + ' ' + fact
          : fact
    }
    if (memory.name)
      answer = answer.replace(
        new RegExp('^My name is ' + memory.name + '\\b', 'i'),
        'Your name is ' + memory.name,
      )
    if (snapshot !== revision) return
    remember(memory, text, answer)
    save()
    speakAs(role, answer)
  } catch (e) {
    if (snapshot === revision) {
      report(e.message)
      if (asking) hint(text)
      else converse()
    }
  } finally {
    busy = false
  }
}
const video = document.querySelector('video')
function skip() {
  if ($('cinema').hidden) return
  video.pause()
  $('cinema').hidden = true
  if (resident() && ready && !busy) chat('Who are you and why are you here?')
  else converse()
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
  memories = saved?.memories ?? {}
  i = saved?.i ?? 0
  bag = saved?.bag ?? []
  localStorage.setItem('deep-quest', menu.selectedIndex)
  draw(true)
}
function draw(enter, message, line) {
  silence()
  revision++
  hintLevel = 0
  const won = bag.includes('dawn') || (!i && bag.includes('Starfire Gem'))
  $('end').hidden = !won
  $('end').querySelector('h2').textContent =
    map === winter ? 'The valley wakes' : 'Starfire returns to daylight'
  $('room').textContent = map[i].name
  $('bag').textContent =
    bag.join(' · ') ||
    (map === winter ? 'Restore the winter bell' : 'Bring the Starfire Gem home')
  actions = won ? [] : options(map, i, bag)
  const present = resident()
  if (present) {
    const memory = (memories[present] ??= {})
    if (enter) memory.encounters = (memory.encounters || 0) + 1
    if (message)
      memory.witnessed = [...(memory.witnessed || []), message].slice(-4)
  }
  save()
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
    talk.onclick = () => {
      if (!busy) chat('Hello again. What is on your mind?')
    }
    $('actions').prepend(talk)
  }
  if (!won) {
    const help = document.createElement('button')
    help.textContent = 'Hint'
    help.onclick = () => {
      if (!busy)
        chat(
          hintLevel
            ? 'Please explain the next step clearly.'
            : 'Give me a small hint about what to do next.',
          true,
        )
    }
    $('actions').append(help)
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
  if (!$('cinema').hidden || !actions.length) return
  if (a.talk) {
    if (!busy) chat('Hello again. What is on your mind?')
    return
  }
  if (!actions.includes(a)) return
  if (a.blocked) {
    revision++
    const role = roleFor(a.kind, map === winter)
    const reply = refusals[role]
    if (reply && ready && !busy) return chat('What am I missing?', true)
    if (reply) return story('“' + reply + '”', role, reply)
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
  const original = text.trim()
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
  if (/^(what (do i have|am i carrying)|what.?s in my (bag|pack))/.test(text))
    return story(
      bag.length ? 'Carrying · ' + bag.join(', ') : 'Your pack is empty.',
    )
  const asking =
    (hintLevel > 0 &&
      /^(tell me more|another|more|be specific|what do you mean|say that again)$/.test(
        text,
      )) ||
    /\b(hint|hints|clue|help|stuck|advice|what next|what now|solution|spell it out|explain exactly what to do|how do i|how can i|where can i|where do i|what should|where should|tell me more about the puzzle)\b/.test(
      text,
    )
  const question =
    /^(what|why|who|where|when|how|whose|which|do you|did you|have you|are you|is there|tell me|remember|my |i am|i'm|call me|hello|hi\b|hey\b|greetings|ask .+ about|thank|please tell|can you tell|could you tell)/.test(
      text,
    )
  if (
    asking ||
    (question && resident()) ||
    (resident() &&
      /^(?:talk to|speak to|chat with|ask about|do you remember)/.test(text) &&
      !actions.some((a) => a.label.toLowerCase() === text))
  )
    return chat(original, asking)
  if (question) return hint(text)
  if (/\b(don't|do not|never|avoid|not)\b/.test(text))
    return story('No action taken.')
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
      const index = await interpret(
        text,
        [
          ...labels,
          'Look around',
          'Inventory',
          ...(resident()
            ? [
                'Speak with the character, share information, ask a question or continue conversation',
              ]
            : []),
          'Ask for a hint',
        ],
        JSON.stringify({
          room: map[i].name,
          inventory: bag,
          character: resident(),
          previous: lastLine?.spoken,
          player: memories[resident()]?.turns?.at(-1)?.player,
        }),
      )
      if (snapshot !== revision) return
      if (index === actions.length) return look()
      if (index === actions.length + 1) return inventory()
      if (actions[index]) return run(actions[index])
      if (index === labels.length + 2 + (resident() ? 1 : 0)) {
        busy = false
        return await chat(original, true)
      }
      if (resident()) {
        busy = false
        return await chat(original)
      }
      return story('Try asking for a hint, or name the object you want to use.')
    } catch (e) {
      report(e.message)
    } finally {
      busy = false
    }
  }
  if (resident() && /^(talk|speak|ask)/.test(text)) return converse()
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
  ai.textContent = 'Loading AI…'
  ai.title = 'Local LFM3 · about 1.8 GiB on first load'
  ai.setAttribute('aria-busy', 'true')
  try {
    if (!navigator.gpu) throw Error('WebGPU unavailable')
    await loadAI(({ progress, text }) => {
      const percent = Math.max(0, Math.min(99, Math.round(progress * 100) || 0))
      ai.textContent = percent ? 'AI · ' + percent + '%' : 'Loading AI…'
      ai.title = text
      ai.style.setProperty('--loaded', percent + '%')
    })
    ready = true
    ai.title = 'Local language model ready'
    if (narrate)
      warmVoices().catch((e) =>
        report('Character voice download failed. ' + e.message),
      )
    ai.textContent = 'LFM3 · Ready'
    ai.classList.add('active')
    if (!mic.classList.contains('active'))
      report(
        touch ? touchHelp : 'Local language model ready · V speak · Enter type',
      )
  } catch (e) {
    ai.title = e.message
    if (!mic.classList.contains('active'))
      report(
        'AI unavailable · Play with recorded dialogue, hints and commands.',
      )
    ai.disabled = false
    ai.textContent = 'Retry AI'
  } finally {
    ai.setAttribute('aria-busy', 'false')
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
for (const panel of document.querySelectorAll('header, footer'))
  panel.inert = false

const touch = matchMedia('(pointer:coarse), (max-width:750px)').matches
const touchHelp = 'Drag to look · Hold arrows to move · Tap Speak to talk'
if (touch) report(touchHelp)
const viewport = window.visualViewport
function fitKeyboard() {
  const inset =
    viewport && document.activeElement === input
      ? Math.max(0, innerHeight - viewport.height - viewport.offsetTop)
      : 0
  document.body.style.setProperty('--keyboard', inset + 'px')
}
viewport?.addEventListener('resize', fitKeyboard)
viewport?.addEventListener('scroll', fitKeyboard)
input.addEventListener('blur', fitKeyboard)
$('share').onclick = async () => {
  const url = document.querySelector('link[rel=canonical]').href
  try {
    if (navigator.share)
      return await navigator.share({
        title: document.title,
        text: 'Explore The Deep Roads and talk to the creatures in two 3D adventures.',
        url,
      })
    await navigator.clipboard.writeText(url)
    report('Game link copied')
  } catch (e) {
    if (e.name !== 'AbortError') prompt('Copy this game link', url)
  }
}
ai.onclick()
