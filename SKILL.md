---
name: distro-visual-plan
description: >-
  Turn implementation, architecture, product, or engagement plans into rich
  local HTML review pages with diagrams, UI outlines, file maps, decisions,
  open questions, and comments. Use when the user asks for a visual plan,
  interactive plan, reviewable plan, stakeholder review page, or a plan people
  can comment on. Runs entirely locally and requires no hosted plan viewer.
---

# Distro Visual Plan

Create a self-contained, locally served HTML plan that is easy to scan and
review. This skill borrows the planning discipline of Builder.io's MIT-licensed
`visual-plan` skill, but replaces its MDX, MCP, and Agent-Native viewer workflow
with a prebuilt local React/Vite/Tailwind renderer, JSON, and a bundled Python
server.

## Non-negotiable local behavior

- Do not call a hosted Plan API, MCP connector, database, or external viewer.
- Do not generate MDX.
- Keep plan content in `plan.json` and comments in `comments.json`.
- Render with the bundled static React build. Plan viewers need no package
  install, build step, account, or external application.
- Serve with `scripts/server.py`, bound to `localhost` unless the user explicitly
  asks to share it on their local network.
- Never run a tunnel or publish the plan without explicit approval.

## When to use

Use this skill when a plan benefits from human review before implementation:
multi-file changes, architecture or data decisions, UI flows, customer
engagements, risky migrations, or ambiguous scope. Skip it for trivial fixes
whose diff is easier to review than a plan.

## Planning discipline

1. Research first. Ground the plan in real files, symbols, APIs, schemas, and
   existing patterns when a repository is involved.
2. Make hard-to-reverse decisions explicit: public contracts, identifiers,
   data shape, ownership, auth boundaries, rollout, and migration strategy.
3. State objective, success criteria, scope, non-goals, approach, rationale,
   implementation steps, risks, verification, and unresolved questions.
4. For UI work, show concrete screens and states on the dedicated dotted canvas.
   The canvas must retain its top command bar, pan/zoom controls, connected
   artboards, and anchored comment flow. For backend work, prefer architecture
   and data-flow sections rather than decorative wireframes.
5. Keep the plan standalone. A reviewer should understand it without chat
   history.
6. Planning is read-only unless the user separately approves implementation.

## Required UI design workflow

Use this workflow only when the scenario has a meaningful user-facing UI,
interaction flow, or design decision. Do not force it onto backend,
architecture-only, migration-only, data-only, or operational plans.

For a plan with a meaningful UI surface:

1. Discover and invoke the **Distro Design** skill before composing the UI when
   that skill is available in the host. Treat its output and design guidance as
   the primary source for screen composition, components, visual language, and
   interaction detail. Do not bypass it in favor of generic placeholder mocks.
2. If a dedicated UX evaluation skill is available, invoke it after the first
   design pass. Otherwise perform the evaluation directly using the criteria
   below.
3. Revise the UI based on the evaluation before generating the final plan.
4. Record the evaluation in `ux_evaluation`; do not add another top-level
   section. Render it inside **Evals and verification**.

The UX evaluation must check:

- information architecture and grouping;
- visual hierarchy and primary action clarity;
- labels, navigation, and wayfinding;
- interaction feedback, loading, empty, success, and error states;
- accessibility, contrast, focus order, and keyboard behavior;
- consistency with the product shell and design system;
- responsive behavior and content density;
- failure recovery and prevention of destructive mistakes.

UI flows must show state transitions, not a sequence of unrelated screens. Each
destination screen must represent the result of the previous interaction. For
example, if Screen 1 has an “Open request” action, Screen 2 must show the request
selected/opened state. Put the action in `transition.trigger`, name the resulting
state, and list the elements that changed. Connector labels use that trigger.
Do not repeat an unchanged screen as the next step.

## Plan content

Create JSON matching `templates/plan.schema.json`. Do not invent customer facts,
links, metrics, or codebase details. Clearly label fictional examples as such.
Every implementation step should explain what changes, what it reuses, and how
it is verified. Every UI screen should include its rationale.

Every plan must include `sample_data` showing the representative input used by
the solution, UI, API, and evals. State whether it is `Synthetic`, `Anonymized`,
or `User-provided`; show exact example records or payload values; and identify
where each record is used. Keep it small but sufficient to reproduce planned
states and evaluation scenarios. Never include secrets, personal data, or
confidential customer values. The generator rejects plans without sample data.

Choose the narrative and section order that best fits the ask. Do not force
every plan into the same outline: architecture plans should lead with system
boundaries and decisions, migrations with current/target state and rollout,
engagement plans with outcomes and workstreams, and UI plans with the product
experience. For a plan focused on solving a customer problem, prefer this
product narrative:

Keep every visual plan to **six or seven key sections maximum**. Combine related
material into subsections rather than creating a long left navigation. The
section order must tell a logical story from context to decision to execution
to proof. Use crisp, concrete copy: no weasel words, throat-clearing, repeated
claims, inflated adjectives, or long explanations. Include only enough detail
to understand the scenario, decision, core mechanics, and validation.

1. **Problem and evidence** — explain the current experience in the customer's
   language, who is affected, why it matters now, and the few numbers that prove
   the problem. Do not invent values.
2. **What success looks like** — define measurable target outcomes separately
   from current-state problem metrics.
3. **Proposed solution** — describe the product concept, operating model,
   principles, tradeoffs, and why this approach solves the stated problem.
4. **Experience and UI outline** — show detailed screens and states on the canvas.
   Add numbered callouts to important regions and include a clear rationale for
   every screen. Do not default to generic low-fidelity boxes when available
   context supports meaningful labels, content, controls, and states.
   Never manually position screens so they overlap. The renderer lays artboards
   out from their declared `surface` dimensions; preserve meaningful screen
   order and let the canvas expand horizontally for longer flows.
   Every screen after the first must declare how it follows from the prior
   screen and visually reflect the clicked/selected/submitted state.
5. **Technical plan and sample data** — cover architecture, data flow, file
   map, contracts, implementation sequence, failure states, and rollout.
   Include a clearly labeled **Sample input data** subsection.
6. **Evals and verification** — define representative scenarios, measurable
   criteria, pass thresholds, evidence to capture, and end-to-end checks. Evals
   should test whether the proposed solution solves the user problem, not only
   whether the code builds.
7. **Risks and open questions** — end with decisions that still need human
   input, including a recommended default where possible.

## Generate and serve

```bash
python3 ~/.copilot/skills/distro-visual-plan/scripts/new_plan.py \
  --slug <slug> \
  --content /absolute/path/to/content.json \
  --out-dir plans

python3 ~/.copilot/skills/distro-visual-plan/scripts/server.py \
  plans/<slug> [port]
```

Run the server detached so it remains available during review. Open the printed
localhost URL and verify that `/plan.json` returns the expected title.

Generated folder:

```text
plans/<slug>/
  index.html
  plan.json
  plan-context.json
  comments.json
```

## Feedback

Reviewers can comment on any section. The local server appends timestamped
entries to `comments.json`. When asked to revise the plan:

1. Read `comments.json`.
2. Address each relevant comment explicitly in the source content.
3. Regenerate the plan; existing comments must not be overwritten.
4. Reopen or refresh the local URL.

## Extensions from other skills

Other skills can add content or UI without modifying this renderer. They should
write an extension JSON matching `templates/extension.schema.json`, then merge
it into a plan:

```bash
python3 ~/.copilot/skills/distro-visual-plan/scripts/add_extension.py \
  --plan plans/<slug>/plan.json \
  --extension /absolute/path/to/extension.json
```

Extensions declare a stable `id`, title, narrative placement, and one or more
blocks. Supported blocks are `prose`, `metrics`, `cards`, `checklist`, `table`,
and `ui`. A `ui` block accepts HTML and CSS rendered in a sandboxed iframe;
scripts are disabled unless the extension explicitly sets `interactive: true`.
Do not use an extension to duplicate a native section that belongs in the main
plan schema.

## Sharing

The default `localhost` URL works only on the user's machine. If the user asks
for same-network access, pass `--host 0.0.0.0` and share the machine's LAN URL.
External sharing requires a separate hosting or tunneling decision and explicit
user approval.
