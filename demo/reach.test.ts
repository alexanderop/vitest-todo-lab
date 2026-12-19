import { expect, test } from 'vitest'
import { commands, trace } from '../src/lab'
import { visible } from '../src/todos'

// A passing property can miss the exact situation we care about.
// Run with pnpm demo:reach, then try changing { max: 100 } to { min: 5, max: 100 }.
test('an edit respects the other todos', { repeats: 99 }, ({ random }) => {
  const steps = random.many('steps', () => random.pick(commands), { max: 100 })
  const frames = trace(steps)
  expect.sometimes(
    frames.some(
      ({ state }, i) =>
        steps[i + 1] === 'delete' &&
        visible(state).length > 0 &&
        visible(state)[0] !== state.todos[0],
    ),
    'delete with a hidden first row',
  )
})
