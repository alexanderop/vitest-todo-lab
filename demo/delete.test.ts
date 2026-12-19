import { expect, test } from 'vitest'
import { commands, trace } from '../src/lab'

// Intentionally red. Use 'none' to run the same property against the fix.
test(
  'an edit respects the other todos',
  { repeats: 99, shrink: true },
  ({ random }) => {
    const steps = random.many('steps', () => random.pick(commands), {
      min: 5,
      max: 100,
    })
    const last = trace(steps, 'index').at(-1)
    expect(last?.error).toBeUndefined()
  },
)
