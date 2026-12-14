const cast = {
  hermit: ['Daniel', 0.84, 0.9],
  troll: ['Fred', 0.61, 0.81],
  dragon: ['Daniel', 0.51, 0.78],
  spirit: ['Samantha', 1.28, 0.91],
  narrator: ['Karen', 1, 0.99],
}
export const lines = {
  torch: [
    'hermit',
    'Take my torch. Wave it high when you hear the river growl.',
  ],
  lullaby: [
    'hermit',
    'A pear buys a note. Sing it with my lullaby and even winter sleeps.',
  ],
  'iron key': ['troll', 'Keep that fire away! Take my key. Just let me pass!'],
  'silver pear': [
    'troll',
    'I remember that tune. Here, take this silver pear to the well.',
  ],
  'lost note': [
    'spirit',
    'Sweet fruit, after a hundred winters! Take the last note of my song.',
  ],
  fire: ['spirit', 'The forge wakes. Take what the fire remembers.'],
  fallen: ['dragon', 'My heart breaks. The Starfire is yours.'],
  clapper: [
    'dragon',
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
let current = null,
  until = 0
export const speaking = () => !!current || performance.now() < until
export const actor = () => current?.role
export function silence() {
  current = null
  window.speechSynthesis?.cancel()
  until = performance.now() + 300
}
export function say(text, role = 'narrator') {
  silence()
  if (!window.speechSynthesis) return
  const [name, pitch, rate] = cast[role]
  const line = new SpeechSynthesisUtterance(text)
  const voices = speechSynthesis
    .getVoices()
    .filter((v) => v.localService && v.lang.startsWith('en'))
  line.voice = voices.find((v) => v.name.includes(name)) || voices[0] || null
  line.lang = line.voice?.lang || 'en-US'
  line.pitch = pitch
  line.rate = rate
  function finish() {
    if (current?.line !== line) return
    current = null
    until = performance.now() + 400
  }
  line.onend = line.onerror = finish
  current = { line, role }
  speechSynthesis.speak(line)
  setTimeout(
    () => {
      if (current?.line === line) silence()
    },
    Math.max(6000, text.length * 140),
  )
}
