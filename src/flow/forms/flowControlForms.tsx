/** 流程控制类节点的表单：循环、并行、汇合。 */

import { DeleteOutlined, PlusOutlined } from '@ant-design/icons';
import { Alert, Button, Input, InputNumber, Select, Typography } from 'antd';
import { shortId } from '../nodeCatalog';
import type { ParallelBranch } from '../flowTypes';
import { FieldRow, VariableInput, type FormCtx } from './shared';

const splitOptions = [
  { value: 'files', label: '按上传的文件拆（每个文件一项）' },
  { value: 'lines', label: '每行一项' },
  { value: 'blocks', label: '每一段（空行隔开）一项' },
  { value: 'separator', label: '按我写的分隔符拆' },
  { value: 'json', label: '内容本身是 JSON 数组' },
];

export function LoopForm({ ctx }: { ctx: FormCtx }) {
  const { config } = ctx.node;
  return (
    <>
      <Typography.Paragraph type="secondary" className="small-text">
        把「要处理的内容」拆成一项一项，每一项都把右边「循环体」出口后面的节点跑一遍；循环体最后一个节点要连回这个循环。全部处理完，从「完成后」出口继续。
      </Typography.Paragraph>
      <FieldRow label="要处理的内容" hint="比如插入「开始 / 文件内容」，一次上传多份合同">
        <VariableInput
          value={config.source}
          rows={2}
          groups={ctx.groups}
          placeholder="例如：{{开始.文件内容}}"
          ariaLabel="要处理的内容"
          onChange={(source) => ctx.setConfig({ source })}
        />
      </FieldRow>
      <FieldRow label="怎么拆成一项一项">
        <Select value={config.split} aria-label="拆分方式" className="full-width" options={splitOptions} onChange={(split) => ctx.setConfig({ split })} />
      </FieldRow>
      {config.split === 'separator' ? (
        <FieldRow label="分隔符" hint="例如 ; 或 ---">
          <Input value={config.separator} maxLength={20} aria-label="分隔符" onChange={(event) => ctx.setConfig({ separator: event.target.value })} />
        </FieldRow>
      ) : null}
      <FieldRow label="最多处理几项" hint="超过会停下来提醒你，不会悄悄漏掉；最多 30 项">
        <InputNumber
          min={1} max={30} value={config.maxItems} aria-label="最多处理几项" className="full-width"
          onChange={(value) => ctx.setConfig({ maxItems: Number(value ?? 10) })}
        />
      </FieldRow>
      <FieldRow label="每一项处理完，收集什么" hint="全部项收集完拼成「结果」，在「完成后」之后的节点里用；留空就不收集">
        <VariableInput
          value={config.collect}
          rows={3}
          groups={ctx.groups}
          placeholder="例如：【{{当前项名称}}】{{审校这一份.回答}}"
          ariaLabel="每一项收集的内容"
          onChange={(collect) => ctx.setConfig({ collect })}
        />
      </FieldRow>
    </>
  );
}

export function ParallelForm({ ctx }: { ctx: FormCtx }) {
  const branches: ParallelBranch[] = ctx.node.config.branches;
  const update = (index: number, label: string) => ctx.setConfig({ branches: branches.map((item, current) => (current === index ? { ...item, label } : item)) });
  return (
    <>
      <Typography.Paragraph type="secondary" className="small-text">
        几件不同的事同时做，例如一边查采购条款、一边查销售条款。每个分支是右边的一个出口，最后都要接到同一个「汇合」。分支里只能放检索、AI 对话、提取这类节点，不能停下来等人。
      </Typography.Paragraph>
      <FieldRow label="分支">
        <div className="flow-fields">
          {branches.map((item, index) => (
            <div key={item.id} className="flow-option-row">
              <Input value={item.label} maxLength={20} aria-label={`分支 ${index + 1}`} onChange={(event) => update(index, event.target.value)} />
              <Button
                type="text" danger icon={<DeleteOutlined />} aria-label={`删除分支 ${index + 1}`} disabled={branches.length <= 2}
                onClick={() => ctx.setConfig({ branches: branches.filter((_, current) => current !== index) })}
              />
            </div>
          ))}
          <Button
            size="small" icon={<PlusOutlined />} disabled={branches.length >= 5}
            onClick={() => ctx.setConfig({ branches: [...branches, { id: `p${shortId()}`, label: `分支${branches.length + 1}` }] })}
          >
            添加分支
          </Button>
        </div>
      </FieldRow>
    </>
  );
}

export function JoinForm({ ctx }: { ctx: FormCtx }) {
  return (
    <>
      <Alert showIcon type="info" className="flow-gap" title="等这几件事都做完，把结果拼在一起，再往下走。" />
      <FieldRow label="汇总内容" hint="用「插入变量」把各分支的结果拼成一段">
        <VariableInput
          value={ctx.node.config.template}
          rows={5}
          groups={ctx.groups}
          placeholder="例如：【法务】{{法务审查.回答}}"
          ariaLabel="汇总内容"
          onChange={(template) => ctx.setConfig({ template })}
        />
      </FieldRow>
    </>
  );
}
