import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { resolve } from 'node:path'

const [typesPath, componentsPath, compilerPath] = process.argv.slice(2)
assert(typesPath && componentsPath && compilerPath, '按顺序提供 types.ts、nodes/components.ts 和已安装的 typescript.js 路径')
const ts = createRequire(import.meta.url)(resolve(compilerPath))
const base = JSON.parse(readFileSync(new URL('./baseline.json', import.meta.url), 'utf8'))

// 只通过 TypeScript 语法树读取静态声明，不执行参考项目中的代码。
function declaration(path, name) {
  const source = ts.createSourceFile(path, readFileSync(path, 'utf8'), ts.ScriptTarget.Latest, true)
  assert.equal(source.parseDiagnostics.length, 0, 'TypeScript 源码解析失败 ' + path)
  for (const statement of source.statements) {
    if (ts.isEnumDeclaration(statement) && statement.name.text === name) return statement.members
    if (!ts.isVariableStatement(statement)) continue
    for (const d of statement.declarationList.declarations) {
      if (!ts.isIdentifier(d.name) || d.name.text !== name) continue
      let n = d.initializer
      while (ts.isAsExpression(n) || ts.isSatisfiesExpression(n) || ts.isParenthesizedExpression(n)) n = n.expression
      assert(ts.isObjectLiteralExpression(n), '需要追踪实际注册表达式 ' + name)
      return n.properties
    }
  }
  assert.fail('未定位声明 ' + name + '，请核实当前版本注册入口')
}

const table = new Map()
for (const member of declaration(typesPath, 'BlockEnum')) {
  assert(member.name && (ts.isIdentifier(member.name) || ts.isStringLiteral(member.name)), '需要核查动态键名')
  assert(member.initializer && ts.isStringLiteral(member.initializer), '需要核查非常量类型')
  assert(!table.has(member.name.text), '类型名称重复')
  table.set(member.name.text, member.initializer.text)
}
const mapped = new Map()
for (const member of declaration(componentsPath, 'NodeComponentMap')) {
  assert(ts.isPropertyAssignment(member) && ts.isComputedPropertyName(member.name), '需要核查动态渲染注册')
  const expr = member.name.expression
  assert(ts.isPropertyAccessExpression(expr) && ts.isIdentifier(expr.expression) && expr.expression.text === 'BlockEnum', '未知的组件键')
  const key = expr.name.text
  assert(table.has(key) && !mapped.has(key), '未定义或重复的渲染类型 ' + key)
  mapped.set(key, member.initializer.getText())
}
assert(table.size && mapped.size, '注册表为空')
const inventory = [...new Set(table.values())]
const known = Object.entries(base.groups).flatMap(([id, children]) => [id, ...children])
const declarations = [...table].map(([symbol, type]) => ({ symbol, type, renderer: mapped.get(symbol) ?? null }))
const report = {
  declared: table.size, mapped: mapped.size, inventory, declarations,
  special: declarations.filter(d => d.renderer === null).map(d => d.type),
  added: inventory.filter(t => !known.includes(t)),
  absent: known.filter(t => !inventory.includes(t)),
}
console.log(JSON.stringify(report, null, 2))
