import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import vm from 'node:vm'

const source = readFileSync(new URL('./teacher_features.js', import.meta.url), 'utf8')
const start = source.indexOf('function hubFieldOptions')
const end = source.indexOf('\nfunction HubStartPanel', start)
assert.ok(start >= 0 && end > start, '找不到开始字段的处理函数')
const context = { result: null, flow: null }
vm.runInNewContext(`${source.slice(start, end)}
flow = {
  nodes: [
    { id: 'start', type: 'start', title: '开始', config: { fields: [{ key: '部门', label: '部门' }] } },
    { id: 'before', type: 'reply', title: '前面', config: { template: '前面{{开始.部门}}' } },
    { id: 'reply', type: 'reply', title: '回复', config: { messages: [{ text: '你好{{ 开始 . 部门 }}' }] } },
    { id: 'other', type: 'reply', title: '旁边', config: { template: '{{开始.部门}}' } },
    { id: 'long', type: 'reply', title: '长名', config: { template: '{{开始.部门长}}' } },
  ],
  edges: [
    { id: 'e1', source: 'before', target: 'start' },
    { id: 'e2', source: 'start', target: 'reply' },
    { id: 'e3', source: 'reply', target: 'long' },
  ],
}
result = {
  used: hubStartFieldUsed(flow, 'start', '部门'),
  longName: hubStartFieldUsed(flow, 'start', '部门长'),
  shortInsideLong: hubStartFieldUsed({
    nodes: [
      { id: 'start', title: '开始', config: {} },
      { id: 'long', title: '长名', config: { template: '{{开始.部门长}}' } },
    ],
    edges: [{ source: 'start', target: 'long' }],
  }, 'start', '部门'),
  missing: hubStartFieldUsed(flow, 'start', '金额'),
  cleared: hubClearStartFieldRefs(flow, 'start', '部门'),
  duplicate: hubCleanStartFields([
    { key: 'a', label: '同一个', type: 'text' },
    { key: 'b', label: '同一个', type: 'text' },
  ]).error,
}
`, context)

assert.equal(context.result.used, true)
assert.equal(context.result.longName, true)
assert.equal(context.result.shortInsideLong, false)
assert.equal(context.result.missing, false)
assert.equal(context.result.cleared, 1)
assert.equal(context.flow.nodes[1].config.template, '前面{{开始.部门}}')
assert.equal(context.flow.nodes[2].config.messages[0].text, '你好')
assert.equal(context.flow.nodes[3].config.template, '{{开始.部门}}')
assert.equal(context.flow.nodes[4].config.template, '{{开始.部门长}}')
assert.equal(context.result.duplicate, '显示名不能重复')

const renamed = { flow: null, count: 0, renames: null }
vm.runInNewContext(`${source.slice(start, end)}
flow = {
  nodes: [
    { id: 'start', title: '开始', config: {} },
    { id: 'before', title: '前面', config: { template: '{{开始.部门}}' } },
    { id: 'reply', title: '回复', config: { template: '{{ 开始 . 部门 }}和{{开始.科室}}还有{{开始.部门长}}' } },
    { id: 'side', title: '旁边', config: { template: '{{开始.部门}}' } },
  ],
  edges: [
    { source: 'before', target: 'start' },
    { source: 'start', target: 'reply' },
  ],
}
const cleaned = [{ key: '科室', label: '科室' }, { key: '部门', label: '部门' }]
renames = hubStartFieldRenames([
  { savedKey: '部门', key: '科室', label: '科室' },
  { savedKey: '科室', key: '部门', label: '部门' },
  { key: '新的', label: '新的' },
], cleaned)
count = hubRenameStartFieldRefs(flow, 'start', renames)
`, renamed)
assert.equal(JSON.stringify(renamed.renames), JSON.stringify([{ from: '部门', to: '科室' }, { from: '科室', to: '部门' }]))
assert.equal(renamed.count, 1)
assert.equal(renamed.flow.nodes[1].config.template, '{{开始.部门}}')
assert.equal(renamed.flow.nodes[2].config.template, '{{开始.科室}}和{{开始.部门}}还有{{开始.部门长}}')
assert.equal(renamed.flow.nodes[3].config.template, '{{开始.部门}}')
console.log('start field references cleared')
