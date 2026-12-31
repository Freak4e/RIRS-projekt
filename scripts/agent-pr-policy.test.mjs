import assert from 'node:assert/strict'
import { test } from 'node:test'
import { classify, latestHumanApproval, reviewPassed } from './agent-pr-policy.mjs'

const issue = (type, ...labels) => ({ type, labels })
const policy = (request, labels = [], paths = ['frontend/src/pages/Avtorji/Avtorji.tsx']) =>
  classify({ labels, paths, issue: request })

test('only small bugs and tasks qualify for automatic queueing', () => {
  for (const type of ['Bug', 'Task']) assert.equal(policy(issue(type, 'size:small')).automatic, true)
  assert.equal(policy(issue('Feature', 'size:small')).humanRequired, true)
  assert.equal(policy(issue('Bug', 'size:large')).humanRequired, true)
  assert.equal(policy(issue('Task')).valid, false)
  assert.equal(policy(issue('Task', 'size:large', 'size:small')).valid, false)
})

test('reserved revisions and protected files leave decisions with a maintainer', () => {
  const small = issue('Task', 'size:small')
  assert.equal(policy(small, ['agent-fix-1', 'agent-fix-2']).retries, 2)
  assert.equal(policy(small, ['needs-human']).automatic, false)
  for (const path of ['.github/workflows/ci-cd.yml', 'mcp-server/src/index.ts', 'backend/.env.example', 'docs/AGENTS.md']) {
    assert.equal(policy(small, [], [path]).protectedChange, true, path)
  }
})

test('human approval must come from another maintainer, for the current sha', () => {
  const makeReview = (login, state, sha, type = 'User') => ({
    user: { login, type },
    state,
    commit_id: sha,
    author_association: 'COLLABORATOR',
  })
  const review = makeReview('maintainer', 'APPROVED', 'new')
  assert.equal(latestHumanApproval([review], 'author', 'old'), false)
  assert.equal(latestHumanApproval([review], 'maintainer', 'new'), false)
  assert.equal(latestHumanApproval([makeReview('bot', 'APPROVED', 'new', 'Bot')], 'author', 'new'), false)
  assert.equal(latestHumanApproval([review], 'author', 'new'), true)
  assert.equal(latestHumanApproval([review, makeReview('maintainer', 'DISMISSED', 'new')], 'author', 'new'), false)
  assert.equal(latestHumanApproval([review, makeReview('another', 'CHANGES_REQUESTED', 'old')], 'author', 'new'), false)
})

test('review approval requires an explicit positive verdict and no findings', () => {
  assert.equal(reviewPassed(null), false)
  assert.equal(reviewPassed({ approved: true }), false)
  assert.equal(reviewPassed({ approved: true, findings: ['Missing validation'] }), false)
  assert.equal(reviewPassed({ approved: true, findings: [] }), true)
})
