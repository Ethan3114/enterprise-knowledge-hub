import { DeleteOutlined, PlusOutlined } from '@ant-design/icons';
import { Button, Card, Checkbox, Empty, Input, Select, Space, Typography } from 'antd';
import { fieldTypeLabels, type AppDraft, type FormField } from '../../appDomain';

interface SectionProps {
  draft: AppDraft;
  onChange: (next: AppDraft) => void;
}

/** 给新字段起一个不重复的变量名 */
function nextKey(fields: FormField[]) {
  let index = fields.length + 1;
  while (fields.some((field) => field.key === `字段${index}`)) {
    index += 1;
  }
  return `字段${index}`;
}

/**
 * 「开始前的表单」卡片：使用者要先填这些内容才能开始。
 * 没有字段 = 纯对话应用；有字段 = 先填表再生成（像写文章、写周报）。
 */
export default function FieldsSection({ draft, onChange }: SectionProps) {
  const update = (index: number, patch: Partial<FormField>) => {
    onChange({ ...draft, fields: draft.fields.map((field, current) => (current === index ? { ...field, ...patch } : field)) });
  };

  const add = () => {
    const key = nextKey(draft.fields);
    onChange({
      ...draft,
      fields: [...draft.fields, { key, label: key, type: 'text', required: false, placeholder: '', options: [] }],
    });
  };

  const remove = (index: number) => {
    onChange({ ...draft, fields: draft.fields.filter((_, current) => current !== index) });
  };

  return (
    <Card
      title="开始前的表单"
      className="editor-card"
      extra={
        <Button size="small" icon={<PlusOutlined />} disabled={draft.fields.length >= 10} onClick={add}>
          添加字段
        </Button>
      }
    >
      {draft.fields.length ? (
        <Space orientation="vertical" size={12} className="full-width">
          {draft.fields.map((field, index) => (
            <div key={index} className="editor-field-row">
              <div className="editor-field-grid">
                <label>
                  <span>显示名称</span>
                  <Input value={field.label} maxLength={20} onChange={(event) => update(index, { label: event.target.value })} />
                </label>
                <label>
                  <span>变量名（提示词里用）</span>
                  <Input value={field.key} maxLength={30} onChange={(event) => update(index, { key: event.target.value.trim() })} />
                </label>
                <label>
                  <span>类型</span>
                  <Select
                    value={field.type}
                    onChange={(type) => update(index, { type })}
                    options={Object.entries(fieldTypeLabels).map(([value, label]) => ({ value, label }))}
                  />
                </label>
                <label>
                  <span>提示文字</span>
                  <Input value={field.placeholder} maxLength={60} onChange={(event) => update(index, { placeholder: event.target.value })} />
                </label>
              </div>
              {field.type === 'select' || field.type === 'multiselect' ? (
                <label className="editor-field-options">
                  <span>选项（输入后回车）</span>
                  <Select
                    mode="tags"
                    value={field.options}
                    tokenSeparators={[',', '，']}
                    open={false}
                    onChange={(options) => update(index, { options })}
                  />
                </label>
              ) : null}
              <div className="editor-field-foot">
                <Checkbox checked={field.required} onChange={(event) => update(index, { required: event.target.checked })}>
                  必填
                </Checkbox>
                <Button type="text" danger size="small" icon={<DeleteOutlined />} onClick={() => remove(index)}>
                  删除
                </Button>
              </div>
            </div>
          ))}
        </Space>
      ) : (
        <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={<Typography.Text type="secondary">没有表单：使用者直接用对话框提问</Typography.Text>} />
      )}
    </Card>
  );
}
