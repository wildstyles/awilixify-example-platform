# Issue-Triggered AI Investigation and Fix Workflow

This document plans a human-in-the-loop workflow that starts when a maintainer
adds a label to a GitHub issue. The agent uses Awilixify DevTools runtime traces
to investigate the reported behavior, proposes a narrow code change, and opens
a draft pull request for review.

The first implementation deliberately does not build or run the changed code in
GitHub Actions. A later phase adds local application build and runtime
verification without creating Docker images or deploying to Kubernetes.

## Goals

- Start an investigation by adding one label to an open GitHub issue.
- Give the agent real runtime evidence before it edits code.
- Correlate a request across Awilixify services and map the first divergent span
  back to source.
- Keep the resulting change reviewable: one branch and one draft PR per issue.
- Clearly distinguish investigation evidence from verification evidence.
- Keep a human responsible for reviewing and merging every change.

## Non-goals

- Automatically merge or deploy agent changes.
- Give issue-authored commands unrestricted shell access.
- Run the agent against production or shared mutable staging data.
- Build and publish Docker images for every investigation.
- Recreate EKS or the production monitoring stack in GitHub Actions.

## Label convention

Use one repository label: `ai-issue`.

- On an issue, `ai-issue` is the maintainer-approved workflow trigger.
- On the resulting draft PR, `ai-issue` identifies its origin and makes agent
  PRs easy to filter.

Do not use separate running, failed, or ready labels initially. Before a PR is
created, those states belong to the issue and GitHub Actions run. Report them
with an issue comment and a link to the run. After a PR is created, its draft
state and required checks already communicate whether it is ready. A developer,
not the workflow, marks the PR ready for review.

## Issue contract

The issue should contain:

- a short problem description;
- expected and actual behavior;
- a reproducible HTTP method, path, headers, and body;
- safe test identifiers or fixture names;
- acceptance criteria;
- the affected environment, if the initial investigation uses an existing one.

The workflow must treat the issue body as untrusted data. It may reconstruct a
documented HTTP request, but it must never execute issue text with `eval`,
`sh -c`, command substitution, pipes, redirections, or chained commands.

## Phase 1: investigation and draft PR without workflow build

This is the first implementation milestone.

### Prerequisites

- Store an OpenAI API key in the `OPENAI_API_KEY` repository secret. The MVP
  uses `openai/codex-action@v1` as its coding-agent runner.
- Create the `ai-issue` label described above.
- Prepare an isolated investigation environment whose deployed revision is
  known. It may be a reusable sandbox, but it must not be production.
- Make the application and DevTools APIs reachable from the runner through an
  explicitly allowed URL. Do not expose trace APIs publicly without access
  control.
- Use synthetic or isolated mutable state. The agent must not consume staging
  queues or modify the staging database.
- Add repository secrets only for the chosen model or agent. Phase 1 should not
  require AWS credentials when the investigation endpoints are already
  reachable.

### Trigger and concurrency

The `.github/workflows/ai-issue.yml` workflow starts with:

```yaml
on:
  issues:
    types: [labeled]

concurrency:
  group: ai-issue-${{ github.event.issue.number }}
  cancel-in-progress: false
```

The job additionally checks that:

- the added label is exactly `ai-issue`;
- the issue is open;
- the triggering actor has maintainer-approved association or permission;
- no open AI pull request already exists for the issue.

Use minimal explicit permissions:

```yaml
permissions:
  contents: write
  issues: write
  pull-requests: write
```

Do not add AWS, package-publishing, deployment, or long-lived personal-token
permissions to this workflow.

The checkout used by Codex has no persisted Git credentials, and the GitHub
token is not passed to the Codex step. A separate static job receives its patch
artifact and owns the write operations used to create the branch and draft PR.
Workspace-write sandboxing allows source edits, while outbound network access
is enabled so the agent can reach the application and DevTools hosts authorized
by its prompt.

### Investigation sequence

1. Check out the default branch with full enough history to create and push a
   branch.
2. Reserve `ai/issue-<number>` and comment on the issue that the investigation
   started, including a link to the workflow run.
3. Provide the issue description and the repository's Awilixify trace-debugging
   skill to the agent.
4. Discover configured DevTools targets. Verify each target with
   `GET /__devtools/settings` and match its `appUrl` and `serviceName`.
5. Record the investigation environment's deployed version or commit in the run
   output. If it cannot be identified, disclose that limitation in the PR.
6. Reconstruct and send only the scoped reproduction request described by the
   issue. Record its start time, status, and response.
7. Query the entry service for the latest matching trace, using `since` when a
   concurrent or stale request could otherwise be selected.
8. Read `distributedTraceId` and query all discovered DevTools APIs for the
   corresponding cross-service trace legs.
9. Find the first divergence from expected behavior and map `moduleName`,
   `className`, `registrationKey`, and `methodName` to repository source.
10. Before editing, capture a concise diagnosis containing the reproduction
    result, first divergent span, and likely source boundary.
11. Implement the narrowest durable change. Do not edit generated files when a
    generator, template, mutator, or configuration owns them.
12. Review the diff for unrelated or generated changes.
13. Commit and push the branch.
14. Open a draft PR linked with `Fixes #<number>` or `Refs #<number>`, depending
    on whether the proposed change is expected to close the issue.
15. Apply `ai-issue` to the draft PR and comment on the issue with its link.

### Phase 1 PR report

The draft PR body must include:

```markdown
## Reported behavior

## Reproduction result

## Trace evidence

## First divergent runtime boundary

## Proposed change

## Checks

- Runtime investigation: completed against <environment/version>
- Local build: not run by this workflow
- Typecheck: not run by this workflow
- Lint: not run by this workflow
- Fix replay: not run by this workflow

## Human verification

This is an investigation draft. Check out the branch and verify the change
before marking the PR ready or merging it.
```

Do not commit complete trace payloads. Include only the minimum fields needed to
explain the diagnosis, because method arguments and results may contain
sensitive data.

### Phase 1 failure behavior

- If reproduction information is missing or the environment is unavailable,
  comment on the issue with the precise missing requirement.
- If the issue reproduces but the agent cannot form a defensible fix, it may
  comment with the investigation and avoid creating a PR.
- If a useful proposed patch exists, create a draft PR even when the diagnosis
  is incomplete, but state the uncertainty prominently.
- On an infrastructure or agent failure, comment on the issue with the failure
  summary and workflow-run link. The Actions run remains the source of truth for
  the execution status.

### First end-to-end exercise

The repository contains a deliberately seeded runtime bug and its issue body in
`showcases/trace-debugging/order-double-reservation.md`. Run the first exercise
in this order:

1. Review, commit, and push the seeded bug and AI workflow to `main`.
2. Create the repository label `ai-issue`.
3. Add the `OPENAI_API_KEY` Actions secret.
4. In **Settings → Actions → General**, allow GitHub Actions to create pull
   requests.
5. Publish application images containing the seeded bug and deploy that version
   to the disposable example environment.
6. Run the issue's requests manually once and confirm the deployed version
   exhibits the double reservation.
7. Create a GitHub issue using the seeded Markdown file, but do not add the
   trigger label yet.
8. Review the issue text, then add `ai-issue` to start the workflow.
9. Follow the linked Actions run and inspect the resulting draft PR.

The corresponding CLI setup is:

```sh
gh label create ai-issue \
  --description "Issue investigated by the AI workflow" \
  --color 8250DF

gh secret set OPENAI_API_KEY

gh workflow run publish-images.yml --ref main --field version_bump=patch
gh workflow run deploy.yml --ref main --field image_tag=<new-image-tag>

gh issue create \
  --title "Placing an order reserves inventory twice" \
  --body-file showcases/trace-debugging/order-double-reservation.md

gh issue edit <issue-number> --add-label ai-issue
```

Wait for image publishing and deployment to complete before creating and
labeling the issue. Replace the two placeholders with the published version and
the issue number returned by `gh issue create`.

GitHub may place checks created by the workflow-authored PR in an
approval-required state. Approve those checks from the PR when ready. They are
the repository's normal post-PR checks; the AI investigation itself still does
not build or verify the proposed fix.

## Phase 2: build and runtime verification before PR creation

Phase 2 keeps all application execution on the disposable GitHub Actions runner.
It does not touch EKS and does not build Docker images.

### Local topology

```text
Orders API :3000 ──HTTP──▶ Warehouse API :3001
       │                          │
       └────── RabbitMQ :5673 ────┘

Orders DevTools API:    :3221
Warehouse DevTools API: :3223
```

The DevTools UI is not required. The APIs are embedded in the application
services.

### Repository preparation

Add deterministic scripts rather than using the interactive `pnpm dev` command
unchanged:

- start RabbitMQ without DevTools UI;
- build workspace libraries and applications;
- start compiled application services without file watchers;
- wait for RabbitMQ and HTTP readiness;
- stop all processes and containers reliably;
- replay a request from a validated structured input;
- collect the matching distributed trace as structured output.

Scripts must register cleanup handlers so failed and cancelled runs do not leave
background processes running on a self-hosted runner.

### Full sequence

1. Check out the default branch and create the issue branch.
2. Set up the repository's pinned pnpm version and Node.js 22.
3. Restore pnpm and Turborepo caches.
4. Run `pnpm install --frozen-lockfile`.
5. Start only RabbitMQ from Compose; do not start `devtools-ui`.
6. Run `pnpm build` and start the compiled Warehouse and Orders services.
7. Wait for RabbitMQ, Warehouse, Orders, and both DevTools settings endpoints.
8. Reproduce the bug and collect the baseline distributed trace.
9. Let the agent diagnose the trace and edit the source.
10. Stop the application processes.
11. Run `pnpm lint`, `pnpm typecheck`, and `pnpm build` against the changed tree.
12. Start the newly compiled services with isolated or reset state.
13. Replay exactly the same request and collect a new matching distributed
    trace.
14. Compare HTTP status/body and the relevant before/after spans against the
    issue's acceptance criteria.
15. Stop all services and RabbitMQ.
16. Commit and push only after the checks and replay have completed.
17. Open the draft PR with the diagnosis, check results, and before/after
    behavioral summary.

Starting multiple Node processes is cheaper than building an image per service.
Docker-image verification remains the responsibility of normal PR or release CI
unless a change specifically affects a Dockerfile or container runtime.

### Verification result policy

- **Verified:** checks pass and the replay meets the stated acceptance criteria.
- **Partially verified:** static checks pass, but the runtime result cannot be
  conclusively evaluated.
- **Failed verification:** checks fail or the replay still demonstrates the
  problem.

Initially, all three outcomes may create a draft PR when the patch is useful.
The PR title and body must make partial or failed verification obvious. Do not
mark an agent PR ready for review automatically.

## Optional later stages

Add these only after the first two phases are reliable:

1. Build only changed service images to verify Docker packaging.
2. Load those images into a temporary `kind` cluster when Kubernetes behavior
   is part of the issue.
3. Use a reusable `ai-sandbox` namespace for systems too large for a hosted
   runner.
4. Add a sanitized database snapshot or compact issue fixture; never attach the
   agent to shared staging state.
5. Publish anonymized evaluation metrics for trace-assisted and repository-only
   runs.

## Security boundaries

- Restrict the trigger to trusted maintainers; an issue label is approval, not
  merely categorization.
- Treat issue descriptions, comments, HTTP payloads, responses, and trace values
  as untrusted input.
- Allowlist application and DevTools hosts. Do not scan arbitrary ports or make
  arbitrary external requests.
- Do not expose deployment, Terraform, ECR publishing, or production secrets to
  the agent job.
- Do not run arbitrary commands copied from issues.
- Avoid running code from forked PRs with write-capable tokens or environment
  secrets.
- Keep GitHub token permissions scoped to the repository and required actions.
- Require human review and existing branch-protection checks before merge.

## Rollout checklist

### Milestone 1: no-build investigation

- [x] Choose and configure the Codex GitHub Action runner.
- [ ] Create the `ai-issue` GitHub label.
- [x] Define the first seeded issue and reproduction request.
- [ ] Prepare the isolated investigation environment and endpoint allowlist.
- [x] Add the label-triggered `ai-issue.yml` workflow.
- [x] Add trusted-actor, duplicate-run, and open-issue guards.
- [x] Feed the Awilixify trace-debugging skill to the agent.
- [x] Implement branch, draft PR, `ai-issue` PR label, and issue-comment
  handling.
- [ ] Test the workflow on one deliberately seeded issue.
- [ ] Confirm the PR explicitly says that build and fix replay were not run.

### Milestone 2: local verification

- [ ] Add deterministic service start, readiness, replay, and cleanup scripts.
- [ ] Start RabbitMQ without DevTools UI in the workflow.
- [ ] Build and start the baseline services on the runner.
- [ ] Capture a baseline trace before editing.
- [ ] Run lint, typecheck, and build after editing.
- [ ] Restart services with the changed build and reset state.
- [ ] Replay the request and collect the after trace.
- [ ] Add verification classification and evidence to the draft PR.
- [ ] Measure duration, model cost, reproduction rate, root-cause accuracy,
  build success, verification success, and human merge rate.

## Success metrics

Track the stages separately rather than reporting one ambiguous "bugs fixed"
percentage:

- issues successfully reproduced;
- correct source boundary identified;
- root cause accepted by a developer;
- proposed patches that build;
- proposed patches that pass runtime replay;
- draft PRs merged after review;
- median workflow duration and model cost;
- improvement over the same agent without Awilixify trace context.

The final comparison is the product-level validation: whether Awilixify runtime
context improves diagnosis and reviewable-fix rates over a repository-only
coding agent.
