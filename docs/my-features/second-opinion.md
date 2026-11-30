# Second opinion

Feature 7. Switch id: `second-opinion`.

## Does T3 Code already do this?

No. The closest thing is the PR review guide, which is per pull request, runs a long investigation, and needs Codex or Claude. Nothing reviews a thread's plan with a different model.

## What it does

A **Second opinion** section in a chat's details panel. Pick a reviewer model from any of your providers (it defaults to a strong one: Opus, Fable or GPT-6), then press **Get a second opinion**. The reviewer reads:

- your latest request
- the thread's latest proposed plan, or the agent's last reply if there's no plan
- every file change in the thread so far

It answers with a **Verdict**, **Biggest risks**, **What I'd change** and **Questions to ask the agent**. It's read-only: it runs in an empty temporary folder through T3 Code's text-generation router and can't touch the project.

## Design

- A `secondOpinion` job on the `myFeatures.ai` action from feature 4. Only my own contract and server files changed.
- `apps/web/src/my-features/second-opinion/SecondOpinionSection.tsx`. `ThreadDetailsPanel` now also passes `threadId` (null for drafts).

## Not now

- Sending the review back into the thread automatically. You can copy it.
- Showing in folders that aren't Git repos. The section lives with the other Git-panel sections.
