# Continue Booth Studio — starting a new chat

Rewritten 2026-11-23. Until then this file held the very first session's
notes (September 2026), long out of date; they are in git history, and
`docs/ORIGINAL-HANDOFF.md` keeps the original requirements. `HANDOFF.md` is
what is true now. This file is only how to start the next chat.

## Where it stands (2026-12-01)

- **Stage A is live**: the artist's guided booth (`DEMO_PHASE.md` A1–A8),
  five steps from a first visit to a saved picture, three example booths,
  and the artist's demonstration as a test (`tests/view-demo-artist.mjs`).
  Checkpoint 1 — the owner's ten minutes on his phone — is `HANDOFF.md` →
  Next, item 1, and waits on him; work does not.
- **B1 is booth-studio#96, paired with Art-Talk-Back#68** (merged first;
  if either is still open, finishing them is the first job): the accepted
  list (`roster`), who is placed in a booth (`who`) and the show's details
  (`info`) on the plan, validated in `src/hall.js`, and `hallCSV` never
  writing a formula. B2–B4's pure halves (`src/roster.js`,
  `src/floor-graph.js`, `src/assign.js`) are already on `main` with tests,
  called by nothing yet.
- **Next: B2's import button and B5, the Exhibitors panel**, which wire
  those modules to the screen; then B6–B10 and stage C. Start at
  `DEMO_PHASE.md`'s first unticked task and read its Rulings first.
- **The owner's call, still open:** only his address is given a studio
  (Art-Talk-Back D-022), so an artist who signs in cannot sync, and step
  5's Open it on my phone shows only to someone signed in. Letting artists
  sign up is new server work: his yes or no, at checkpoint 3 at the latest.
- **Two chats worked this phase at once** (2026-11-23 to 12-01), and one
  built A6–A8 while the other's pull requests waited: before starting a
  task, look for an open pull request or a recent branch on it
  (`gh api repos/yitzhach/booth-studio/pulls?state=open`), and say in
  `DEMO_PHASE.md` → Rulings which task you are taking.
- **Numbers**: 609 Node tests and 48 view suites, all green on `main`;
  `src/main.js` 1,438 lines (its ceiling), `HANDOFF.md` under 600.
- **How it is built** (B-102): hands-off. Sessions decide, open, review,
  merge and verify their own pull requests; the owner is asked only at the
  plan's three checkpoints, or first for money, secrets, payments, new
  server-side work, deleting anything, or the name and domain.
- **The owner's own half** runs beside it: five show directors to talk to
  (the questions are in `DEMO_PHASE.md`, "The owner's half").

## The repositories

- `yitzhach/booth-studio` — this app. Work here, on the branch the session
  is given; `main` is production (merging is deploying).
- `yitzhach/Art-Talk-Back` — the studio platform (`studio-api`, the
  assistant, the SDK). Needed from task B1 on: `src/hall.js` is bundled
  into the platform by `npm run bundle:scene`, so B1 is a paired change on
  an Art-Talk-Back branch of the same name. Its default branch is
  `claude/next-steps-y4vrwv`; it has no `main`. Booth-studio's CI checks out
  the platform branch whose name matches the pull request's, else that
  default.
- Not to be touched: `yitzhach/commission`.

## How to start

A new Claude Code chat on the web or the phone, with **both repositories
attached** (booth-studio and Art-Talk-Back). Model: Opus, effort high.
Paste this:

```text
Continue Booth Studio. Repositories: yitzhach/booth-studio (the app — work
here) and yitzhach/Art-Talk-Back (the studio platform; needed from task B1,
which is a paired change there). Don't touch yitzhach/commission.

Where it stands: production serves a0062ac (booth-studio#83, 2026-11-13).
The engine is built and green (535 Node tests, 45 view suites). Nobody but
me has used it. DEMO_PHASE.md is the plan — a product I can demo to an
artist in five minutes and to a show director in ten — and no task in it is
started. docs/CONTINUE.md says more.

CLAUDE.md and HANDOFF.md are loaded or first to read; DEMO_PHASE.md is the
plan. Start at its first unticked task (A1) and work down the list in
order, one pull request per task.

This is a hands-off build (decision B-102). You make the product and
engineering decisions; record each judgement call in DEMO_PHASE.md →
Rulings. For every task: write the failing test first, make the change, run
the suites the verify-change skill names (each directly, never through a
pipe), run review-loop, open the pull request, merge it yourself when CI is
green, then run node tools/verify-deploy.mjs and tick the task's box.
Follow the steward skill for shipping. Do not ask me to review pull
requests or choose between options you can weigh yourself.

Ask me first, in one batch, only for: spending money, secrets, payments,
new server-side work, deleting data or Workers, or the product's name and
domain.

When a stage is finished, write its checkpoint into HANDOFF.md → Next as a
short list for me to try on the live site, update docs/HISTORY.md, and
carry on with the next stage without waiting for me. Keep going across
tasks until you are blocked or the stage is done.

Before you stop for any reason, update HANDOFF.md, DEMO_PHASE.md and this
file's "Where it stands" so the next chat can pick up cold, and give me the
prompt for it.

Report in chat the way CLAUDE.md says: a few lines, bad news first, numbers.
```

## When a chat ends

Update "Where it stands" above, and the prompt if the next step changed,
in the same pull request as the chat's last work. `HANDOFF.md` → Now and
Next, `docs/HISTORY.md` and the plan's boxes are updated as always.
