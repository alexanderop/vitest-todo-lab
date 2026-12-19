# Todo Lab

[Open the interactive demo](https://alexanderop.github.io/vitest-todo-lab/) · Vue 3, TypeScript and Vitest 5.2 beta

Which todo disappears when you delete the first row in a filtered list? Try **Active**, delete **Write blog post**, then switch to **All**. In the broken implementation the hidden **Buy groceries** row disappears.

## Try a generated sequence

1. Leave **Delete by visible index** selected. With browser seed `2026`, choose **Run 100 actions**. The first failure stops the run at action 28.
2. **Shrink failure** removes actions while the same rule still fails. Use **Previous step** to inspect the state before deletion. Replay the five remaining actions.
3. Switch to **Fixed** and run the same seed. Try the other bug, **Clear the entire list**, or shuffle the seed.

The two bug modes use temporary samples. Only manual edits in Fixed mode save todos to local storage. Switch back to Fixed after reloading to see them. History and filters reset on reload. Generated runs always start with an empty list.

## Run the Vitest example

Use Node 22.23.4 or newer and pnpm 10.23.0. The lockfile pins the [seeded testing beta](https://main.vitest.dev/guide/seeded-tests/).

```sh
git clone https://github.com/alexanderop/vitest-todo-lab.git
cd vitest-todo-lab
pnpm install --frozen-lockfile
pnpm test
pnpm demo:bug
```

**The last command intentionally exits with a failure.** Look for `Keep` and `Replay`. Prefix the printed replay command with `pnpm exec` to rerun just that failure. In [demo/delete.test.ts](demo/delete.test.ts), replace `'index'` with `'none'` to verify the fix. Restore the demo before trying it again.

With Vitest seed 42 the failing example reduces to `add → add → active → toggle → delete`. The [passing suite](src/todos.test.ts) keeps that sequence in `examples` and also explores new cases. Try removing `min: 5` from the demo. Does the same run still exercise the bug?

Run `pnpm demo:reach` for a second intentionally failing experiment. [The reachability test](demo/reach.test.ts) asks whether any sequence clicks Delete when the first row is hidden and another row is visible. With seed 42 it reports `NeverReachedError`. Add `min: 5` to the length options in that file and run it again. The test now reaches that situation. Each file has its own Vitest seed, even with the same run seed.

## Follow the code

- [src/todos.ts](src/todos.ts) contains the immutable state transitions. The correct delete uses a stable ID. The injected bug uses a position from the filtered list against the full list.
- [src/lab.ts](src/lab.ts) converts commands into actions, checks the rules after each step and stops at the first failure. Row commands target the first visible item. A command without a target does nothing. That makes sequences replayable as earlier adds disappear during shrinking.
- [src/App.vue](src/App.vue) renders the same state transitions. The browser uses its own seeded generator and a small chunk-removal algorithm. Its seeds are independent of Vitest. A browser run has up to 100 actions. The Vitest demo checks 100 separate sequences with its own generator and shrinker. Neither guarantees a globally shortest example.
- [e2e/lab.spec.ts](e2e/lab.spec.ts) covers the editor, history, persistence, replay and shrinking on desktop and mobile.

## Run the app and browser tests

```sh
pnpm dev
```

Stop the dev server before running the browser suite.

```sh
pnpm build
pnpm exec playwright install chromium
pnpm test:e2e
```

The build produces a static site in `dist/`. No server-side storage, accounts or API keys are needed.
