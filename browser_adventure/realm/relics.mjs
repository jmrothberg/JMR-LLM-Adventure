// A relic can reveal a memory and guide travel. Only quest actions change puzzle flags.
export const legends = {
  hermit: [
    3,
    'Mira tying a copper lantern to a river piling',
    'Mira’s lantern still hangs below the bridge. In its light you see the frayed ropes and a scorch mark shaped like a giant hand.',
  ],
  troll: [
    4,
    'A young troll and his mother casting the first bridge rivets',
    'Two sets of fingerprints mark the cooling iron. Bruk’s mother stamped a tiny bridge into the key mold.',
  ],
  spirit: [
    5,
    'A smith tempering glowing metal under a dragon’s watch',
    'A smith’s mark gleams beneath the dust. Cindra left a warning here. Only the gift of the awakened forge can break the stone oath.',
  ],
  dragon: [
    0,
    'Sunrise pouring through the cave arch over an ancient procession of miners',
    'The miners left an inscription in the arch. The light was always meant to return to the surface.',
  ],
  keeper: [
    1,
    'A clockwork owl singing to a tiny pear sapling at sunrise',
    'A nest of brass gears turns under the bark. Each turn plays the opening notes of the keeper’s lullaby.',
  ],
  giant: [
    2,
    'A silver pear reflected in a well before the first frost',
    'Beneath the ice, a ring of pear seeds surrounds a single frozen musical note.',
  ],
  well: [
    3,
    'A blue spirit catching a note of song carried on a snowy wind',
    'A trail of tiny bubbles traces the missing melody to the hollow under the wyrm’s wing.',
  ],
  wyrm: [
    0,
    'A frost wyrm curled around the bell tower during the first thaw',
    'High on the bell is a carving of Siv asleep in a field of crocuses. The chime once meant rest.',
  ],
}
export const forms = ['locket', 'scroll', 'mirror', 'seal']
export function design(raw, role) {
  const clean = raw
    .replace(/[*#_"“”]/g, '')
    .trim()
    .split('\n')[0]
  const [title, ...rest] = clean.split('|')
  const name = title.trim().replace(/^(?:name:|the\b)\s*/i, '')
  const form = forms.find((f) => name.toLowerCase().endsWith(' ' + f))
  if (
    !form ||
    !/^([\p{L}’'-]+ ){1,8}[a-z]+$/iu.test(name) ||
    name.length > 56 ||
    !legends[role]
  )
    return
  const motif = rest
    .join(' ')
    .trim()
    .slice(0, 120)
    .replace(/[.!?]+$/, '')
  if (motif.length < 4) return
  return {
    role,
    name,
    form,
    motif,
    target: legends[role][0],
    carried: false,
    used: false,
  }
}
export function witness(memories, role, event) {
  if (!role) return
  const memory = (memories[role] ??= {})
  memory.relics = [...new Set([...(memory.relics || []), event])]
}
// Find a route through currently open exits, without changing any quest state.
export function route(map, room, target, bag, options) {
  const queue = [[room, []]],
    seen = new Set()
  while (queue.length) {
    const [at, path] = queue.shift()
    if (at === target) return path
    if (seen.has(at)) continue
    seen.add(at)
    for (const a of options(map, at, bag))
      if (a.to !== undefined && !a.blocked) queue.push([a.to, [...path, a.to]])
  }
  return null
}
