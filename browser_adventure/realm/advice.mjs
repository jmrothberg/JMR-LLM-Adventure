// Each pair offers a nudge and an explicit follow-up, in the same voice.
export const advice = {
  hermit: {
    torch: [
      'Look at my hands. Even the river brute knows enough to fear what I carry.',
      'Ask me for a light. Then wave the torch at the troll.',
    ],
    rope: [
      'A coil on the wall might save you a very cold swim.',
      'Take the rope here. Tie it to the bridge at the river.',
    ],
    flint: [
      'A stone in the Mushroom Grotto holds a sleeping spark.',
      'Visit the Mushroom Grotto and collect flint to wake the forge.',
    ],
    river: [
      'There are two paths to the river. The dark one hides a traveler’s story.',
      'Take either passage to the river. Wave your torch and secure the bridge with rope.',
    ],
    gem: [
      'The old forge stands between you and the gem.',
      'Cross to the forge. You need both the key and the enchanted blade to claim the gem.',
    ],
  },
  troll: {
    torch: [
      'The old man at the cave mouth knows what scares me. Don’t you dare ask him.',
      'The hermit gives out torches. Keep those flames away from me!',
    ],
    key: [
      'That key stays on my belt. Why are you raising that light?',
      'Fine! Wave that torch and I’ll drop the key.',
    ],
    rope: [
      'Hear the bridge creak? I wouldn’t put a toe on it.',
      'Take the coil at the cave mouth and use it to secure my bridge.',
    ],
  },
  spirit: {
    treasure: [
      'The guardian is gone. What did it leave behind?',
      'Go back to the vault and pick up the Starfire Gem.',
    ],
    blade: [
      'Heat has woken the metal. Reach for what sings on the anvil.',
      'Take the enchanted blade here before you enter the vault.',
    ],
    door: [
      'A keeper of bridges once stole the key to my door.',
      'Use the iron key from the troll to unlock the door here.',
    ],
    vault: [
      'The guardian has a heart of stone. My work can break it.',
      'Enter the vault and face the dragon with the enchanted blade.',
    ],
    home: [
      'The gem longs for daylight.',
      'Return through the river and the grotto to the Cave Mouth.',
    ],
  },
  dragon: {
    flint: [
      'My one fear sleeps in the cold forge. The grotto holds its spark.',
      'Collect flint in the Mushroom Grotto. Light the forge and take the enchanted blade.',
    ],
    blade: [
      'The forge has woken, but you left its gift behind.',
      'Go back to the forge and take the enchanted blade.',
    ],
    heart: [
      'Do you hear that crack? Even stone remembers fear.',
      'Face me with the enchanted blade. Take the gem and carry it to the cave mouth.',
    ],
  },
  keeper: {
    lullaby: [
      'The orchard once rocked to the sound of my song.',
      'Ask me for the lullaby. Sing it to the giant in the Glass Orchard.',
    ],
    pear: [
      'The giant gives silver fruit to those who know my tune.',
      'Go to the Glass Orchard and sing my lullaby to the giant.',
    ],
    note: [
      'Only a hungry voice can finish our tune.',
      'Offer the silver pear to the spirit in the Frozen Well.',
    ],
    clapper: [
      'You know the whole song now. Who needs sleep most of all?',
      'Reach the Choir of Ice through the orchard or well. Sing to the wyrm.',
    ],
    bell: [
      'Hear that little bronze knock in your pack?',
      'Ring the bell here. You have its clapper.',
    ],
  },
  giant: {
    keeper: [
      'I slept better when the keeper sang to me.',
      'Return to the Bell Tower. Ask the keeper to teach you the lullaby.',
    ],
    song: [
      'You know the tune. Let me hear it, and I’ll share my harvest.',
      'Sing the keeper’s lullaby to me for a silver pear.',
    ],
  },
  well: {
    keeper: [
      'The orchard dreams of a tune from the tower.',
      'Go to the Bell Tower and ask the keeper for a lullaby.',
    ],
    pear: [
      'Silver grows on branches. A song shakes it loose.',
      'Visit the Glass Orchard through the tower. Sing to the giant for a pear.',
    ],
    fruit: [
      'Is that sweet silver I smell?',
      'Offer me the silver pear and I’ll give you the lost note.',
    ],
  },
  wyrm: {
    keeper: [
      'The keeper knew my song before the frost.',
      'Go through the orchard to the Bell Tower and ask the keeper for the lullaby.',
    ],
    pear: [
      'One voice is missing. The orchard holds the price of its song.',
      'Sing to the giant in the Glass Orchard. Take the pear to the Frozen Well.',
    ],
    note: [
      'The voice beneath the ice is hungry.',
      'Offer your pear at the Frozen Well for the lost note.',
    ],
    song: [
      'The wind falls still. I’m listening.',
      'Sing the completed lullaby to me. Take the clapper back to the Bell Tower.',
    ],
  },
}
export function topics(role, bag) {
  const has = (x) => bag.includes(x)
  const music = !has('lullaby'),
    fruit = !has('silver pear')
  return (
    {
      hermit: [
        !has('torch') && 'torch',
        !has('rope') && 'rope',
        !has('flint') && 'flint',
        (!has('secured') || !has('iron key')) && 'river',
        'gem',
      ],
      troll: [has('torch') ? 'key' : 'torch', !has('secured') && 'rope'],
      spirit: [
        has('Starfire Gem')
          ? 'home'
          : has('fallen')
            ? 'treasure'
            : !has('enchanted blade')
              ? 'blade'
              : !has('unlocked')
                ? 'door'
                : 'vault',
      ],
      dragon: [
        !has('flint') ? 'flint' : !has('enchanted blade') ? 'blade' : 'heart',
      ],
      keeper: [
        music
          ? 'lullaby'
          : fruit
            ? 'pear'
            : !has('lost note')
              ? 'note'
              : !has('clapper')
                ? 'clapper'
                : 'bell',
      ],
      giant: [music ? 'keeper' : 'song'],
      well: [music ? 'keeper' : fruit ? 'pear' : 'fruit'],
      wyrm: [
        music ? 'keeper' : fruit ? 'pear' : !has('lost note') ? 'note' : 'song',
      ],
    }[role] || []
  ).filter(Boolean)
}
