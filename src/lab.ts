import {
  empty,
  update,
  visible,
  type Action,
  type Bug,
  type State,
} from './todos'

// Commands refer to the current view. IDs would go stale when shrinking removes an add.
export const commands = [
  'add',
  'add',
  'add',
  'toggle',
  'toggle',
  'active',
  'completed',
  'all',
  'delete',
  'delete',
  'edit',
  'clear',
  'undo',
  'redo',
] as const
export type Command = (typeof commands)[number]
const titles = [
  'Buy groceries',
  'Write blog post',
  'Learn Vitest',
  'Walk the dog',
  'Record a demo',
]
function resolve(state: State, cmd: Command): Action | undefined {
  const first = visible(state)[0]
  switch (cmd) {
    case 'add':
      return {
        type: 'add',
        title: titles[state.nextId - 1] ?? 'Task ' + state.nextId,
      }
    case 'all':
    case 'active':
    case 'completed':
      return { type: 'filter', filter: cmd }
    case 'delete':
    case 'toggle':
      return first && { type: cmd, id: first.id }
    case 'edit':
      return (
        first && { type: 'edit', id: first.id, title: 'Edited ' + first.id }
      )
    default:
      return { type: cmd }
  }
}

export function violation(before: State, action: Action, after: State) {
  if (action.type === 'delete') {
    if (after.todos.some((t) => t.id === action.id))
      return 'The selected todo is still in the list.'
    if (
      after.todos.length !== before.todos.length - 1 ||
      before.todos.some(
        (t) => t.id !== action.id && !after.todos.some((u) => u.id === t.id),
      )
    )
      return 'Delete removed an unrelated todo.'
  }
  if (action.type === 'clear') {
    if (after.todos.some((t) => t.done)) return 'Completed todos remain.'
    if (
      before.todos.some(
        (t) => !t.done && !after.todos.some((u) => u.id === t.id),
      )
    )
      return 'Clear completed removed an active todo.'
  }
  if (new Set(after.todos.map((t) => t.id)).size !== after.todos.length)
    return 'Two todos share an ID.'
}

export function trace(steps: readonly Command[], bug: Bug = 'none') {
  let state = empty
  const frames: { state: State; label: string; error?: string }[] = []
  for (const cmd of steps) {
    const action = resolve(state, cmd)
    const first = visible(state)[0]
    const after = action ? update(state, action, bug) : state
    const label =
      cmd === 'add'
        ? 'Add “' + after.todos.at(-1)!.title + '”'
        : cmd === 'edit' || cmd === 'delete' || cmd === 'toggle'
          ? cmd + ' ' + (first ? '“' + first.title + '”' : '(no visible todo)')
          : cmd === 'clear'
            ? 'Clear completed'
            : cmd
    const error = action && violation(state, action, after)
    frames.push({ state: after, label, error })
    if (error) break
    state = after
  }
  return frames
}

// The browser has its own seeds, independent of the Vitest runner.
export function generate(seed: number): Command[] {
  let n = seed
  return Array.from({ length: 100 }, () => {
    n = (Math.imul(n, 1664525) + 1013904223) >>> 0
    return commands[Math.floor((n / 2 ** 32) * commands.length)]!
  })
}

// Remove chunks, then individual actions, retaining the same failure.
export function shrink(steps: Command[], bug: Bug) {
  const error = trace(steps, bug).at(-1)?.error
  if (!error) return steps
  let result = steps
  for (
    let size = Math.floor(steps.length / 2);
    size >= 1;
    size = Math.floor(size / 2)
  ) {
    for (let i = 0; i + size <= result.length;) {
      const candidate = result.slice(0, i).concat(result.slice(i + size))
      if (trace(candidate, bug).at(-1)?.error === error) {
        result = candidate
        i = 0
      } else i++
    }
  }
  return result
}
