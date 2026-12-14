import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { winter, options } from '../realm/quests.mjs'
const cave = JSON.parse(
  readFileSync(new URL('../default_cave.json', import.meta.url)),
).locations

function play(map, steps) {
  const bag = []
  let i = 0
  for (const step of steps) {
    const blocked = typeof step === 'string' && step.startsWith('!')
    const target = blocked ? step.slice(1) : step
    const a = options(map, i, bag).find(
      (a) => String(a.item ?? a.to) === String(target),
    )
    assert.ok(a, map[i].name + ' → ' + target)
    assert.equal(Boolean(a.blocked), blocked, String(step))
    if (blocked) continue
    if (a.item) bag.push(a.item)
    else i = a.to
  }
  assert.equal(i, 0)
  return bag
}
test('Starfire locks, journal, treasure and return', () => {
  const bag = play(cave, [
    '!2',
    'rope',
    'torch',
    2,
    'journal',
    3,
    '!4',
    'iron key',
    '!4',
    'secured',
    4,
    '!fire',
    '!5',
    'unlocked',
    5,
    '!fallen',
    4,
    3,
    1,
    'flint',
    3,
    4,
    'fire',
    'enchanted blade',
    5,
    'fallen',
    'Starfire Gem',
    4,
    3,
    2,
    0,
  ])
  assert.ok(bag.includes('Starfire Gem'))
})
test('Winter Bell requires all three exchanges', () => {
  const bag = play(winter, [
    '!dawn',
    1,
    '!silver pear',
    3,
    '!clapper',
    2,
    '!lost note',
    0,
    'lullaby',
    1,
    'silver pear',
    0,
    2,
    'lost note',
    3,
    'clapper',
    1,
    0,
    'dawn',
  ])
  assert.ok(bag.includes('dawn'))
})
