/** 基础类节点的表单：开始、表单确认、用户选择、指定回复、文本拼接、转人工、结束、文档解析。 */

import { DeleteOutlined, PlusOutlined } from '@ant-design/icons';
import { Alert, Button, Input, InputNumber, Switch, Typography } from 'antd';
import { shortId } from '../nodeCatalog';
import { FieldRow, FormFieldsEditor, VariableInput, type FormCtx } from './shared';

export function StartForm({ ctx }: { ctx: FormCtx }) {
  const { config } = ctx.node;
  return (
    <>
      <FieldRow label="开始前要填的表单" hint="用户开始前先填这些；之后可在别的节点里用「插入变量」引用">
        <FormFieldsEditor
          fields={config.fields}
          onChange={(fields, rename) => ctx.setConfig({ fields }, rename)}
        />
      </FieldRow>
      <FieldRow label="允许用户上传文件" hint="打开后，用户可以上传文件；用「文档解析」节点读成文字">
        <Switch checked={config.allowUpload} onChange={(allowUpload) => ctx.setConfig({ allowUpload })} aria-label="允许用户上传文件" />
      </FieldRow>
      <Typography.Paragraph type="secondary" className="small-text">
        不管有没有表单，用户在对话框里输入的那句话都会作为「用户问题」带进流程。
      </Typography.Paragraph>
    </>
  );
}

export function FormNodeForm({ ctx }: { ctx: FormCtx }) {
  const { config } = ctx.node;
  return (
    <>
      <FieldRow label="给用户看的提示语" hint="流程会在这里停下来，等用户填完再继续">
        <VariableInput
          value={config.prompt}
          rows={2}
          groups={ctx.groups}
          placeholder="例如：请补充报告的基本信息"
          ariaLabel="提示语"
          onChange={(prompt) => ctx.setConfig({ prompt })}
        />
      </FieldRow>
      <FieldRow label="需要用户填写的项">
        <FormFieldsEditor fields={config.fields} onChange={(fields, rename) => ctx.setConfig({ fields }, rename)} />
      </FieldRow>
    </>
  );
}

export function ChoiceForm({ ctx }: { ctx: FormCtx }) {
  const { config } = ctx.node;
  const options: Array<{ id: string; label: string }> = config.options;
  const rename = (index: number, label: string) =>
    ctx.setConfig({ options: options.map((item, current) => (current === index ? { ...item, label } : item)) });
  return (
    <>
      <FieldRow label="给用户看的提示语" hint="流程会在这里停下来，等用户点选">
        <VariableInput
          value={config.prompt}
          rows={2}
          groups={ctx.groups}
          placeholder="例如：大纲已生成，请确认"
          ariaLabel="提示语"
          onChange={(prompt) => ctx.setConfig({ prompt })}
        />
      </FieldRow>
      <FieldRow label="选项" hint="每个选项是节点右边的一个出口，分别连到不同的节点">
        <div className="flow-fields">
          {options.map((item, index) => (
            <div key={item.id} className="flow-option-row">
              <Input value={item.label} maxLength={20} aria-label={`选项 ${index + 1}`} onChange={(event) => rename(index, event.target.value)} />
              <Button
                type="text" danger icon={<DeleteOutlined />} aria-label={`删除选项 ${index + 1}`}
                disabled={options.length <= 2}
                onClick={() => ctx.setConfig({ options: options.filter((_, current) => current !== index) })}
              />
            </div>
          ))}
          <Button
            size="small" icon={<PlusOutlined />} disabled={options.length >= 6}
            onClick={() => ctx.setConfig({ options: [...options, { id: `o${shortId()}`, label: `选项${options.length + 1}` }] })}
          >
            添加选项
          </Button>
        </div>
      </FieldRow>
      <FieldRow label="允许用户补充说明" hint="打开后，用户点选时还能写一句话，可用「补充说明」变量引用">
        <Switch checked={config.allowNote} onChange={(allowNote) => ctx.setConfig({ allowNote })} aria-label="允许补充说明" />
      </FieldRow>
      <FieldRow label="最多重来几次" hint="如果某个选项连回了前面的节点，最多允许走几轮，避免没完没了">
        <InputNumber min={1} max={10} value={config.maxRounds} aria-label="最多重来次数" onChange={(value) => ctx.setConfig({ maxRounds: value ?? 3 })} />
      </FieldRow>
    </>
  );
}

export function ReplyForm({ ctx }: { ctx: FormCtx }) {
  return (
    <FieldRow label="回复内容" hint="可以写文字，也可以插入前面节点的输出">
      <VariableInput
        value={ctx.node.config.content}
        rows={6}
        groups={ctx.groups}
        placeholder="例如：{{AI 对话.回答}}"
        ariaLabel="回复内容"
        onChange={(content) => ctx.setConfig({ content })}
      />
    </FieldRow>
  );
}

export function TextJoinForm({ ctx }: { ctx: FormCtx }) {
  return (
    <FieldRow label="拼接模板" hint="把几个变量和文字拼成一段新文本，供后面的节点使用">
      <VariableInput
        value={ctx.node.config.template}
        rows={6}
        groups={ctx.groups}
        placeholder="例如：{{撰写全文.回答}}"
        ariaLabel="拼接模板"
        onChange={(template) => ctx.setConfig({ template })}
      />
    </FieldRow>
  );
}

export function HandoffForm({ ctx }: { ctx: FormCtx }) {
  return (
    <>
      <FieldRow label="转人工的原因" hint="会随对话一起交给客服（选填）">
        <VariableInput
          value={ctx.node.config.reason}
          rows={3}
          groups={ctx.groups}
          placeholder="例如：用户要求人工处理"
          ariaLabel="转人工原因"
          onChange={(reason) => ctx.setConfig({ reason })}
        />
      </FieldRow>
      <Typography.Paragraph type="secondary" className="small-text">转人工是流程的终点，后面不能再接节点。</Typography.Paragraph>
    </>
  );
}

export function EndForm() {
  return <Alert showIcon type="info" title="结束节点没有需要填写的内容。流程走到这里就结束了。" />;
}

export function DocParseForm({ ctx }: { ctx: FormCtx }) {
  const upload = ctx.flow.nodes.find((node) => node.type === 'start')?.config.allowUpload;
  return (
    <>
      <Alert showIcon type="info" title="把用户上传的文件读成文字，产出「文档内容」和「文件名」。没有上传文件时内容为空。" />
      {upload ? null : (
        <Alert showIcon type="warning" className="flow-gap" title="「开始」节点还没有打开「允许用户上传文件」，这个节点读不到任何文件。" />
      )}
    </>
  );
}
