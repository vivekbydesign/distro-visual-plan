# Distro Visual Plan

Distro Visual Plan is a GitHub Copilot CLI skill for turning implementation,
architecture, product, and engagement plans into local HTML review pages.
Generated plans can include diagrams, UI flows, file maps, decisions, sample
data, verification criteria, and reviewer comments.

The viewer runs locally. It does not require a hosted plan service, account, or
external application.

## Install

Clone the repository into your Copilot skills directory:

```bash
git clone https://github.com/vivekbydesign/distro-visual-plan.git \
  ~/.copilot/skills/distro-visual-plan
```

Restart Copilot CLI if it is already running. The skill is then available as
`distro-visual-plan`.

## Use

Ask Copilot CLI for a visual or reviewable plan, for example:

```text
Create a visual implementation plan for this feature.
```

The skill generates a self-contained plan folder with:

```text
plans/<slug>/
  index.html
  plan.json
  plan-context.json
  comments.json
```

To generate a plan directly from JSON:

```bash
python3 ~/.copilot/skills/distro-visual-plan/scripts/new_plan.py \
  --slug example-plan \
  --content ~/.copilot/skills/distro-visual-plan/examples/sample-plan.json \
  --out-dir plans
```

Serve it locally:

```bash
python3 ~/.copilot/skills/distro-visual-plan/scripts/server.py \
  plans/example-plan
```

Open <http://localhost:8420>. Reviewer comments are saved in
`comments.json`.

## Development

The prebuilt renderer is committed so people viewing generated plans do not
need Node.js. To change the renderer:

```bash
cd renderer
npm install
npm run build
```

## License

[MIT](LICENSE)
