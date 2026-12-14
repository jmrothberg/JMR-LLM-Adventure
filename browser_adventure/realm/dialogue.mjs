import { synthesize } from './cast.mjs'
import { advice } from './advice.mjs'
export const roleFor = (kind, ice) =>
  ice
    ? ({ hermit: 'keeper', troll: 'giant', dragon: 'wyrm', spirit: 'well' }[
        kind
      ] ?? kind)
    : kind
export const refusals = {
  wyrm: 'The note you lack lies beneath the ice. Find the well.',
  dragon: 'You carry no enchanted blade. The forge will answer your flint.',
  giant: 'Bring me the keeper’s lullaby.',
  troll: 'No fire? Then you shall not cross. Ask the hermit if you dare.',
  well: 'Bring me a silver pear from the orchard.',
}
export const lines = {
  torch: [
    'hermit',
    'Take my torch. Wave it high when you hear the river growl.',
  ],
  lullaby: [
    'keeper',
    'A pear buys a note. Sing it with my lullaby and even winter sleeps.',
  ],
  'iron key': ['troll', 'Keep that fire away! Take my key. Just let me pass!'],
  'silver pear': [
    'giant',
    'I remember that tune. Here, take this silver pear to the well.',
  ],
  'lost note': [
    'well',
    'Sweet fruit, after a hundred winters! Take the last note of my song.',
  ],
  fire: ['spirit', 'The forge wakes. Take what the fire remembers.'],
  fallen: ['dragon', 'My heart breaks. The Starfire is yours.'],
  clapper: [
    'wyrm',
    'That song… I remember the thaw. Take the clapper. Let me sleep.',
  ],
}
export const greetings = {
  hermit: 'The troll fears fire. Follow the blue mushrooms to the river.',
  troll: 'This bridge is mine. Turn back, little traveler!',
  dragon: 'I have guarded this vault since the first fire. What do you seek?',
  spirit: 'Fire remembers every hand that ever worked this forge.',
  keeper: 'The giant knows my lullaby. Sing it in the orchard.',
  giant: 'I dream of an old song. Do you remember the words?',
  wyrm: 'The wind stole a note from my song. Will you sing it back to me?',
  well: 'Bring me silver fruit and I will sing for you.',
}

export const clips = new Map([
  ...Object.entries(advice).flatMap(([role, topics]) =>
    Object.entries(topics).flatMap(([topic, pair]) =>
      pair.map((text, i) => [text, role + '-' + topic + '-' + i]),
    ),
  ),
  ...Object.entries(greetings).map(([role, text]) => [text, role + '-hello']),
  ...Object.entries(refusals).map(([role, text]) => [text, role + '-blocked']),
  ...Object.values(lines).map(([role, text]) => [text, role + '-reward']),
])
// Resume on a user gesture so replies arriving after inference can play.
let output
export function enableAudio() {
  if (!window.AudioContext) return
  output ??= new AudioContext()
  if (output.state !== 'running') output.resume().catch(() => {})
}
let current = null,
  until = 0,
  narrator
export const speaking = () => !!current || performance.now() < until
export const actor = () => current?.role
export function silence() {
  const previous = current
  current = null
  if (previous?.url) URL.revokeObjectURL(previous.url)
  if (previous?.source) previous.source.stop()
  else if (previous?.audio) previous.audio.pause()
  else if (previous) window.speechSynthesis?.cancel()
  until = performance.now() + 300
}
export function say(text, role = 'narrator') {
  silence()
  const entry = { role }
  function finish() {
    if (current !== entry) return
    if (entry.url) URL.revokeObjectURL(entry.url)
    current = null
    until = performance.now() + 400
  }
  if (role !== 'narrator') {
    const clip = clips.get(text)

    current = entry
    function play(url, pitch = 1) {
      if (output?.state === 'running') {
        fetch(url)
          .then((r) => r.arrayBuffer())
          .then((buf) => output.decodeAudioData(buf))
          .then((buffer) => {
            if (current !== entry) return
            const source = output.createBufferSource()
            source.buffer = buffer
            source.playbackRate.value = pitch
            source.connect(output.destination)
            entry.source = source
            source.onended = finish
            source.start()
          })
          .catch(finish)
        return
      }
      const audio = new Audio(url)
      entry.audio = audio
      audio.preservesPitch = false
      audio.playbackRate = pitch
      audio.onended = audio.onerror = finish
      audio.play().catch(finish)
    }
    if (clip?.startsWith(role + '-'))
      play(new URL('./voices/' + clip + '.mp3', import.meta.url).href)
    else
      synthesize(role, text)
        .then(({ blob, pitch }) => {
          if (current !== entry) return
          entry.url = URL.createObjectURL(blob)
          play(entry.url, pitch)
        })
        .catch((e) => {
          console.warn(e)
          finish()
        })
  } else {
    if (!window.speechSynthesis) return
    const line = new SpeechSynthesisUtterance(text)
    if (narrator === undefined) {
      const local = speechSynthesis
        .getVoices()
        .filter((v) => v.localService && v.lang.startsWith('en'))
      narrator = local.find((v) => v.name.includes('Karen')) ?? local[0] ?? null
    }
    line.voice = narrator
    line.lang = narrator?.lang || 'en-US'
    line.onend = line.onerror = finish
    current = entry
    speechSynthesis.speak(line)
  }
  setTimeout(
    () => {
      if (current === entry) silence()
    },
    Math.max(45000, text.length * 160),
  )
}
