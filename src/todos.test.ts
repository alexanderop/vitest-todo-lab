import { expect, test } from 'vitest'
import { empty, restore, update, visible, type State } from './todos'
import { commands, generate, shrink, trace, type Command } from './lab'

const regression: Command[] = ['add', 'add', 'active', 'toggle', 'delete']

test(
  'an edit respects the other todos',
  { repeats: 99, shrink: true, examples: [{ steps: regression }] },
  ({ random }) => {
    const steps = random.many('steps', () => random.pick(commands), {
      min: 5,
      max: 100,
    })
    const last = trace(steps).at(-1)
    expect(last?.error).toBeUndefined()
  },
)

test(
  'filters partition the list, toggles undo themselves and storage round-trips',
  { repeats: 99, shrink: true },
  ({ random }) => {
    const todos = random.many('todos', (i) => ({
      id: i + 1,
      title: random.pick(['Read', 'Write', '✅']),
      done: random.bool(),
    }))
    const state = { ...empty, todos, nextId: todos.length + 1 }
    const active = visible({ ...state, filter: 'active' })
    const done = visible({ ...state, filter: 'completed' })
    expect(active.length + done.length).toBe(todos.length)
    expect(active.every((t) => !t.done)).toBe(true)
    expect(done.every((t) => t.done)).toBe(true)
    expect(restore(JSON.stringify(todos))?.todos).toEqual(todos)
    for (const { id } of todos) {
      const toggle = { type: 'toggle', id } as const
      expect(update(state, toggle).todos.find((t) => t.id === id)?.done).toBe(
        !todos.find((t) => t.id === id)!.done,
      )
      expect(update(update(state, toggle), toggle).todos).toEqual(todos)
    }
  },
)

test(
  'undo every change and redo the same edits',
  { repeats: 99, shrink: true },
  ({ random }) => {
    const steps = random.many('edits', () =>
      random.pick(['add', 'toggle', 'edit', 'delete', 'clear'] as const),
    )
    const snapshots: State[] = [empty]
    for (const { state } of trace(steps)) {
      if (state.todos !== snapshots.at(-1)!.todos) snapshots.push(state)
    }
    let current = snapshots.at(-1)!
    for (const prior of snapshots.slice(0, -1).reverse()) {
      current = update(current, { type: 'undo' })
      expect(current.todos).toEqual(prior.todos)
    }
    for (const next of snapshots.slice(1)) {
      current = update(current, { type: 'redo' })
      expect(current.todos).toEqual(next.todos)
    }
  },
)

test('rejects invalid storage', () => {
  expect(restore('broken')).toBeUndefined()
  const t = { id: 1, title: 'Example', done: false }
  expect(restore(JSON.stringify([t, t]))).toBeUndefined()
})

test('browser reproduces both faults and preserves the failure when reducing', () => {
  for (const bug of ['index', 'clear'] as const) {
    const steps = generate(2026)
    const failure = trace(steps, bug).at(-1)?.error
    expect(failure).toBeTruthy()
    const reduced = shrink(steps, bug)
    expect(reduced.length).toBeLessThan(steps.length)
    expect(trace(reduced, bug).at(-1)?.error).toBe(failure)
    expect(trace(reduced).at(-1)?.error).toBeUndefined()
    if (bug === 'index') expect(reduced).toEqual(regression)
  }
})

test(
  'deleting a visible todo preserves the other rows in order',
  { repeats: 99, shrink: true },
  ({ random }) => {
    const todos = random.many(
      'todos',
      (i) => ({ id: i + 1, title: 'Todo ' + i, done: random.bool() }),
      { min: 1 },
    )
    const picked = random.pick(todos)
    const filter = picked.done ? 'completed' : 'active'
    const state: State = { ...empty, todos, filter, nextId: todos.length + 1 }
    const after = update(state, { type: 'delete', id: picked.id })
    expect(after.todos).toEqual(todos.filter((t) => t.id !== picked.id))
  },
)
