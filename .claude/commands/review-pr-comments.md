---
allowed-tools: mcp__forgejo__pull_request__get, mcp__forgejo__pull_request__list_reviews, mcp__forgejo__pull_request__get_review_comments, mcp__forgejo__issue__comment_list, Bash(curl *), Bash(git *), Bash(jq *), Read, Glob, Grep, Edit, Write, EnterPlanMode
argument-hint: <pr-number> [--bot <username>] [--apply]
description: Review AI bot comments on a PR, evaluate their merit, and optionally implement worthwhile suggestions
---

# Review AI Bot PR Comments

Review and triage the reviewer bot's findings on `braxton/Paras` PR: $ARGUMENTS

## Current State

- Repository: `braxton/Paras` on Forgejo (https://git.braxt.in); there is no GitHub remote, so never use `gh`.
- Current branch: !`git branch --show-current`
- Base branch for PRs: `dev` (`master` is the release branch)

## Task

Fetch the reviewer bot's review(s) on a Forgejo PR, evaluate each finding against the actual codebase, and present a
prioritized assessment. Optionally apply the worthwhile changes.

### 1. Parse Arguments

- **Required**: PR number (first positional argument)
- **Optional**: `--bot <username>` — only this reviewer's reviews (default: `agent-bot`)
- **Optional**: `--apply` — after review, implement the approved suggestions

The reviewer is `scripts/pr-review.sh`, run by `.forgejo/workflows/pr-review.yml`. It posts one **review** per run as
the `agent-bot` account with the body `🤖 **Claude review** (<model>) — verdict: \`<verdict>\`, <n> finding(s)` followed
by a summary. Findings are either inline review comments prefixed `[HIGH]`, `[MEDIUM]` or `[LOW]`, or, when inline
placement failed, bullet lines in the review body of the form `` - `path:line` [SEVERITY] text ``. It never posts plain
issue comments. Humans (`braxton`) may also leave reviews or comments; list them separately and do not treat them as bot
findings.

### 2. Fetch PR Details and Reviews

Use the Forgejo MCP tools (owner `braxton`, repo `Paras`): `mcp__forgejo__pull_request__get` for title, body,
`head.ref`, `base.ref`, `draft`, `mergeable`; `mcp__forgejo__pull_request__list_reviews` for the reviews;
`mcp__forgejo__pull_request__get_review_comments` for each review's inline comments; `mcp__forgejo__issue__comment_list`
for human discussion. When a tool is missing or truncates, use the REST API with the same token:

```bash
API=https://git.braxt.in/api/v1/repos/braxton/Paras
H=(-H "Authorization: token $FORGEJO_TOKEN_MCP")
curl -sS "${H[@]}" "$API/pulls/<n>/reviews" | jq '.[] | {id, user: .user.login, state, comments_count, body, submitted_at}'
curl -sS "${H[@]}" "$API/pulls/<n>/reviews/<review-id>/comments" | jq '.[] | {path, line: .original_position, body, commit_id}'
curl -sS "${H[@]}" "$API/issues/<n>/comments" | jq '.[] | {user: .user.login, body, created_at}'
curl -sS "${H[@]}" "$API/pulls/<n>.diff"
```

Only the **latest** bot review reflects the current head: every push triggers a new run, so compare `commit_id` against
`head.sha` and mark findings from older reviews as "stale (reviewed <sha>)" unless the line still exists unchanged.

If no reviews from the bot exist, list every reviewer and commenter so the user can pick with `--bot`.

### 3. Extract All Actionable Findings

Collect findings from BOTH sources into one list:

**From inline review comments**: path and line are given; strip the `[SEVERITY]` prefix into a severity column.

**From the review body**: parse the `` - `path:line` [SEVERITY] text `` bullets. Ignore the header line and the summary
paragraph unless they state a concrete recommendation.

Each finding should have: file path, line, severity, description, and the bot's recommendation.

### 4. Read Relevant Source Files

For each finding, read the actual source file at the PR head (`git fetch origin <head.ref>` then
`git show origin/<head.ref>:<path>`), not just the diff hunk. Check `AGENTS.md` when the finding cites a project rule.

### 5. Evaluate Each Finding

| Criteria        | Description                                                  |
| --------------- | ------------------------------------------------------------ |
| **Correctness** | Is the bot's analysis technically accurate?                  |
| **Relevance**   | Does it apply to this codebase's patterns and conventions?   |
| **Impact**      | Would implementing this meaningfully improve the code?       |
| **Effort**      | How much work is needed vs the benefit gained?               |
| **Risk**        | Could this change introduce bugs or break existing behavior? |

Verdicts:

- **IMPLEMENT** — correct, valuable, low-risk.
- **CONSIDER** — has merit but needs adjustment, or is a style preference. Discuss with the user.
- **SKIP** — incorrect, irrelevant, already handled, or not worth the effort.

### 6. Present Results

```markdown
## PR #<number>: <title>  (head <short sha>, bot verdict: <verdict>)

### Reviewer: <username> — <total> findings (review <id>, <n> inline, <m> from the body)

### IMPLEMENT (<count>)

#### 1. <file>:<line> [<severity>] — <short description>

**Bot says**: <summary> **Assessment**: <why it is worth doing> **Suggested fix**: <concrete change>

### CONSIDER (<count>)

#### 1. <file>:<line> [<severity>] — <short description>

**Bot says**: <summary> **Assessment**: <pros/cons>

### SKIP (<count>)

#### 1. <file>:<line> [<severity>] — <short description>

**Bot says**: <summary> **Why skip**: <reason>

### Summary

| Verdict   | Count |
| --------- | ----- |
| IMPLEMENT | <n>   |
| CONSIDER  | <n>   |
| SKIP      | <n>   |

**Recommendation**: <1-2 sentences, including whether the PR is ready for /land-pr>
```

When the bot posted zero findings, say so in two lines and skip the tables.

### 7. Apply Changes (if --apply)

If `--apply` is passed or the user confirms:

1. **Enter Plan Mode first** with `EnterPlanMode`: which items change, which files, order, risks.
2. **Wait for approval** of the plan.
3. Check out the PR branch (`git fetch origin <head.ref> && git checkout <head.ref>`), apply the changes there.
4. Verify: `npm run typecheck && npm run lint:check && npm test`.
5. Commit on the PR branch as `fix(review): address review feedback` and show the diff stat. Push only when the user
   says so; a push re-runs the reviewer, so wait for the new review before `/land-pr`.

Any UI change must be shown to the user (emulator screenshot) before it is pushed.

If `--apply` is NOT passed, ask which suggestions the user wants, then follow the same plan-first flow.

## Error Handling

**PR not found**: "Error: PR #<number> not found in braxton/Paras."

**No bot reviews**: "No reviews from `<bot>` on PR #<number>. Reviewers and commenters: <list>. Use `--bot <username>`."

**No PR number**: "Error: Please provide a PR number. Usage: /review-pr-comments 177"

## Examples

```
/review-pr-comments 205            # agent-bot's findings on #205
/review-pr-comments 205 --apply    # and implement the agreed ones on the PR branch
/review-pr-comments 205 --bot braxton
```
