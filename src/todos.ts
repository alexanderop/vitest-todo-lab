export type Todo = Readonly<{ id: number; title: string; done: boolean }>
export type Filter = 'all' | 'active' | 'completed'
export type Bug = 'none' | 'index' | 'clear'
type List = readonly Todo[]
export type State = Readonly<{
  todos: List
  filter: Filter
  nextId: number
  past: readonly List[]
  future: readonly List[]
}>
export const empty: State = {
  todos: [],
  filter: 'all',
  nextId: 1,
  past: [],
  future: [],
}
export type Action =
  | { type: 'add'; title: string }
  | { type: 'edit'; id: number; title: string }
  | { type: 'toggle' | 'delete'; id: number }
  | { type: 'filter'; filter: Filter }
  | { type: 'clear' | 'undo' | 'redo' }

export function visible({ todos, filter }: State) {
  return todos.filter(
    (todo) => filter === 'all' || todo.done === (filter === 'completed'),
  )
}

export function update(state: State, action: Action, bug: Bug = 'none'): State {
  const { todos, past, future, nextId } = state
  function save(list: List): State {
    if (
      list.length === todos.length &&
      list.every((todo, i) => todo === todos[i])
    )
      return state
    return { ...state, todos: list, past: [...past, todos], future: [] }
  }
  switch (action.type) {
    case 'filter':
      return { ...state, filter: action.filter }
    case 'undo':
      return past.length
        ? {
            ...state,
            todos: past.at(-1)!,
            past: past.slice(0, -1),
            future: [...future, todos],
          }
        : state
    case 'redo':
      return future.length
        ? {
            ...state,
            todos: future.at(-1)!,
            future: future.slice(0, -1),
            past: [...past, todos],
          }
        : state
    case 'add': {
      const title = action.title.trim()
      return title
        ? {
            ...save([...todos, { id: nextId, title, done: false }]),
            nextId: nextId + 1,
          }
        : state
    }
    case 'edit': {
      const title = action.title.trim()
      return title
        ? save(
            todos.map((t) =>
              t.id === action.id && title !== t.title ? { ...t, title } : t,
            ),
          )
        : state
    }
    case 'toggle':
      return save(
        todos.map((t) => (t.id === action.id ? { ...t, done: !t.done } : t)),
      )
    case 'clear':
      return save(
        bug === 'clear' && todos.some((t) => t.done)
          ? []
          : todos.filter((t) => !t.done),
      )
    case 'delete': {
      if (bug === 'index') {
        const index = visible(state).findIndex((t) => t.id === action.id)
        return save(todos.filter((_, i) => i !== index))
      }
      return save(todos.filter((t) => t.id !== action.id))
    }
  }
}

export function restore(raw: string | null): State | undefined {
  if (!raw) return
  try {
    const data: unknown = JSON.parse(raw)
    if (!Array.isArray(data)) return
    const ids = new Set<number>()
    for (const todo of data) {
      if (
        !todo ||
        !Number.isSafeInteger(todo.id) ||
        todo.id < 1 ||
        todo.id >= Number.MAX_SAFE_INTEGER ||
        ids.has(todo.id) ||
        typeof todo.title !== 'string' ||
        !todo.title.trim() ||
        typeof todo.done !== 'boolean'
      )
        return
      ids.add(todo.id)
    }
    return {
      ...empty,
      todos: data,
      nextId: data.reduce((n, t) => Math.max(n, t.id + 1), 1),
    }
  } catch {
    return
  }
}
