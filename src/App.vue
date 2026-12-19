<script setup lang="ts">
import { computed, ref, shallowRef, onUnmounted } from 'vue'
import {
  Check,
  Plus,
  Pencil,
  Trash2,
  Undo2,
  Redo2,
  RotateCcw,
  Play,
  Pause,
  SkipForward,
  SkipBack,
  Shuffle,
  FlaskConical,
  Minimize2,
  ArrowUpRight,
  CircleCheck,
  TriangleAlert,
  ListChecks,
} from '@lucide/vue'
import {
  empty,
  restore,
  update,
  visible,
  type State,
  type Action,
  type Bug,
  type Filter,
} from './todos'
import { trace, shrink, generate, violation, type Command } from './lab'

const embed = new URLSearchParams(location.search).has('embed')
const sample = (): State => ({
  ...empty,
  nextId: 4,
  todos: [
    { id: 1, title: 'Buy groceries', done: true },
    { id: 2, title: 'Write blog post', done: false },
    { id: 3, title: 'Learn Vitest', done: false },
  ],
})
const storageKey = 'todo-lab:v1'
const local = ref(true)
function read() {
  try {
    return restore(localStorage.getItem(storageKey)) ?? sample()
  } catch {
    local.value = false
    return sample()
  }
}
const saved = shallowRef(read())
const sandbox = shallowRef(sample())
const filters: Filter[] = ['all', 'active', 'completed']
const bug = ref<Bug>('index')
const seed = ref<number | string>(2026)
const validSeed = computed(
  () =>
    typeof seed.value === 'number' &&
    Number.isInteger(seed.value) &&
    seed.value >= 0 &&
    seed.value <= 4294967295,
)
const title = ref('')
const editing = ref<number>()
const editTitle = ref('')
const warning = ref('')
const steps = shallowRef<Command[]>([])
const original = shallowRef<Command[]>([])
const frames = computed(() => trace(steps.value, bug.value))
const cursor = ref(0)
const running = ref(false)
const reviewing = computed(() => steps.value.length > 0)
const frame = computed(() => frames.value[cursor.value - 1])
const state = computed(() =>
  reviewing.value
    ? (frame.value?.state ?? empty)
    : bug.value === 'none'
      ? saved.value
      : sandbox.value,
)
const shown = computed(() => visible(state.value))
const finished = computed(
  () => reviewing.value && cursor.value === frames.value.length,
)
const reduced = computed(() => steps.value !== original.value)
const error = computed(() => frame.value?.error || warning.value)
const before = computed(() => frames.value[cursor.value - 2]?.state ?? empty)
const lost = computed(() =>
  before.value.todos.find((t) => !state.value.todos.some((u) => u.id === t.id)),
)
const speed = ref(140)
let timer: number | undefined
function stop() {
  window.clearTimeout(timer)
  running.value = false
}
onUnmounted(stop)
function play() {
  stop()
  if (finished.value) cursor.value = 0
  running.value = true
  function next() {
    cursor.value++
    if (finished.value) stop()
    else timer = window.setTimeout(next, speed.value)
  }
  timer = window.setTimeout(next, speed.value)
}
function jump(to: number) {
  stop()
  cursor.value = Math.max(0, Math.min(to, frames.value.length))
}
function leave() {
  stop()
  steps.value = []
  cursor.value = 0
  editing.value = undefined
  warning.value = ''
  title.value = ''
}
function reset() {
  leave()
  sandbox.value = sample()
}
function run() {
  if (!validSeed.value) return
  leave()
  steps.value = original.value = generate(Number(seed.value))
  play()
}
function minimize() {
  steps.value = shrink(steps.value.slice(0, cursor.value), bug.value)
  cursor.value = 0
  speed.value = 700
  play()
}
function send(action: Action) {
  if (reviewing.value) return
  const prior = state.value
  const after = update(prior, action, bug.value)
  editing.value = undefined
  warning.value = violation(prior, action, after) ?? ''
  if (bug.value === 'none') {
    saved.value = after
    try {
      localStorage.setItem(storageKey, JSON.stringify(after.todos))
      local.value = true
    } catch {
      local.value = false
    }
  } else sandbox.value = after
}
function add() {
  if (!title.value.trim()) return
  send({ type: 'add', title: title.value })
  title.value = ''
}
function startEdit(id: number, title: string) {
  editing.value = id
  editTitle.value = title
}
function focus(el: unknown) {
  if (el instanceof HTMLInputElement) el.focus()
}
function finishEdit(id: number) {
  if (editing.value === id) send({ type: 'edit', id, title: editTitle.value })
}
function randomSeed() {
  seed.value = Math.floor(Math.random() * 4294967296)
  leave()
}
</script>
<template>
  <main :class="{ embed }">
    <header class="flex items-center justify-between">
      <div class="flex items-center gap-3">
        <span class="logo"><ListChecks :size="26" /></span>
        <h1>Todo Lab</h1>
      </div>
      <a
        href="https://github.com/alexanderop/vitest-todo-lab"
        target="_blank"
        rel="noopener"
        >Source <ArrowUpRight :size="16"
      /></a>
    </header>
    <div class="intro">
      <p class="eyebrow">Property-based testing</p>
      <h2>Can you break a todo list<span>?</span></h2>
      <p>Choose a bug. Try it yourself or let 100 generated actions find it.</p>
    </div>
    <div class="gridbox">
      <section class="card list" aria-label="Todo list">
        <div class="flex items-center justify-between">
          <h3>
            {{
              reviewing
                ? 'Test run'
                : bug === 'none'
                  ? 'My todos'
                  : 'Sample todos'
            }}
          </h3>
          <div class="flex gap-1">
            <button
              aria-label="Undo"
              title="Undo"
              :disabled="reviewing || !state.past.length"
              @click="send({ type: 'undo' })"
            >
              <Undo2 />
            </button>
            <button
              aria-label="Redo"
              title="Redo"
              :disabled="reviewing || !state.future.length"
              @click="send({ type: 'redo' })"
            >
              <Redo2 />
            </button>
            <button
              v-if="bug !== 'none' && !reviewing"
              aria-label="Reset sample"
              title="Reset sample"
              @click="reset"
            >
              <RotateCcw />
            </button>
          </div>
        </div>
        <form v-if="!reviewing" @submit.prevent="add" class="new flex">
          <input
            v-model="title"
            placeholder="Add a todo…"
            aria-label="New todo"
            maxlength="120"
          />
          <button aria-label="Add todo" :disabled="!title.trim()">
            <Plus />
          </button>
        </form>
        <div v-else class="current">{{ frame?.label ?? 'Empty list' }}</div>
        <div class="filters flex gap-1">
          <button
            v-for="f in filters"
            :key="f"
            :aria-pressed="state.filter === f"
            :disabled="reviewing"
            @click="send({ type: 'filter', filter: f })"
          >
            {{ f.charAt(0).toUpperCase() + f.slice(1) }}
          </button>
        </div>
        <ul>
          <li v-for="t in shown" :key="t.id" class="flex items-center">
            <template v-if="editing === t.id">
              <input
                :ref="focus"
                v-model="editTitle"
                aria-label="Edit title"
                maxlength="120"
                @keydown.enter="finishEdit(t.id)"
                @keydown.esc="editing = undefined"
              />
              <button aria-label="Save changes" @click="finishEdit(t.id)">
                <Check />
              </button>
              <button @click="editing = undefined">Cancel</button>
            </template>
            <template v-else>
              <label class="flex flex-1 items-center gap-3"
                ><input
                  type="checkbox"
                  :checked="t.done"
                  :disabled="reviewing"
                  @change="send({ type: 'toggle', id: t.id })"
                /><span :class="{ done: t.done }">{{ t.title }}</span></label
              >
              <button
                v-if="!reviewing"
                :aria-label="'Edit ' + t.title"
                @click="startEdit(t.id, t.title)"
              >
                <Pencil />
              </button>
              <button
                v-if="!reviewing"
                :aria-label="'Delete ' + t.title"
                @click="send({ type: 'delete', id: t.id })"
              >
                <Trash2 />
              </button>
            </template>
          </li>
          <li v-if="!shown.length" class="empty">
            No {{ state.filter === 'all' ? '' : state.filter }} todos
          </li>
        </ul>
        <div class="meta flex items-center justify-between">
          <span>{{ shown.length }} of {{ state.todos.length }} shown</span>
          <button
            v-if="!reviewing"
            :disabled="!state.todos.some((t) => t.done)"
            @click="send({ type: 'clear' })"
          >
            Clear completed
          </button>
          <span v-else
            >{{ state.todos.filter((t) => t.done).length }} completed</span
          >
        </div>
        <p v-if="!reviewing" class="hint">
          {{
            bug !== 'none'
              ? 'Sandbox · Changes here are temporary.'
              : local
                ? 'Saved in this browser · History lasts until reload.'
                : 'Storage unavailable · Changes last until reload.'
          }}
        </p>
        <p v-else class="hint">Test data · Your own list stays untouched.</p>
      </section>
      <section class="card lab" aria-label="Test controls">
        <h3 class="flex gap-2 items-center"><FlaskConical />Test runner</h3>
        <label
          >Implementation
          <select v-model="bug" @change="reset">
            <option value="index">Bug · Delete by visible index</option>
            <option value="clear">Bug · Clear the entire list</option>
            <option value="none">Fixed · Use my saved list</option>
          </select>
        </label>
        <div class="params flex gap-3">
          <label class="flex-1"
            >Browser seed
            <span class="seed flex"
              ><input
                type="number"
                min="0"
                max="4294967295"
                v-model.number="seed"
                @input="leave" /><button
                aria-label="New seed"
                @click="randomSeed"
              >
                <Shuffle /></button
            ></span>
          </label>
          <label
            >Speed<select v-model.number="speed">
              <option :value="700">Slow</option>
              <option :value="140">Normal</option>
              <option :value="20">Fast</option>
            </select></label
          >
        </div>
        <button class="primary" :disabled="!validSeed" @click="run">
          <Play />Run 100 actions
        </button>
        <p v-if="!validSeed" role="alert">
          Use a whole number from 0 to 4294967295.
        </p>
        <div v-if="reviewing" class="transport">
          <div class="flex items-center justify-between">
            <span
              >{{ reduced ? 'Reduced' : 'Step' }} {{ cursor }} /
              {{ reduced ? steps.length : 100 }}</span
            >
            <div class="flex">
              <button
                :disabled="!cursor"
                aria-label="Previous step"
                @click="jump(cursor - 1)"
              >
                <SkipBack />
              </button>
              <button @click="running ? stop() : play()">
                <Pause v-if="running" /><Play v-else />{{
                  running ? 'Pause' : finished ? 'Replay' : 'Play'
                }}
              </button>
              <button
                :disabled="finished"
                aria-label="Next step"
                @click="jump(cursor + 1)"
              >
                <SkipForward />
              </button>
            </div>
          </div>
          <input
            type="range"
            min="0"
            :max="frames.length"
            :value="cursor"
            aria-label="Inspect step"
            @input="jump(Number(($event.target as HTMLInputElement).value))"
          />
        </div>
        <div
          class="status"
          :class="{ fail: error, pass: finished && !error }"
          role="status"
        >
          <template v-if="error">
            <strong class="flex gap-2 items-center"
              ><TriangleAlert />Property failed</strong
            >
            {{ error }}
            <span v-if="reviewing && lost">Removed “{{ lost.title }}”.</span>
          </template>
          <strong v-else-if="finished" class="flex gap-2 items-center"
            ><CircleCheck />Passed all 100 actions</strong
          >
          <template v-else-if="reviewing"
            >{{ running ? 'Running' : 'Paused' }} ·
            {{ frame?.label ?? 'Empty list' }}</template
          >
          <template v-else
            ><strong>Rule under test</strong
            >{{
              bug === 'clear'
                ? 'Clearing completed todos must keep every active todo.'
                : bug === 'index'
                  ? 'Delete must remove only the todo you clicked.'
                  : 'Delete only the selected todo, keep active todos on clear and never reuse an existing ID.'
            }}</template
          >
        </div>
        <button
          class="shrink"
          v-if="error && reviewing && !reduced"
          @click="minimize"
        >
          <Minimize2 />Shrink failure
        </button>
        <p v-if="reduced && reviewing" class="hint">
          Reduced from {{ trace(original, bug).length }} to
          {{ steps.length }} actions.
        </p>
        <button v-if="reviewing" class="back" @click="leave">
          Back to editing
        </button>
      </section>
    </div>
    <section v-if="reviewing" class="card history">
      <h3>Action log</h3>
      <ol>
        <li v-for="(item, i) in frames.slice(0, cursor)" :key="i">
          <button
            :aria-current="i === cursor - 1 ? 'step' : undefined"
            @click="jump(i + 1)"
          >
            {{ i + 1 }} · {{ item.label }}
          </button>
        </li>
      </ol>
    </section>
    <footer>
      Browser runs start empty and use a local generator and shrinker.
      <a
        href="https://github.com/alexanderop/vitest-todo-lab#run-the-vitest-example"
        target="_blank"
        rel="noopener"
        >Run the Vitest version ↗</a
      >
    </footer>
  </main>
</template>
