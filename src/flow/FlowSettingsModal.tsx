/** 「系统配置」弹窗：开场白、推荐问题、全局变量（整个流程里都能用 {{全局.名称}} 取到）。 */

import { DeleteOutlined, PlusOutlined } from '@ant-design/icons';
import { Button, Input, Modal, Select, Typography } from 'antd';
import type { AppDraft } from '../appDomain';
import type { GlobalVariable } from './flowTypes';
import { renameFieldRefs } from './flowVariables';
import { FieldRow } from './forms/shared';

interface Props {
  open: boolean;
  draft: AppDraft;
  onChange: (next: AppDraft) => void;
  onClose: () => void;
}

export default function FlowSettingsModal({ open, draft, onChange, onClose }: Props) {
  const variables = draft.flow.settings.variables;
  const setVariables = (next: GlobalVariable[], rename?: [string, string]) => {
    let flow = { ...draft.flow, settings: { ...draft.flow.settings, variables: next } };
    if (rename) {
      flow = renameFieldRefs(flow, '全局', rename[0], rename[1]);
    }
    onChange({ ...draft, flow });
  };
  const patch = (index: number, change: Partial<GlobalVariable>) =>
    setVariables(
      variables.map((item, current) => (current === index ? { ...item, ...change } : item)),
      change.key !== undefined ? [variables[index]?.key ?? '', change.key] : undefined,
    );
  const add = () => {
    let count = variables.length + 1;
    while (variables.some((item) => item.key === `变量${count}`)) {
      count += 1;
    }
    setVariables([...variables, { key: `变量${count}`, label: '', defaultValue: '' }]);
  };
  return (
    <Modal open={open} title="系统配置" footer={<Button type="primary" onClick={onClose}>完成</Button>} onCancel={onClose} width={560} destroyOnHidden>
      <FieldRow label="开场白" hint="用户打开对话时看到的第一句话">
        <Input.TextArea
          rows={2}
          maxLength={500}
          value={draft.experience.opening}
          aria-label="开场白"
          onChange={(event) => onChange({ ...draft, experience: { ...draft.experience, opening: event.target.value } })}
        />
      </FieldRow>
      <FieldRow label="推荐问题" hint="输入后回车，最多 6 个">
        <Select
          mode="tags"
          open={false}
          className="full-width"
          value={draft.experience.suggestions}
          maxCount={6}
          aria-label="推荐问题"
          onChange={(suggestions) => onChange({ ...draft, experience: { ...draft.experience, suggestions } })}
        />
      </FieldRow>
      <FieldRow label="全局变量" hint="整个流程都能用；在节点里点「插入变量」→「全局」就能选到">
        <div className="flow-fields">
          {variables.map((item, index) => (
            <div key={index} className="flow-option-row">
              <Input value={item.key} maxLength={30} placeholder="变量名" aria-label={`全局变量名 ${index + 1}`} onChange={(event) => patch(index, { key: event.target.value.trim() })} />
              <Input value={item.defaultValue} maxLength={500} placeholder="默认值" aria-label={`全局变量默认值 ${index + 1}`} onChange={(event) => patch(index, { defaultValue: event.target.value })} />
              <Button type="text" danger icon={<DeleteOutlined />} aria-label={`删除全局变量 ${index + 1}`} onClick={() => setVariables(variables.filter((_, current) => current !== index))} />
            </div>
          ))}
          <Button size="small" icon={<PlusOutlined />} disabled={variables.length >= 20} onClick={add}>添加全局变量</Button>
        </div>
      </FieldRow>
      <Typography.Paragraph type="secondary" className="small-text">
        用户上传文件、开始前的表单，请到「开始」节点里设置。
      </Typography.Paragraph>
    </Modal>
  );
}
