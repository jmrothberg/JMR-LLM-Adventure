import {
  entry,
  open,
  painting,
  illustration,
  browse,
  hideThought,
  resetJournal,
} from './journal.mjs'
import { legends, route, witness } from './relics.mjs'
import { cast, warmVoices } from './cast.mjs'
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
import { build, gallery } from './world.mjs'
import { options, winter } from './quests.mjs'
import {
  invent,
  loadAI,
  respond,
  interpret,
  listen,
  stopListening,
} from './voice.mjs'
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
  note(role, text)
  story(role.toUpperCase() + '  ·  ' + text, role, text)
}
let memories = {},
  hintLevel = 0
let pages = [],
  relics = []
function record(details) {
  const vista = (
    map === winter
      ? ['winter', 'orchard', 'well', 'choir']
      : ['mouth', 'grove', 'crypt', 'river', 'forge', 'vault']
  )[i]
  const page = entry({ room: map[i].name, vista, ...details })
  save()
  return page
}
function note(role, text) {
  const identity = cast[role][3].split('.')[0]
  record({
    role,
    title: identity,
    text,
    scene: identity + ' remembers: ' + text,
  })
}
function possessions() {
  return [...bag, ...relics.filter((r) => r.carried).map((r) => r.name)]
}
function ground() {
  return relics.find((r) => !r.carried && r.origin === i)
}
function relicButton(item) {
  if (!item.carried) return item.origin === i ? 'Take ' + item.name : null
  return 'Use ' + item.name
}
function journalAction(role, apply) {
  if (inGallery) return
  const item = relics.find((r) => r.role === role)
  if (!item) return
  if (!apply) return relicButton(item)
  if (item.carried) useRelic(item)
  else collect(item)
}
async function createRelic(request) {
  const role = resident()
  if (!role) return story('Ask a creature for a keepsake when you meet one.')
  if (relics.some((r) => r.role === role))
    return story(
      'This creature’s keepsake is already recorded in your journal.',
    )
  if (!ready)
    return report(
      'Keepsakes need the local language model. Try again when LFM3 is ready.',
    )
  if (busy) return
  const snapshot = revision
  const memory = memories[role]
  busy = true
  report('Designing a keepsake with ' + role + '…')
  try {
    const exchange = memory.turns?.at(-1)
    const item = await invent(
      role,
      map[i].name,
      exchange ? exchange.player + ' ' + exchange.reply : cast[role][3],
      request,
    )
    if (snapshot !== revision) return
    item.origin = i
    relics.push(item)
    const text =
      'The ' +
      role +
      ' made ' +
      item.name +
      '. ' +
      item.motif +
      '. It resonates in ' +
      map[item.target].name +
      '.'
    witness(memories, role, text)
    draw(false, text)
    record({
      role,
      title: item.name,
      text,
      relic: role,
      kind: 'Keepsake',
      scene:
        'Close-up of a single ' +
        item.name +
        ', ' +
        item.motif +
        ' on dark velvet, centered.',
    })
    report('Tap the floating keepsake to take it.')
  } catch (e) {
    if (snapshot === revision) report(e.message)
  } finally {
    busy = false
  }
}
function collect(item) {
  if (!relics.includes(item) || item.carried || item.origin !== i) return
  item.carried = true
  report('Open Journal to use your keepsake.')
  const event =
    'The traveler took ' + item.name + ', made by the ' + item.role + '.'
  witness(memories, item.role, event)
  witness(memories, resident(), event)
  draw(
    false,
    'You take ' +
      item.name +
      '. Use it in ' +
      map[item.target].name +
      ' to reveal its memory.',
  )
}
function useRelic(item) {
  if (!item.carried) return
  revision++
  const who = resident()
  const event =
    'The traveler owns and used ' +
    item.name +
    ' from the ' +
    item.role +
    ' in ' +
    map[i].name +
    '.'
  witness(memories, who, event)
  witness(memories, item.role, event)
  if (item.target !== i) {
    report('Use this keepsake again at its destination.')
    const path = route(map, i, item.target, bag, options)
    const text =
      item.name +
      ' points toward ' +
      map[item.target].name +
      '. ' +
      (path
        ? 'Follow the light through ' + map[path[0]].name + '.'
        : 'The way is still sealed. Ask for a hint.')
    for (const b of $('actions').children)
      b.classList.toggle(
        'guide',
        !!path && b.textContent === '→ ' + map[path[0]].name,
      )
    save()
    return story(text)
  }
  const [, scene, text] = legends[item.role]
  item.used = true
  witness(memories, who, 'The keepsake revealed: ' + text)
  witness(memories, item.role, 'The keepsake revealed: ' + text)
  record({
    role: who || undefined,
    title: item.name + ' · Echo',
    kind: 'Hidden memory',
    text,
    scene,
  })
  report('Open the hidden memory in Journal to step through its painting.')
  story(text)
  if (!who) browse()
}
function keepsakeCommand(text, original) {
  if (/^(open |read |show (my )?)?(my )?journal$/.test(text)) {
    browse()
    return true
  }
  if (
    /^(?:please )?(?:make|create|craft|invent|give|design|conjure|can you make|could you make|ask for|may i have|can i have)\b/.test(
      text,
    ) &&
    /\b(keepsake|artifact|relic|locket|scroll|mirror|seal|souvenir|memento)\b/.test(
      text,
    )
  ) {
    return createRelic(original)
  }
  const match = text.match(
    /^(take|pick up|grab|get|use|show|activate|hold up) (?:the |my )?(.+)$/,
  )
  if (!match) return false
  const pickup = ['take', 'pick up', 'grab', 'get'].includes(match[1])
  const name = match[2].split(' to ')[0]
  const found = relics.filter(
    (r) =>
      (pickup ? r === ground() : r.carried) &&
      [r.name.toLowerCase(), r.form, 'artifact', 'keepsake', 'relic'].includes(
        name,
      ),
  )
  if (!found.length) return false
  if (found.length > 1) browse()
  else if (pickup) collect(found[0])
  else useRelic(found[0])
  return true
}

function save() {
  localStorage.setItem(
    saveKey(),
    JSON.stringify({ i, bag, memories, pages, relics }),
  )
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
    const known = relics.filter((item) =>
      memory.relics?.some((event) => event.includes(item.name)),
    )
    const subject =
      known.find(
        (item) =>
          text.toLowerCase().includes(item.name.toLowerCase()) ||
          text.toLowerCase().includes(item.form),
      ) ?? known.at(-1)
    const recall =
      subject &&
      !asking &&
      /keepsake|artifact|relic|mirror|locket|seal|scroll|memento|who made|what did i use/i.test(
        text,
      )
    const messages = conversation(
      role,
      memory,
      text,
      map[i],
      bag,
      explicit,
      asking,
    )
    if (recall)
      messages[0].content +=
        ' Give a brief sensory impression of this object only: ' +
        subject.motif +
        '. Its name and provenance will be supplied separately. Do not speculate about makers or owners.'
    let answer = await respond(
      messages,
      memory.turns?.slice(-4).map((t) => t.reply) ?? [],
    )
    if (recall) {
      const maker = subject.role === role ? 'I' : 'The ' + subject.role
      const ownership = subject.carried
        ? 'You carry it.'
        : 'It waits in ' + map[subject.origin].name + '.'
      const history = memory.relics.findLast((event) =>
        event.includes('used ' + subject.name + ' from'),
      )
      const detail = answer.split(/[.!?]/)[0]
      answer =
        maker +
        ' made ' +
        subject.name +
        '. ' +
        (history ? 'You used it in ' + history.split(' in ').at(-1) : ownership)
      if (
        detail &&
        detail.length < 85 &&
        !/made|gave|crafted|gift|belong|called|mine|yours|named|creator|used|maker|you|\bI\b|\bmy\b| ,/i.test(
          detail,
        )
      )
        answer += ' ' + detail + '.'
    }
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
let inGallery = false
function leaveGallery() {
  inGallery = false
  draw(true)
}
document.addEventListener('gallery', ({ detail: page }) => {
  if (!pages.includes(page)) return
  if (inGallery) return
  revision++
  inGallery = true
  silence()
  hideThought()
  $('end').hidden = true
  $('room').textContent = map === winter ? 'Hall of Thaw' : 'Lantern Gallery'
  $('actions').replaceChildren()
  const exit = document.createElement('button')
  exit.textContent = 'Return to ' + map[i].name
  exit.onclick = leaveGallery
  $('actions').append(exit)
  const shown = new Set([painting(page).url])
  const other = pages
    .slice()
    .reverse()
    .filter((p) => {
      const url = painting(p).url
      if (shown.has(url)) return false
      shown.add(url)
      return true
    })
    .slice(0, 4)
  other.splice(Math.floor(other.length / 2), 0, page)
  gallery(map === winter, other.map(painting), leaveGallery, open)
  story(
    'The painting opens onto a hidden gallery. Touch a frame to read its memory, or turn around to find the way back.',
  )
})

function start(reset = false) {
  inGallery = false
  map = menu.selectedIndex ? winter : cave
  const saved = reset ? null : JSON.parse(localStorage.getItem(saveKey()))
  memories = saved?.memories ?? {}
  relics = saved?.relics ?? []
  pages = saved?.pages ?? []
  resetJournal(pages, reset, journalAction)
  i = saved?.i ?? 0
  bag = saved?.bag ?? []
  localStorage.setItem('deep-quest', menu.selectedIndex)
  draw(true)
}
function draw(enter, message, line) {
  silence()
  hideThought()
  revision++
  hintLevel = 0
  const won = bag.includes('dawn') || (!i && bag.includes('Starfire Gem'))
  $('end').hidden = !won
  $('end').querySelector('h2').textContent =
    map === winter ? 'The valley wakes' : 'Starfire returns to daylight'
  $('room').textContent = map[i].name
  $('bag').textContent =
    possessions().join(' · ') ||
    (map === winter ? 'Restore the winter bell' : 'Bring the Starfire Gem home')
  actions = won ? [] : options(map, i, bag)
  const present = resident()
  if (present) {
    const memory = (memories[present] ??= {})
    if (enter) {
      memory.encounters = (memory.encounters || 0) + 1
      for (const item of relics)
        if (item.carried)
          witness(
            memories,
            present,
            'The traveler arrived carrying ' +
              item.name +
              ' from the ' +
              item.role +
              '.',
          )
    }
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
  const drop = ground()
  const extra = (title, onclick) => {
    const button = document.createElement('button')
    button.textContent = title
    button.onclick = onclick
    $('actions').append(button)
  }
  if (!won) {
    if (present && !relics.some((r) => r.role === present))
      extra('Ask for keepsake', () =>
        createRelic('Make a keepsake that recalls our conversation.'),
      )
    if (drop) extra(relicButton(drop), () => collect(drop))
    for (const item of relics)
      if (item.carried && item.target === i)
        extra(relicButton(item), () => useRelic(item))
  }
  if (line) note(...line)
  if (line)
    story(
      '“' + line[1] + '” ' + (message.includes('“') ? '' : message),
      ...line,
    )
  else story(message || map[i].description)
  if (message && bag.includes('journal') && i === 2)
    record({
      title: 'The traveler’s journal',
      kind: 'Found page',
      text: message,
      scene: message,
    })
  if (won) {
    stopListening()
    if (!pages.some((p) => p.kind === 'Finale')) {
      const echoes = relics.filter((r) => r.used).map((r) => r.name)
      const title = $('end').querySelector('h2').textContent
      const text =
        title +
        '. ' +
        (echoes.length
          ? 'The memory of ' + echoes.join(' and ') + ' follows you home.'
          : 'The road behind you fills with light.')
      record({
        title,
        text,
        kind: 'Finale',
        scene:
          text +
          ' ' +
          relics
            .filter((r) => r.carried)
            .map((r) => r.motif)
            .join(', '),
      })
    }
  }
  build(
    i,
    map === winter,
    bag,
    actions,
    run,
    enter,
    drop
      ? { relic: drop, label: relicButton(drop), url: illustration(drop.role) }
      : null,
  )
}
function run(a) {
  if (!$('cinema').hidden || !actions.length) return
  if (a.relic) return collect(a.relic)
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
  if (inGallery) {
    if (/return|back|leave|exit/.test(text)) leaveGallery()
    else browse()
    return
  }
  if (!text || !actions.length || !$('cinema').hidden) return
  if (busy) {
    input.value = text
    return report(
      'Finishing the previous command. Your next command is in the text field.',
    )
  }
  if (keepsakeCommand(text, original)) return
  if (/^(what (do i have|am i carrying)|what.?s in my (bag|pack))/.test(text))
    return story(
      possessions().length
        ? 'Carrying · ' + possessions().join(', ')
        : 'Your pack is empty.',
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
    story(
      possessions().length
        ? 'Carrying · ' + possessions().join(', ')
        : 'Your pack is empty.',
    )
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
  if (
    confirm(
      'Restart this expedition and clear its progress, memories and journal?',
    )
  )
    start(true)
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
    () =>
      $('journal').open ||
      speaking() ||
      busy ||
      !$('cinema').hidden ||
      document.hidden,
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
  if ($('journal').open) return
  if (inGallery && e.key === 'Escape') return leaveGallery()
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
