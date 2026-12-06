/** 属性面板里各节点表单共用的小组件：标签行、带变量下拉的输入框、变量选择框、表单字段编辑器。 */

import { useRef, type ReactNode } from 'react';
import { DeleteOutlined, PlusOutlined, ThunderboltOutlined } from '@ant-design/icons';
import { Button, Checkbox, Dropdown, Input, Select, Typography } from 'antd';
import { fieldTypeLabels, type FormField } from '../../appDomain';
import type { KnowledgeBase, ModelConfig } from '../../domain';
import type { Tool } from '../../toolsDomain';
import type { FlowGraph, FlowNode, NodeConfig } from '../flowTypes';
import type { VariableGroup } from '../flowVariables';

/** 每个节点表单拿到的上下文：当前节点、整个流程、可选的模型/知识库/工具、以及修改配置的方法。 */
export interface FormCtx {
  node: FlowNode;
  flow: FlowGraph;
  groups: VariableGroup[];
  models: ModelConfig[];
  knowledgeBases: KnowledgeBase[];
  tools: Tool[];
  /** 修改配置；rename=[旧字段, 新字段] 表示节点的某个输出字段改名了，其他节点里的引用会一起更新 */
  setConfig: (patch: NodeConfig, rename?: [string, string]) => void;
}

export function FieldRow({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <div className="flow-field">
      <div className="flow-field-label">
        <Typography.Text strong>{label}</Typography.Text>
        {hint ? <Typography.Text type="secondary" className="small-text">{hint}</Typography.Text> : null}
      </div>
      {children}
    </div>
  );
}

interface VariableInputProps {
  value: string;
  onChange: (value: string) => void;
  groups: VariableGroup[];
  rows?: number;
  placeholder?: string;
  ariaLabel?: string;
}

/** 文本框 + 「插入变量」下拉：业务同事不用手写 {{ }}，点一下选就能插到光标处。 */
export function VariableInput({ value, onChange, groups, rows = 3, placeholder, ariaLabel }: VariableInputProps) {
  const caret = useRef<number | null>(null);
  const remember = (target: HTMLTextAreaElement | HTMLInputElement) => {
    caret.current = target.selectionStart ?? value.length;
  };
  const insert = (text: string) => {
    const at = caret.current ?? value.length;
    onChange(value.slice(0, at) + text + value.slice(at));
    caret.current = at + text.length;
  };
  return (
    <div className="flow-variable-input">
      {rows <= 1 ? (
        <Input
          value={value}
          placeholder={placeholder}
          aria-label={ariaLabel}
          onChange={(event) => onChange(event.target.value)}
          onBlur={(event) => remember(event.target)}
          onSelect={(event) => remember(event.currentTarget)}
        />
      ) : (
        <Input.TextArea
          value={value}
          rows={rows}
          placeholder={placeholder}
          aria-label={ariaLabel}
          onChange={(event) => onChange(event.target.value)}
          onBlur={(event) => remember(event.target)}
          onSelect={(event) => remember(event.currentTarget)}
        />
      )}
      <Dropdown
        trigger={['click']}
        menu={{
          style: { maxHeight: 320, overflowY: 'auto' },
          items: groups.map((group) => ({
            type: 'group' as const,
            key: `g-${group.label}`,
            label: group.label,
            children: group.options.map((option) => ({ key: option.value, label: option.field })),
          })),
          onClick: ({ key }) => insert(key),
        }}
      >
        <Button size="small" type="link" icon={<ThunderboltOutlined />} className="flow-insert-variable">
          插入变量
        </Button>
      </Dropdown>
    </div>
  );
}

/** 只能从下拉里选一个变量（条件分支的判断对象、分类/提取的输入）。 */
export function VariableSelect({
  value, onChange, groups, placeholder = '选择一个变量', ariaLabel,
}: { value: string; onChange: (value: string) => void; groups: VariableGroup[]; placeholder?: string; ariaLabel?: string }) {
  return (
    <Select
      showSearch
      value={value || undefined}
      placeholder={placeholder}
      aria-label={ariaLabel}
      className="full-width"
      onChange={onChange}
      options={groups.map((group) => ({
        label: group.label,
        options: group.options.map((option) => ({ value: option.value, label: `${group.label} / ${option.field}` })),
      }))}
      optionFilterProp="label"
    />
  );
}

/** 表单字段编辑器：开始节点和「表单确认」节点共用。变量名改了会通知调用方去同步引用。 */
export function FormFieldsEditor({
  fields, onChange, max = 10,
}: { fields: FormField[]; onChange: (fields: FormField[], rename?: [string, string]) => void; max?: number }) {
  const update = (index: number, patch: Partial<FormField>) => {
    const next = fields.map((field, current) => (current === index ? { ...field, ...patch } : field));
    onChange(next, patch.key !== undefined ? [fields[index]?.key ?? '', patch.key] : undefined);
  };
  const add = () => {
    let count = fields.length + 1;
    while (fields.some((field) => field.key === `字段${count}`)) {
      count += 1;
    }
    const key = `字段${count}`;
    onChange([...fields, { key, label: key, type: 'text', required: false, placeholder: '', options: [] }]);
  };
  return (
    <div className="flow-fields">
      {fields.map((field, index) => (
        <div key={index} className="flow-fields-item">
          <div className="flow-fields-row">
            <Input
              value={field.label}
              maxLength={20}
              placeholder="显示名称"
              aria-label="显示名称"
              onChange={(event) => update(index, { label: event.target.value })}
            />
            <Select
              value={field.type}
              aria-label="类型"
              onChange={(type) => update(index, { type })}
              options={Object.entries(fieldTypeLabels).map(([value, label]) => ({ value, label }))}
            />
          </div>
          <div className="flow-fields-row">
            <Input
              value={field.key}
              maxLength={30}
              placeholder="变量名"
              aria-label="变量名"
              addonBefore="变量名"
              onChange={(event) => update(index, { key: event.target.value.trim() })}
            />
          </div>
          {field.type === 'select' || field.type === 'multiselect' ? (
            <Select
              mode="tags"
              value={field.options}
              placeholder="输入选项后回车"
              tokenSeparators={[',', '，']}
              open={false}
              className="full-width"
              onChange={(options) => update(index, { options })}
            />
          ) : (
            <Input
              value={field.placeholder}
              maxLength={60}
              placeholder="提示文字（选填）"
              aria-label="提示文字"
              onChange={(event) => update(index, { placeholder: event.target.value })}
            />
          )}
          <div className="flow-fields-foot">
            <Checkbox checked={field.required} onChange={(event) => update(index, { required: event.target.checked })}>必填</Checkbox>
            <Button type="text" danger size="small" icon={<DeleteOutlined />} onClick={() => onChange(fields.filter((_, current) => current !== index))}>
              删除
            </Button>
          </div>
        </div>
      ))}
      <Button size="small" icon={<PlusOutlined />} disabled={fields.length >= max} onClick={add}>添加字段</Button>
    </div>
  );
}
