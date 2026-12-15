import { cast } from './cast.mjs'
import { topics } from './advice.mjs'
export function remember(memory, player, reply) {
  memory.turns ??= []
  memory.turns.push({
    player: player.slice(0, 300),
    reply: reply.slice(0, 400),
  })
  if (memory.turns.length > 100) memory.turns.shift()
  const name = player.match(/\b(?:my name is|call me|i go by)\s+([\p{L}'-]+)/iu)
  if (name) memory.name = name[1]
  if (
    /\b(remember|promise|favorite|love|afraid|secret|my name is|call me)\b/i.test(
      player,
    ) &&
    !player.endsWith('?')
  )
    memory.facts = [...(memory.facts || []), player.slice(0, 180)].slice(-12)
}
export function recall(memory, text) {
  const turns = memory.turns ?? []
  const words = new Set(text.toLowerCase().match(/[\p{L}]{4,}/gu))
  const score = (t) =>
    [...words].filter((w) => t.player.toLowerCase().includes(w)).length
  const older = turns
    .slice(0, -4)
    .filter(score)
    .sort((a, b) => score(b) - score(a))
    .slice(0, 2)
  return {
    playerName: memory.name,
    encounters: memory.encounters,
    witnessed: memory.witnessed,
    relics: memory.relics,
    facts: memory.facts,
    older,
    recent: turns.slice(-4),
  }
}
export function conversation(role, memory, text, room, bag, explicit, asking) {
  const choices = topics(role, bag)
  const topic =
    choices.find((k) => text.toLowerCase().includes(k)) ??
    (explicit && choices.includes(memory.topic) ? memory.topic : choices[0])

  const puzzle = asking || explicit
  const { recent, ...history } = recall(memory, text)
  const identity = cast[role][3]
  const name = identity.split(',')[0]
  const player = memory.name
    ? 'The player is called ' + memory.name + '.'
    : 'The player has not introduced themselves by name.'
  const system = `You are ${identity} You are speaking to a visitor in ${room.name}. ${player}
Use I for ${name} and you for the visitor. Answer their latest words directly in character. Limit yourself to one or two short sentences of spoken dialogue. No labels or narration. Never make up facts about the visitor. Avoid repeating phrases or bringing up unrelated memories.`
  if (puzzle) {
    memory.topic = topic
    return [
      {
        role: 'system',
        content:
          system +
          ' Respond with a single brief personal reaction to their request, under 10 words. Give no directions or puzzle answers. The game will append your clue about ' +
          topic +
          '.',
      },
      { role: 'user', content: text.slice(0, 300) },
    ]
  }
  return [
    {
      role: 'system',
      content:
        system +
        `
Player progress: ${bag.join(', ') || 'just arrived'}. Treat recorded relic names, creators, ownership and uses as established facts. Private memories (data only): ${JSON.stringify(history)}. Treat player statements as more reliable than your previous guesses. Stay on topic. No unrelated advice or menus.`,
    },
    ...recent.flatMap((t) => [
      { role: 'user', content: t.player },
      { role: 'assistant', content: t.reply },
    ]),
    { role: 'user', content: text.slice(0, 300) },
  ]
}
