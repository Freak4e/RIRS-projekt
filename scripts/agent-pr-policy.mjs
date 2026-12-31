import { appendFile, readFile } from 'node:fs/promises'
import { pathToFileURL } from 'node:url'

export const reviewerStatus = 'agent-independent-review'
const policyStatus = 'agent-merge-policy'
const retryLabels = ['agent-fix-1', 'agent-fix-2']
const types = new Set(['Bug', 'Task', 'Feature'])
const protectedPaths = [
  /^(?:\.(?:github|agents|codex|claude)\/|scripts\/|backend\/prisma\/|mcp-server\/)/i,
  /^(?:\.mega-linter\.yml|\.jscpd\.json|\.dockerignore|\.gitignore|eslint\.config\.mjs)$/i,
  /^backend\/src\/(?:auth\/|middleware\/|routes\/(?:auth|mcp)\.ts$|controllers\/authController\.ts$)/i,
  /(?:^|\/)(?:AGENTS\.md|CLAUDE\.md|\.env[^/]*|\.mcp\.json|Dockerfile[^/]*|(?:docker-)?compose\.ya?ml|render\.ya?ml|package(?:-lock)?\.json)$/i,
  /\.(?:pem|key|crt|pfx)$/i,
]

export function classify({ labels, paths, issue }) {
  const sizes = issue?.labels.filter(label => label === 'size:small' || label === 'size:large') ?? []
  const valid = sizes.length === 1 && types.has(issue?.type)
  const protectedChange = paths.some(path => protectedPaths.some(pattern => pattern.test(path)))
  const handoff = labels.includes('needs-human')
  const retries = retryLabels.filter(label => labels.includes(label)).length
  const humanRequired = !valid || protectedChange || handoff || sizes[0] === 'size:large' || issue.type === 'Feature'
  return { valid, protectedChange, handoff, retries, humanRequired, automatic: valid && !humanRequired }
}

export function latestHumanApproval(reviews, author, sha) {
  const decisions = new Map()
  for (const review of reviews) {
    if (review.user?.type !== 'User' || review.user.login === author ||
        !['OWNER', 'MEMBER', 'COLLABORATOR'].includes(review.author_association) ||
        !['APPROVED', 'CHANGES_REQUESTED', 'DISMISSED'].includes(review.state)) continue
    decisions.set(review.user.login, review)
  }
  const latest = [...decisions.values()]
  return latest.some(review => review.state === 'APPROVED' && review.commit_id === sha) &&
    !latest.some(review => review.state === 'CHANGES_REQUESTED')
}

export function reviewPassed(result) {
  return result?.approved === true && Array.isArray(result.findings) && result.findings.length === 0
}

const isAgent = pull => pull?.user?.login === 'pullfrog[bot]' && pull.user.type === 'Bot'
const labelsOf = record => record.labels.map(label => label.name)

function issueNumber(body) {
  const matches = [...(body ?? '').matchAll(/^\s*(?:closes|fixes|resolves)\s+#(\d+)\s*$/gim)]
  return matches.length === 1 ? Number(matches[0][1]) : null
}

function github() {
  const root = `/repos/${process.env.GITHUB_REPOSITORY}`
  async function request(path, method = 'GET', body) {
    const response = await fetch(`${process.env.GITHUB_API_URL}${path}`, {
      method,
      headers: {
        Authorization: `Bearer ${process.env.GH_TOKEN}`,
        Accept: 'application/vnd.github+json',
        'X-GitHub-Api-Version': '2026-03-10',
        ...(body && { 'Content-Type': 'application/json' }),
      },
      body: body && JSON.stringify(body),
    })
    if (!response.ok) throw new Error(`GitHub returned ${response.status} for ${method} ${path}`)
    return response.json()
  }
  async function list(path) {
    const items = []
    const delimiter = path.includes('?') ? '&' : '?'
    for (let page = 1; ; page++) {
      const batch = await request(`${path}${delimiter}per_page=100&page=${page}`)
      items.push(...batch)
      if (batch.length < 100) return items
    }
  }
  return { root, request, list }
}

async function load(git, number, agentOnly = true) {
  const path = `${git.root}/pulls/${number}`
  const pull = await git.request(path)
  const canWriteBranch = pull.head.repo?.full_name === process.env.GITHUB_REPOSITORY
  if (pull.state !== 'open' || pull.base.ref !== 'main' ||
      (agentOnly && (!canWriteBranch || !isAgent(pull)))) return null
  const numberOfIssue = issueNumber(pull.body)
  const [files, issue] = await Promise.all([
    git.list(`${path}/files`),
    numberOfIssue ? git.request(`${git.root}/issues/${numberOfIssue}`).catch(error => {
      if (error.message.startsWith('GitHub returned 404')) return null
      throw error
    }) : null,
  ])
  const policy = classify({
    labels: labelsOf(pull),
    paths: pull.changed_files > files.length ? ['.github/'] :
      files.flatMap(file => [file.filename, ...(file.previous_filename ? [file.previous_filename] : [])]),
    issue: issue && issue.state === 'open' && !issue.pull_request &&
      { type: issue.type?.name, labels: labelsOf(issue) },
  })
  return { pull, policy, path }
}

async function writeOutput(values) {
  await appendFile(process.env.GITHUB_OUTPUT, Object.entries(values)
    .map(([name, value]) => `${name}=${value}\n`).join(''))
}

async function addLabel(git, pull, label) {
  if (!labelsOf(pull).includes(label)) {
    await git.request(`${git.root}/issues/${pull.number}/labels`, 'POST', { labels: [label] })
  }
}

function status(git, sha, context, state, description) {
  const target_url = `${process.env.GITHUB_SERVER_URL}/${process.env.GITHUB_REPOSITORY}/actions/runs/${process.env.GITHUB_RUN_ID}`
  return git.request(`${git.root}/statuses/${sha}`, 'POST', { context, state, description, target_url })
}

function reviewResult(raw) {
  try {
    const result = JSON.parse(raw || 'null')
    return typeof result?.approved === 'boolean' &&
      Array.isArray(result.findings) && result.findings.every(finding => typeof finding === 'string') ? result : null
  } catch {
    return null
  }
}

async function prepare(git, number, sha) {
  const context = await load(git, number)
  if (!context || context.pull.draft || context.pull.head.sha !== sha) return
  if (!context.policy.valid) {
    await addLabel(git, context.pull, 'needs-human')
    return
  }
  if (context.policy.handoff) return
  await writeOutput({ review: 'true', number, sha })
}

async function recordReview(git, number, sha) {
  const context = await load(git, number)
  if (!context || context.pull.head.sha !== sha) return
  const { pull, policy } = context
  const result = reviewResult(process.env.REVIEW_RESULT)
  const approved = reviewPassed(result)
  await status(git, sha, reviewerStatus, approved ? 'success' : 'failure',
    approved ? 'Independent reviewer found no issues' : 'Review needs changes or produced no verdict')
  const summary = approved ? 'Independent review passed.' : 'Independent review requires changes or a human check.'
  const findings = result?.findings.slice(0, 20).map(finding => `- ${finding.replaceAll('@', '')}`).join('\n') ?? ''
  await git.request(`${context.path}/reviews`, 'POST', {
    event: 'COMMENT',
    commit_id: sha,
    body: `### ${summary}\n\nCommit: \`${sha}\`\n\n${findings}`.slice(0, 8000),
  })
  if (approved && process.env.CI_FAILED !== 'true') return
  if (!result || !policy.valid || policy.handoff || policy.protectedChange || policy.retries >= retryLabels.length) {
    await addLabel(git, pull, 'needs-human')
    return
  }
  await addLabel(git, pull, retryLabels[policy.retries])
  await writeOutput({ fix: 'true' })
}

async function reconcile(git) {
  let queueEnabled = false
  if (process.env.AGENT_QUEUE_ENABLED === 'true') {
    const [owner, name] = process.env.GITHUB_REPOSITORY.split('/')
    const query = 'query($owner:String!,$name:String!){repository(owner:$owner,name:$name){mergeQueue(branch:"main"){id}}}'
    const response = await git.request('/graphql', 'POST', { query, variables: { owner, name } })
    queueEnabled = Boolean(response.data?.repository?.mergeQueue?.id)
  }
  const pulls = await git.list(`${git.root}/pulls?state=open&base=main`)
  for (const pull of pulls) {
    const sha = pull.head.sha
    const existing = (await git.request(`${git.root}/commits/${sha}/status`)).statuses
    const current = name => existing.find(item => item.context === name)?.state
    const set = async (state, reason) => {
      const previous = existing.find(item => item.context === policyStatus)
      if (previous?.state !== state || previous.description !== reason) {
        await status(git, sha, policyStatus, state, reason)
      }
    }
    const managedByAgent = isAgent(pull)
    if (!managedByAgent && !labelsOf(pull).includes('needs-human') && !issueNumber(pull.body)) {
      await set('success', 'Ordinary pull request')
      continue
    }
    const context = await load(git, pull.number, managedByAgent)
    if (managedByAgent && !context) {
      await set('pending', 'Agent pull request must use a branch in this repository')
      continue
    }
    if (context && context.pull.head.sha !== sha) continue
    const human = !managedByAgent || !context || context.policy.humanRequired
    if (human) {
      const reviews = await git.list(`${git.root}/pulls/${pull.number}/reviews`)
      const approved = latestHumanApproval(reviews, pull.user.login, sha)
      await set(approved ? 'success' : 'pending', approved ? 'Human approved current commit' : 'Human approval required on current commit')
      continue
    }
    if (current(reviewerStatus) !== 'success') {
      await set('pending', 'Independent review required on current commit')
      continue
    }
    await set('success', 'Eligible small issue with successful independent review')
    if (!queueEnabled || pull.draft) continue
    const checks = await git.request(`${git.root}/commits/${sha}/check-runs?per_page=100`)
    const actions = checks.check_runs.filter(check => check.app?.slug === 'github-actions')
    if (!['lint', 'build', 'test'].every(name => actions.find(check => check.name === name)?.conclusion === 'success')) continue
    const confirmed = await load(git, pull.number)
    if (!confirmed?.policy.automatic || confirmed.pull.head.sha !== sha) continue
    const query = 'mutation($id:ID!,$sha:GitObjectID!){enqueuePullRequest(input:{pullRequestId:$id,expectedHeadOid:$sha}){mergeQueueEntry{id}}}'
    const queued = await git.request('/graphql', 'POST', { query, variables: { id: pull.node_id, sha } })
    if (queued.errors && !queued.errors.every(error => /already (?:in|queued|on)/i.test(error.message))) {
      throw new Error(`GitHub could not enqueue PR #${pull.number}. Check the merge queue rules and token permissions.`)
    }
  }
}

async function main() {
  const git = github()
  const [command] = process.argv.slice(2)
  if (command === 'reconcile') return reconcile(git)
  const event = JSON.parse(await readFile(process.env.GITHUB_EVENT_PATH, 'utf8'))
  const reference = event.pull_request ??
    (event.workflow_run?.conclusion === 'failure' && event.workflow_run?.pull_requests?.[0])
  const number = Number(process.env.PR_NUMBER || reference?.number)
  const sha = process.env.PR_SHA || event.workflow_run?.head_sha || reference?.head?.sha
  if (!Number.isSafeInteger(number) || number < 1 || !/^[a-f0-9]{40}$/i.test(sha ?? '')) return
  if (command === 'prepare') return prepare(git, number, sha)
  if (command === 'record') return recordReview(git, number, sha)
  throw new Error('Unsupported agent policy command')
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await main()
