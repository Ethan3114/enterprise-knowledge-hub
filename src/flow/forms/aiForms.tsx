/** AI 与知识类节点的表单：知识库检索、AI 对话、问题分类、信息提取。 */

import { DeleteOutlined, PlusOutlined } from '@ant-design/icons';
import { Button, Input, InputNumber, Segmented, Select, Slider } from 'antd';
import { shortId } from '../nodeCatalog';
import { FieldRow, VariableInput, VariableSelect, type FormCtx } from './shared';

function ModelPicker({ ctx }: { ctx: FormCtx }) {
  const llm = ctx.models.filter((model) => model.capability === 'llm');
  return (
    <FieldRow label="对话模型">
      <Select
        value={ctx.node.config.modelConfigId ?? undefined}
        placeholder="请选择模型"
        aria-label="对话模型"
        className="full-width"
        options={llm.map((model) => ({
          value: model.id,
          label: model.isDefault ? `${model.displayName}（默认对话）` : model.displayName,
        }))}
        onChange={(modelConfigId) => ctx.setConfig({ modelConfigId })}
      />
    </FieldRow>
  );
}

export function KnowledgeForm({ ctx }: { ctx: FormCtx }) {
  const { config } = ctx.node;
  return (
    <>
      <FieldRow label="知识库" hint="可以选多个">
        <Select
          mode="multiple"
          value={config.knowledgeBaseIds}
          placeholder="请选择知识库"
          aria-label="知识库"
          className="full-width"
          options={ctx.knowledgeBases.map((item) => ({ value: item.id, label: item.name }))}
          optionFilterProp="label"
          onChange={(knowledgeBaseIds) => ctx.setConfig({ knowledgeBaseIds })}
        />
      </FieldRow>
      <FieldRow label="检索问题" hint="用什么话去知识库里找">
        <VariableInput
          value={config.query}
          rows={2}
          groups={ctx.groups}
          ariaLabel="检索问题"
          onChange={(query) => ctx.setConfig({ query })}
        />
      </FieldRow>
      <FieldRow label="检索方式">
        <Segmented
          block
          value={config.mode}
          options={[{ value: 'hybrid', label: '混合' }, { value: 'semantic', label: '语义' }, { value: 'keyword', label: '关键词' }]}
          onChange={(mode) => ctx.setConfig({ mode })}
        />
      </FieldRow>
      <FieldRow label="取前几条资料">
        <InputNumber min={1} max={20} value={config.topK} aria-label="取前几条" onChange={(value) => ctx.setConfig({ topK: value ?? 5 })} />
      </FieldRow>
      <FieldRow label="最低相关度" hint="低于这个分数的资料不要，0 表示不限">
        <Slider min={0} max={1} step={0.05} value={config.threshold} onChange={(threshold) => ctx.setConfig({ threshold })} />
      </FieldRow>
    </>
  );
}

export function LlmForm({ ctx }: { ctx: FormCtx }) {
  const { config } = ctx.node;
  return (
    <>
      <ModelPicker ctx={ctx} />
      <FieldRow label="角色设定" hint="告诉 AI 它是谁、要注意什么">
        <VariableInput value={config.system} rows={3} groups={ctx.groups} ariaLabel="角色设定" onChange={(system) => ctx.setConfig({ system })} />
      </FieldRow>
      <FieldRow label="提示词" hint="这次要 AI 做什么；用「插入变量」把资料、用户问题放进来">
        <VariableInput value={config.prompt} rows={7} groups={ctx.groups} ariaLabel="提示词" onChange={(prompt) => ctx.setConfig({ prompt })} />
      </FieldRow>
      <FieldRow label="创造性" hint="越低越严谨，越高越发散">
        <Slider min={0} max={1} step={0.1} value={config.temperature} onChange={(temperature) => ctx.setConfig({ temperature })} />
      </FieldRow>
      <FieldRow label="回复长度上限">
        <InputNumber min={64} max={8000} step={100} value={config.maxTokens} aria-label="回复长度上限" onChange={(value) => ctx.setConfig({ maxTokens: value ?? 1500 })} />
      </FieldRow>
      <FieldRow label="带入历史对话轮数" hint="0 表示不带">
        <InputNumber min={0} max={20} value={config.historyTurns} aria-label="历史轮数" onChange={(value) => ctx.setConfig({ historyTurns: value ?? 0 })} />
      </FieldRow>
    </>
  );
}

export function ClassifyForm({ ctx }: { ctx: FormCtx }) {
  const { config } = ctx.node;
  const categories: Array<{ id: string; label: string; hint: string }> = config.categories;
  const update = (index: number, patch: Partial<{ label: string; hint: string }>) =>
    ctx.setConfig({ categories: categories.map((item, current) => (current === index ? { ...item, ...patch } : item)) });
  return (
    <>
      <ModelPicker ctx={ctx} />
      <FieldRow label="要分类的内容" hint="选一个变量">
        <VariableSelect value={config.input} groups={ctx.groups} ariaLabel="要分类的内容" onChange={(input) => ctx.setConfig({ input })} />
      </FieldRow>
      <FieldRow label="类别" hint="每个类别是节点右边的一个出口；说明写得越清楚，分得越准">
        <div className="flow-fields">
          {categories.map((item, index) => (
            <div key={item.id} className="flow-fields-item">
              <div className="flow-option-row">
                <Input value={item.label} maxLength={20} aria-label={`类别 ${index + 1}`} onChange={(event) => update(index, { label: event.target.value })} />
                <Button
                  type="text" danger icon={<DeleteOutlined />} aria-label={`删除类别 ${index + 1}`} disabled={categories.length <= 2}
                  onClick={() => ctx.setConfig({ categories: categories.filter((_, current) => current !== index) })}
                />
              </div>
              <Input value={item.hint} maxLength={100} placeholder="这一类的特征（选填）" aria-label={`类别说明 ${index + 1}`} onChange={(event) => update(index, { hint: event.target.value })} />
            </div>
          ))}
          <Button
            size="small" icon={<PlusOutlined />} disabled={categories.length >= 8}
            onClick={() => ctx.setConfig({ categories: [...categories, { id: `c${shortId()}`, label: `类别${categories.length + 1}`, hint: '' }] })}
          >
            添加类别
          </Button>
        </div>
      </FieldRow>
    </>
  );
}

export function ExtractForm({ ctx }: { ctx: FormCtx }) {
  const { config } = ctx.node;
  const fields: Array<{ key: string; hint: string }> = config.fields;
  const update = (index: number, patch: Partial<{ key: string; hint: string }>) =>
    ctx.setConfig(
      { fields: fields.map((item, current) => (current === index ? { ...item, ...patch } : item)) },
      patch.key !== undefined ? [fields[index]?.key ?? '', patch.key] : undefined,
    );
  return (
    <>
      <ModelPicker ctx={ctx} />
      <FieldRow label="从哪段内容里提取">
        <VariableInput value={config.input} rows={2} groups={ctx.groups} ariaLabel="待提取内容" onChange={(input) => ctx.setConfig({ input })} />
      </FieldRow>
      <FieldRow label="要提取的信息" hint="每一项会变成一个变量，后面的节点可以引用">
        <div className="flow-fields">
          {fields.map((item, index) => (
            <div key={index} className="flow-fields-item">
              <div className="flow-option-row">
                <Input
                  value={item.key} maxLength={30} aria-label={`信息 ${index + 1}`}
                  onChange={(event) => update(index, { key: event.target.value.trim() })}
                />
                <Button
                  type="text" danger icon={<DeleteOutlined />} aria-label={`删除信息 ${index + 1}`}
                  onClick={() => ctx.setConfig({ fields: fields.filter((_, current) => current !== index) })}
                />
              </div>
              <Input value={item.hint} maxLength={100} placeholder="怎么找这一项（选填）" aria-label={`提取说明 ${index + 1}`} onChange={(event) => update(index, { hint: event.target.value })} />
            </div>
          ))}
          <Button
            size="small" icon={<PlusOutlined />} disabled={fields.length >= 12}
            onClick={() => ctx.setConfig({ fields: [...fields, { key: `信息${fields.length + 1}`, hint: '' }] })}
          >
            添加一项
          </Button>
        </div>
      </FieldRow>
    </>
  );
}
