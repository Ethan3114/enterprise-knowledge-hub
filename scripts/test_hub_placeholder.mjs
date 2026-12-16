import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import vm from 'node:vm'

const source = readFileSync(new URL('./teacher_features.js', import.meta.url), 'utf8')
const start = source.indexOf('function hubReplacePlaceholder')
const end = source.indexOf('\nwindow.__hubAddEntry', start)
assert.ok(start >= 0 && end > start, '找不到更换开始占位的函数')
const flow = {
  nodes: [
    { id: 'wait', type: 'start_placeholder', title: '选择开始方式', config: {} },
    { id: 'end', type: 'end', title: '结束', config: {} },
  ],
  edges: [{ id: 'e1', source: 'wait', sourceHandle: 'out', target: 'end' }],
}
const context = { flow, result: null }
vm.runInNewContext(`${source.slice(start, end)}\nresult = hubReplacePlaceholder(flow, 'trigger_webhook', { token: '' }, 'Webhook', 'wait')`, context)
assert.equal(context.result, 'wait')
assert.equal(flow.nodes[0].type, 'trigger_webhook')
assert.equal(flow.nodes[0].title, 'Webhook')
assert.deepEqual(flow.edges, [{ id: 'e1', source: 'wait', sourceHandle: 'out', target: 'end' }])
console.log('placeholder edges kept')
