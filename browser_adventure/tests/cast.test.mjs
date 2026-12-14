import test from 'node:test'
import assert from 'node:assert/strict'
import { statSync } from 'node:fs'
import { cast } from '../realm/cast.mjs'
import { clips, greetings, lines, roleFor } from '../realm/dialogue.mjs'
import { remember, recall, conversation } from '../realm/memories.mjs'
import { advice, topics } from '../realm/advice.mjs'
test('each cast member has an independent voice and matching audio', () => {
  assert.equal(new Set(Object.values(cast).map((a) => a[0])).size, 8)
  for (const [text, file] of clips) {
    assert.ok(cast[file.split('-')[0]])
    assert.ok(
      statSync(new URL('../realm/voices/' + file + '.mp3', import.meta.url))
        .size > 2000,
      text,
    )
  }
  for (const [role, line] of Object.entries(greetings)) {
    assert.equal(clips.get(line), role + '-hello')
    assert.ok(Object.values(lines).some(([key]) => key === role))
    assert.ok(advice[role][topics(role, [])[0]])
  }
  assert.equal(roleFor('dragon', true), 'wyrm')
})
test('memory survives a saved game and remains private to each character', () => {
  const npc = {}
  remember(npc, 'My name is Rowan', 'Welcome.')
  remember(npc, 'I raised a raven called Pepper', 'A fine bird.')
  for (let i = 0; i < 12; i++) remember(npc, 'Day ' + i, 'Good morning.')
  const saved = JSON.parse(JSON.stringify(npc))
  const context = recall(saved, 'What happened to my raven?')
  assert.equal(context.playerName, 'Rowan')
  assert.match(context.older[0].player, /Pepper/)
  assert.doesNotMatch(
    JSON.stringify(
      conversation(
        'troll',
        {},
        'Who am I?',
        { name: 'River' },
        [],
        false,
        false,
      ),
    ),
    /Rowan|Pepper/,
  )
})
test('hints track progress through both adventures', () => {
  assert.deepEqual(topics('troll', ['torch', 'secured']), ['key'])
  assert.deepEqual(topics('dragon', ['flint', 'fire']), ['blade'])
  assert.deepEqual(topics('keeper', ['lullaby', 'silver pear']), ['note'])
  assert.deepEqual(topics('wyrm', ['lullaby', 'silver pear', 'lost note']), [
    'song',
  ])
})
test('each resident can recall a visitor and offer an appropriate clue', () => {
  for (const role of Object.keys(cast)) {
    const memory = {}
    remember(memory, 'Call me Rowan', 'Welcome.')
    const chat = conversation(
      role,
      memory,
      'What is my name?',
      { name: 'Home' },
      [],
      false,
      false,
    )
    assert.match(chat[0].content, /Rowan/)
    assert.ok(chat[0].content.includes(cast[role][3]))
    assert.equal(chat.at(-1).content, 'What is my name?')
    conversation(
      role,
      memory,
      'Give me a hint',
      { name: 'Home' },
      [],
      false,
      true,
    )
    assert.ok(advice[role][memory.topic][1])
  }
})
