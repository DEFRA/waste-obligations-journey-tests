import { test } from 'node:test'
import assert from 'node:assert/strict'
import SkippedTestsReporter from '../utils/skipped-tests-reporter.js'

test('skipped scenarios report reasons and escaped GitHub warnings without changing outcomes', () => {
  const originalWrite = process.stdout.write
  const originalGithubActions = process.env.GITHUB_ACTIONS
  let output = ''
  process.env.GITHUB_ACTIONS = 'true'
  process.stdout.write = (chunk) => {
    output += chunk
    return true
  }
  try {
    const reporter = new SkippedTestsReporter()
    const scenario = {
      titlePath: () => ['', 'chrome-android', 'scenario 100%\n::error::text'],
      annotations: [{ type: 'skip', description: 'Azure-only step' }]
    }
    reporter.onTestEnd(scenario, { status: 'passed' })
    reporter.onTestEnd(scenario, { status: 'failed' })
    assert.equal(output, '')
    reporter.onTestEnd(scenario, { status: 'skipped' })
    reporter.onTestEnd({ ...scenario, annotations: [] }, { status: 'skipped' })
    reporter.onEnd()
    assert.match(output, /SKIPPED SCENARIO: chrome-android/)
    assert.match(output, /Reason: Azure-only step/)
    assert.match(output, /No skip reason recorded/)
    assert.match(output, /::warning::.*100%25%0A::error::text/)
    assert.doesNotMatch(output, /^::error::/m)
    assert.match(output, /2 scenario\(s\) SKIPPED/)
  } finally {
    process.stdout.write = originalWrite
    if (originalGithubActions === undefined) delete process.env.GITHUB_ACTIONS
    else process.env.GITHUB_ACTIONS = originalGithubActions
  }
})

test('fails the run for a skipped scenario only when asked to', () => {
  const originalWrite = process.stdout.write
  const originalFail = process.env.FAIL_ON_SKIPPED_SCENARIOS
  process.stdout.write = () => true
  try {
    const scenario = { titlePath: () => ['scenario'], annotations: [] }
    const skipped = new SkippedTestsReporter()
    skipped.onTestEnd(scenario, { status: 'skipped' })
    const allRan = new SkippedTestsReporter()
    allRan.onTestEnd(scenario, { status: 'passed' })

    delete process.env.FAIL_ON_SKIPPED_SCENARIOS
    assert.equal(skipped.onEnd(), undefined)

    process.env.FAIL_ON_SKIPPED_SCENARIOS = 'true'
    assert.deepEqual(skipped.onEnd(), { status: 'failed' })
    assert.equal(allRan.onEnd(), undefined)
  } finally {
    process.stdout.write = originalWrite
    if (originalFail === undefined) delete process.env.FAIL_ON_SKIPPED_SCENARIOS
    else process.env.FAIL_ON_SKIPPED_SCENARIOS = originalFail
  }
})
