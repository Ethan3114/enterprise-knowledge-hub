import { Card, Input, Space, Tag, Typography } from 'antd';
import { builtinVariables, type AppDraft } from '../../appDomain';

interface SectionProps {
  draft: AppDraft;
  onChange: (next: AppDraft) => void;
}

/** 「提示词」卡片：告诉 AI 它是谁、该怎么答；下面的变量标签点一下就插入到末尾。 */
export default function PromptSection({ draft, onChange }: SectionProps) {
  const variables = [...draft.fields.map((field) => field.key), ...builtinVariables];

  const insert = (name: string) => {
    onChange({ ...draft, prompt: `${draft.prompt}{{${name}}}` });
  };

  return (
    <Card title="提示词" className="editor-card" extra={<Typography.Text type="secondary">{draft.prompt.length} / 8000</Typography.Text>}>
      <Input.TextArea
        value={draft.prompt}
        onChange={(event) => onChange({ ...draft, prompt: event.target.value })}
        autoSize={{ minRows: 6, maxRows: 16 }}
        maxLength={8000}
        placeholder="例如：你是公司制度助手，只根据给定资料回答……"
        aria-label="提示词"
      />
      <Space size={[6, 6]} wrap className="editor-variables">
        <Typography.Text type="secondary" className="small-text">点一下插入变量：</Typography.Text>
        {variables.map((name) => (
          <Tag key={name} className="editor-variable" onClick={() => insert(name)}>
            {`{{${name}}}`}
          </Tag>
        ))}
        {!draft.fields.length ? (
          <Typography.Text type="secondary" className="small-text">在「开始前的表单」里添加字段后，也能在这里引用</Typography.Text>
        ) : null}
      </Space>
    </Card>
  );
}
