export const winter = [
  [
    'Bell Tower',
    'At sunrise the last thaw ends. Find the bell’s stolen voice and ring it here.',
    1,
    2,
  ],
  [
    'Glass Orchard',
    'Silver pears grow in the dark. A sleeping giant stirs between their roots.',
    0,
    3,
  ],
  ['Frozen Well', 'A spirit beneath the ice hums a single, hungry note.', 0, 3],
  [
    'Choir of Ice',
    'The frost wyrm keeps the bronze bell clapper beneath its wing.',
    1,
    2,
  ],
].map(([name, description, ...links]) => ({ name, description, links }))

export function options(map, i, bag) {
  const ice = map === winter,
    list = [],
    has = (item) => bag.includes(item)
  function act(label, kind, test, item, message, requires = '', deny = '') {
    if (!has(item))
      list.push({
        label,
        kind,
        test,
        item,
        message,
        blocked: requires && !has(requires) ? deny : '',
      })
  }
  if (ice) {
    if (i === 0) {
      act(
        'Ask the keeper',
        'hermit',
        /ask|talk|keeper|speak/,
        'lullaby',
        '“A pear buys a note. Sing it with my lullaby and even winter sleeps.”',
      )
      act(
        'Ring the bell',
        'bell',
        /ring|bell/,
        'dawn',
        'The valley answers with a thousand bells.',
        'clapper',
        'The bell is hollow. Retrieve its clapper.',
      )
    }
    if (i === 1)
      act(
        'Sing to the giant',
        'troll',
        /sing|giant|pear|lullaby/,
        'silver pear',
        'The giant opens one hand. A silver pear rolls free.',
        'lullaby',
        'Learn the keeper’s tune first.',
      )
    if (i === 2)
      act(
        'Offer the pear',
        'spirit',
        /offer|give|pear|spirit/,
        'lost note',
        'The ice sings back. You catch the missing note.',
        'silver pear',
        'The spirit hungers for silver fruit.',
      )
    if (i === 3)
      act(
        'Sing to the wyrm',
        'dragon',
        /sing|note|wyrm|dragon/,
        'clapper',
        'The wyrm folds its wings and sleeps. Take the clapper home.',
        'lost note',
        'Your song lacks a note. Visit the well.',
      )
  } else {
    if (i === 0) {
      act(
        'Talk to hermit',
        'hermit',
        /ask|talk|hermit|torch|speak/,
        'torch',
        '“Take my torch. Wave it high when you hear the river growl.”',
      )
      act(
        'Take rope',
        'rope',
        /rope|cord/,
        'rope',
        'You slip the coil from its spike.',
      )
    }
    if (i === 1)
      act(
        'Take flint',
        'flint',
        /flint|stone/,
        'flint',
        'The carving shows sparks falling into a cold forge.',
      )
    if (i === 2)
      act(
        'Read journal',
        'book',
        /read|journal|book/,
        'journal',
        '“The troll fled when I waved my torch. It dropped something metal as it ran.”',
      )
    if (i === 3) {
      act(
        'Wave torch',
        'troll',
        /torch|fire|troll/,
        'iron key',
        'The troll flees. Its iron key drops at your feet. You pocket it.',
        'torch',
        'The hermit has fire.',
      )
      act(
        'Secure bridge',
        'rope',
        /rope|tie|bridge/,
        'secured',
        'The bridge holds firm.',
        'rope',
        'You need rope from the Cave Mouth.',
      )
    }
    if (i === 4) {
      act(
        'Light forge',
        'forge',
        /forge|flint|light|spark/,
        'fire',
        'A spirit rises. “Take what the fire remembers.”',
        'flint',
        'Find flint in the grotto.',
      )
      if (has('fire'))
        act(
          'Take enchanted blade',
          'blade',
          /blade|sword/,
          'enchanted blade',
          'The blade hums against your palm.',
        )
      act(
        'Unlock iron door',
        'lock',
        /key|unlock|door/,
        'unlocked',
        'The iron door opens.',
        'iron key',
        'The troll carries the key.',
      )
    }
    if (i === 5) {
      act(
        'Face stone dragon',
        'dragon',
        /dragon|blade|fight|attack|strike|slay/,
        'fallen',
        'The dragon fractures into a shower of stone.',
        'enchanted blade',
        'Only the enchanted blade can break its heart.',
      )
      if (has('fallen'))
        act(
          'Take Starfire Gem',
          'gem',
          /gem|starfire|treasure/,
          'Starfire Gem',
          'Carry the gem back to the Cave Mouth.',
        )
    }
  }
  const links =
    map[i].links ??
    map[i].exits.map((name) => map.findIndex((r) => r.name === name))
  for (const to of links) {
    let blocked = ''
    if (!ice) {
      if (to === 2 && !has('torch'))
        blocked = 'The passage is pitch black. Find a torch.'
      if (i === 3 && to === 4 && (!has('iron key') || !has('secured')))
        blocked = 'Drive off the troll and secure the bridge first.'
      if (to === 5 && !has('unlocked')) blocked = 'Unlock the iron door first.'
    }
    const name = map[to].name
    list.push({
      label: '→ ' + name,
      kind: 'gate',
      to,
      blocked,
      test: new RegExp(
        '\\b(' +
          name.toLowerCase().replace("'s", '').split(' ').join('|') +
          ')\\b',
      ),
    })
  }
  return list
}
