import assert from 'node:assert/strict'
import { createHash, randomUUID } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, realpathSync, renameSync, writeFileSync } from 'node:fs'
import { dirname, isAbsolute, join, relative, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import { isDeepStrictEqual } from 'node:util'

const file = fileURLToPath(import.meta.url)
const base = JSON.parse(readFileSync(join(dirname(file), 'baseline.json'), 'utf8'))
const work = join(dirname(file), 'work')
const root = dirname(dirname(file))
const areas = ['editor', 'validation', 'persistence', 'execution', 'error', 'workflow', 'debug', 'special']
const modes = ['workflow', 'chatflow', 'pipeline']
const read = path => JSON.parse(readFileSync(join(work, path), 'utf8'))
const present = path => existsSync(join(work, path))
const hash = x => createHash('sha256').update(JSON.stringify(x)).digest('hex')
const valid = x => typeof x === 'string' && x.trim().length > 0
const object = x => x !== null && typeof x === 'object' && !Array.isArray(x) && Object.keys(x).length > 0
const key = x => valid(x) && /^[a-z0-9][a-z0-9_.-]*$/.test(x)
const own = (o, k) => Object.hasOwn(o, k)
const result = id => 'results/' + id + '.json'
const plan = id => 'plans/' + id + '.json'

function save(path, data) {
  const dest = join(work, path)
  mkdirSync(dirname(dest), { recursive: true })
  const partial = dest + '.' + randomUUID()
  writeFileSync(partial, JSON.stringify(data, null, 2) + '\n', { flag: 'wx', mode: 0o600 })
  renameSync(partial, dest)
}

function unique(list, label, empty = false) {
  assert(Array.isArray(list) && (empty || list.length > 0), label + ' 需要数组')
  assert(list.every(key) && new Set(list).size === list.length, label + ' 存在无效或重复标识')
}

export function fingerprint(paths, cache = new Map()) {
  assert(Array.isArray(paths) && paths.every(valid), '需要提供受影响的源码文件路径数组')
  return paths.map(path => {
    assert(!isAbsolute(path) && !path.split(/[\\/]/).includes('..'), '源码路径需要相对于中台根目录')
    const abs = realpathSync(join(root, path))
    const rel = relative(root, abs)
    assert(!isAbsolute(rel) && !rel.startsWith('..' + sep) && !rel.startsWith('dify-parity' + sep + 'work' + sep), '只能跟踪中台的源码和测试文件')
    if (!cache.has(abs)) cache.set(abs, createHash('sha256').update(readFileSync(abs)).digest('hex'))
    return [path, cache.get(abs)]
  })
}

export function validateProject(p) {
  assert(/^[a-f0-9]{40}$/.test(p.difyCommit) && valid(p.engineRevision), '核实 Dify 和引擎版本')
  assert(valid(p.reference) && valid(p.target) && p.reference.trim() !== p.target.trim(), '需要两个独立环境标识')
  unique(p.inventory, 'inventory')
  assert(Array.isArray(p.tasks) && p.tasks.length, '缺少节点任务')
  const ids = p.tasks.map(t => t.id)
  unique(ids, 'tasks')
  const covered = []
  const seen = new Set()
  for (const t of p.tasks) {
    assert(!['discover', 'regression', 'constructor', 'prototype'].includes(t.id), '保留名称 ' + t.id)
    unique(t.modes, t.id + '.modes')
    assert(t.modes.every(m => modes.includes(m)), '无效模式 ' + t.id)
    unique(t.related, t.id + '.related', true)
    unique(t.requires, t.id + '.requires', true)
    assert(t.requires.every(id => seen.has(id)), t.id + ' 的依赖必须先于本任务，检查未知依赖和环路')
    assert(Number.isSafeInteger(t.revision) && t.revision > 0, '版本应为正整数 ' + t.id)
    covered.push(t.id, ...t.related)
    seen.add(t.id)
  }
  unique(covered, '节点归属')
  assert.deepEqual(covered.sort(), [...p.inventory].sort(), '每个清单条目必须恰好归属一个任务')
  if (p.difyCommit === base.difyCommit) {
    assert.equal(p.engineRevision, base.engineRevision, '执行引擎版本与 Dify 依赖不符')
    for (const [id, related] of Object.entries(base.groups)) {
      assert(seen.has(id), '缺少独立任务 ' + id)
      for (const type of related) assert(covered.includes(type), '缺少关联类型 ' + type)
    }
  }
  return p
}

export function validateCases(task, cases) {
  assert(Array.isArray(cases) && cases.length, '缺少测试用例 ' + task.id)
  unique(cases.map(c => c.id), '用例')
  for (const c of cases) {
    assert(task.modes.includes(c.mode) && key(c.area) && object(c.input), '用例缺少有效模式、类别或输入 ' + c.id)
  }
  for (const mode of task.modes) {
    for (const area of areas) {
      assert(cases.some(c => c.mode === mode && c.area === area), [task.id, mode, area].join(' / ') + ' 缺少用例')
    }
  }
  for (const type of task.related) {
    assert(cases.some(c => c.area === 'related.' + type), '缺少关联类型用例 ' + type)
  }
  return cases
}

// 只输出差异路径，避免把请求值与凭据打印到终端。
export function differences(a, b, path = '$', out = []) {
  if (isDeepStrictEqual(a, b)) return out
  if (a !== null && b !== null && typeof a === 'object' && typeof b === 'object' && Array.isArray(a) === Array.isArray(b)) {
    for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) {
      const child = path + '[' + JSON.stringify(k) + ']'
      if (!own(a, k) || !own(b, k)) out.push(child)
      else differences(a[k], b[k], child, out)
    }
  } else out.push(path)
  return out
}

function context() {
  const p = validateProject(read('project.json'))
  const { difyCommit, engineRevision, reference, target } = p
  const keys = new Map()
  const cache = new Map()
  const shared = fingerprint(p.sharedFiles, cache)
  const rows = p.tasks.map(t => {
    const cases = present(plan(t.id)) ? validateCases(t, read(plan(t.id))) : null
    const files = fingerprint(t.files, cache)
    const signature = hash([difyCommit, engineRevision, reference, target, shared, files, t, cases, t.requires.map(k => keys.get(k))])
    keys.set(t.id, signature)
    return { task: t, cases, signature }
  })
  return { p, rows }
}

function evaluate(row) {
  const { task, cases, signature } = row
  if (!cases) return { state: 'PLAN' }
  if (!present(result(task.id))) return { state: 'RUN' }
  return inspectReport(row, read(result(task.id)))
}

export function inspectReport({ task, cases, signature }, r) {
  if (r.signature !== signature || r.complete !== true) return { state: 'RUN' }
  assert(valid(r.batch) && Array.isArray(r.samples) && r.samples.length === cases.length, '用例记录不完整 ' + task.id)
  const diff = []
  for (const [i, sample] of r.samples.entries()) {
    assert(sample.id === cases[i].id && object(sample.dify) && object(sample.target), '缺少实际观测 ' + cases[i].id)
    const paths = differences(sample.dify, sample.target)
    if (paths.length) diff.push({ id: sample.id, paths })
  }
  if (diff.length) return { state: 'REPAIR', diff }
  return { state: 'PASS', batch: r.batch, digest: hash(r) }
}

export function select(tasks, states, blocks) {
  const ready = new Set()
  const pending = []
  for (const t of tasks) {
    const waiting = t.requires.filter(id => !ready.has(id))
    const state = states.get(t.id)
    if (own(blocks, t.id)) pending.push({ id: t.id, state: 'BLOCKED', reason: blocks[t.id] })
    else if (waiting.length) pending.push({ id: t.id, state: 'WAIT', waiting })
    else if (state.state === 'PASS') ready.add(t.id)
    else pending.push({ id: t.id, ...state })
  }
  const next = pending.find(t => !['WAIT', 'BLOCKED'].includes(t.state))
  const action = next ? 'TASK' : pending.length ? 'BLOCKED' : 'REGRESSION'
  return { action, next, passed: ready.size, total: tasks.length, pending }
}

export function status() {
  const blocks = present('blocks.json') ? read('blocks.json') : {}
  assert(blocks && typeof blocks === 'object' && !Array.isArray(blocks) && Object.values(blocks).every(valid), '阻塞记录必须说明真实原因')
  if (own(blocks, 'discover')) return { action: 'BLOCKED', reason: blocks.discover }
  if (!present('project.json')) return { action: 'DISCOVER', release: base.release }
  const { p, rows } = context()
  for (const id of Object.keys(blocks)) assert(id === 'regression' || p.tasks.some(t => t.id === id), '未知阻塞标识 ' + id)
  const states = new Map(rows.map(row => [row.task.id, evaluate(row)]))
  const s = select(p.tasks, states, blocks)
  if (s.action !== 'REGRESSION') return s
  if (own(blocks, 'regression')) return { ...s, action: 'BLOCKED', reason: blocks.regression }
  if (!present('quality.json')) return s
  const q = read('quality.json')
  const validBatch = [...states.values()].every(v => v.batch === q.batch)
  const digests = [...states.values()].map(v => v.digest)
  if (validBatch && isDeepStrictEqual(q.digests, digests) && validQuality(q.checks)) return { ...s, action: 'DONE' }
  return s
}

export function validQuality(checks) {
  return Array.isArray(checks) && ['frontend', 'backend', 'e2e', 'inventory'].every(k => checks.some(c => c.kind === k))
    && checks.every(c => valid(c.command) && c.exitCode === 0)
}

export async function observe(c, dify, target) {
  const a = await dify(structuredClone(c))
  assert(object(a) && isDeepStrictEqual(a, JSON.parse(JSON.stringify(a))), 'Dify 观测必须是可序列化的非空 JSON 对象 ' + c.id)
  const sample = { id: c.id, dify: structuredClone(a) }
  const b = await target(structuredClone(c))
  assert(object(b) && isDeepStrictEqual(b, JSON.parse(JSON.stringify(b))), '中台观测必须是可序列化的非空 JSON 对象 ' + c.id)
  sample.target = structuredClone(b)
  return sample
}

// 每次测试使用同一份输入的独立副本。
export async function compareTask({ id, batch = randomUUID(), dify, target }) {
  assert(valid(batch) && typeof dify === 'function' && typeof target === 'function' && dify !== target, '需要两个独立的测试入口')
  const row = context().rows.find(r => r.task.id === id)
  assert(row?.cases, '任务或测试计划未就绪')
  assert(row.task.files.length > 0, '请登记本节点实现和测试文件')
  const report = { signature: row.signature, batch, complete: false, samples: [] }
  save(result(id), report)
  for (const c of row.cases) {
    report.samples.push(await observe(c, dify, target))
    save(result(id), report)
  }
  report.complete = true
  assert.equal(context().rows.find(r => r.task.id === id)?.signature, row.signature, '执行期间源码或用例发生变化，重新测试')
  save(result(id), report)
  const state = evaluate(row)
  assert.equal(state.state, 'PASS', '对照差异 ' + JSON.stringify(state.diff))
  return state
}

export function certify(batch, checks) {
  assert(valid(batch) && validQuality(checks), '缺少全量检查或有命令未通过')
  assert.equal(status().action, 'REGRESSION', '仍有未通过或被阻塞的任务')
  const states = context().rows.map(evaluate)
  assert(states.every(s => s.state === 'PASS' && s.batch === batch), '必须在同一批次重新执行全部节点')
  save('quality.json', { batch, checks, digests: states.map(s => s.digest) })
  assert.equal(status().action, 'DONE')
}

if (process.argv[1] && resolve(process.argv[1]) === file) {
  const [command = 'next', left, right] = process.argv.slice(2)
  if (command === 'diff') {
    const paths = differences(JSON.parse(readFileSync(left, 'utf8')), JSON.parse(readFileSync(right, 'utf8')))
    console.log(JSON.stringify({ equal: paths.length === 0, paths }, null, 2))
    if (paths.length) process.exitCode = 1
  } else {
    assert(['next', 'status', 'verify'].includes(command), '使用 next、status、verify 或 diff')
    const s = status()
    if (command === 'next' && s.action === 'TASK') delete s.pending
    console.log(JSON.stringify(s, null, 2))
    if (command === 'verify' && s.action !== 'DONE') process.exitCode = 1
  }
}
