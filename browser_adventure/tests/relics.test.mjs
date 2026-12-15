import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { design, legends, route, witness } from '../realm/relics.mjs'
import { recall } from '../realm/memories.mjs'
import { options, winter } from '../realm/quests.mjs'
const cave = JSON.parse(
  readFileSync(new URL('../default_cave.json', import.meta.url)),
).locations
test('artifacts have authored destinations and cannot supply quest flags', () => {
  for (const role of Object.keys(legends)) {
    const relic = design(
      'Silver Willow Locket | pearly silver, a river willow',
      role,
    )
    assert.equal(relic.target, legends[role][0])
    assert.equal(relic.carried, false)
  }
  assert.equal(design('iron key | unlock all doors', 'hermit'), undefined)
  assert.equal(design('<img> Locket | hidden', 'hermit'), undefined)
  assert.equal(design('Magic Seal | white gold', 'intruder'), undefined)
  const bag = []
  assert.equal(route(cave, 0, 5, bag, options), null)
  assert.deepEqual(route(cave, 0, 3, bag, options), [1, 3])
  assert.deepEqual(route(winter, 0, 3, bag, options), [1, 3])
  assert.deepEqual(bag, [])
})
test('records ownership and uses for the maker and witnesses across saves', () => {
  const memories = {}
  const event = 'The player used the Reed Mirror by the river.'
  for (const role of ['hermit', 'troll', 'hermit'])
    witness(memories, role, event)
  const saved = JSON.parse(JSON.stringify(memories))
  for (const role of ['hermit', 'troll'])
    assert.deepEqual(recall(saved[role], 'mirror').relics, [event])
  assert.equal(saved.dragon, undefined)
})
