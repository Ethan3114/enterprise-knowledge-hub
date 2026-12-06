/** 逻辑与外部类节点的表单：条件分支、调用工具。 */

import { DeleteOutlined, PlusOutlined } from '@ant-design/icons';
import { Alert, Button, Checkbox, Input, Segmented, Select, Typography } from 'antd';
import { noRightOperators, operatorLabels, shortId } from '../nodeCatalog';
import type { Condition, Rule } from '../flowTypes';
import { FieldRow, VariableInput, VariableSelect, type FormCtx } from './shared';

export function BranchForm({ ctx }: { ctx: FormCtx }) {
  const conditions: Condition[] = ctx.node.config.conditions;
  const setConditions = (next: Condition[]) => ctx.setConfig({ conditions: next });
  const patchCondition = (index: number, patch: Partial<Condition>) =>
    setConditions(conditions.map((item, current) => (current === index ? { ...item, ...patch } : item)));
  const patchRule = (index: number, ruleIndex: number, patch: Partial<Rule>) =>
    patchCondition(index, { rules: (conditions[index]?.rules ?? []).map((rule, current) => (current === ruleIndex ? { ...rule, ...patch } : rule)) });
  return (
    <>
      <Typography.Paragraph type="secondary" className="small-text">
        从上到下依次判断，哪个条件先满足就走哪个出口；都不满足走「否则」。
      </Typography.Paragraph>
      {conditions.map((condition, index) => (
        <div key={condition.id} className="flow-condition">
          <div className="flow-option-row">
            <Input value={condition.label} maxLength={20} aria-label={`条件 ${index + 1} 名称`} onChange={(event) => patchCondition(index, { label: event.target.value })} />
            <Button
              type="text" danger icon={<DeleteOutlined />} aria-label={`删除条件 ${index + 1}`} disabled={conditions.length <= 1}
              onClick={() => setConditions(conditions.filter((_, current) => current !== index))}
            />
          </div>
          {condition.rules.length > 1 ? (
            <Segmented
              size="small"
              value={condition.match}
              options={[{ value: 'all', label: '全部满足' }, { value: 'any', label: '满足任一条' }]}
              onChange={(match) => patchCondition(index, { match: match as Condition['match'] })}
            />
          ) : null}
          {condition.rules.map((rule, ruleIndex) => (
            <div key={ruleIndex} className="flow-rule">
              <VariableSelect
                value={rule.left}
                groups={ctx.groups}
                placeholder="判断哪个变量"
                ariaLabel={`条件 ${index + 1} 判断对象`}
                onChange={(left) => patchRule(index, ruleIndex, { left })}
              />
              <div className="flow-option-row">
                <Select
                  value={rule.op}
                  aria-label={`条件 ${index + 1} 比较方式`}
                  options={Object.entries(operatorLabels).map(([value, label]) => ({ value, label }))}
                  onChange={(op) => patchRule(index, ruleIndex, { op })}
                  style={{ minWidth: 100 }}
                />
                {noRightOperators.has(rule.op) ? null : (
                  <VariableInput
                    value={rule.right}
                    rows={1}
                    groups={ctx.groups}
                    placeholder="比较的值"
                    ariaLabel={`条件 ${index + 1} 比较值`}
                    onChange={(right) => patchRule(index, ruleIndex, { right })}
                  />
                )}
                <Button
                  type="text" size="small" icon={<DeleteOutlined />} aria-label="删除这条规则" disabled={condition.rules.length <= 1}
                  onClick={() => patchCondition(index, { rules: condition.rules.filter((_, current) => current !== ruleIndex) })}
                />
              </div>
            </div>
          ))}
          <Button size="small" type="link" icon={<PlusOutlined />} onClick={() => patchCondition(index, { rules: [...condition.rules, { left: '', op: 'contains', right: '' }] })}>
            再加一条规则
          </Button>
        </div>
      ))}
      <Button
        icon={<PlusOutlined />} disabled={conditions.length >= 6}
        onClick={() => setConditions([...conditions, { id: `b${shortId()}`, label: `条件${conditions.length + 1}`, match: 'all', rules: [{ left: '', op: 'contains', right: '' }] }])}
      >
        添加条件
      </Button>
    </>
  );
}

export function ToolForm({ ctx }: { ctx: FormCtx }) {
  const { config } = ctx.node;
  const tool = ctx.tools.find((item) => item.id === config.toolId);
  return (
    <>
      <FieldRow label="工具" hint="来自「工具」页里已添加的工具">
        <Select
          value={config.toolId ?? undefined}
          placeholder="请选择工具"
          aria-label="工具"
          className="full-width"
          options={ctx.tools.filter((item) => item.enabled).map((item) => ({ value: item.id, label: item.name }))}
          onChange={(toolId) => ctx.setConfig({ toolId, args: {} })}
        />
      </FieldRow>
      {tool ? (
        <>
          <Typography.Paragraph type="secondary" className="small-text">{tool.description}</Typography.Paragraph>
          {tool.parameters.length ? (
            tool.parameters.map((param) => (
              <FieldRow key={param.name} label={`${param.name}${param.required ? ' *' : ''}`} hint={param.description}>
                <VariableInput
                  value={config.args[param.name] ?? ''}
                  rows={1}
                  groups={ctx.groups}
                  placeholder="填文字，或插入变量"
                  ariaLabel={`参数 ${param.name}`}
                  onChange={(value) => ctx.setConfig({ args: { ...config.args, [param.name]: value } })}
                />
              </FieldRow>
            ))
          ) : (
            <Alert showIcon type="info" title="这个工具不需要参数。" />
          )}
          <Checkbox checked={config.confirm} onChange={(event) => ctx.setConfig({ confirm: event.target.checked })}>
            调用前让用户确认{tool.sideEffect ? '（这个工具会改动数据，建议勾选）' : ''}
          </Checkbox>
        </>
      ) : null}
    </>
  );
}
