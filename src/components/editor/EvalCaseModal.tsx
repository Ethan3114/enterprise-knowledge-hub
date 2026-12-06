import { useEffect } from 'react';
import { DeleteOutlined, PlusOutlined } from '@ant-design/icons';
import { Button, Form, Input, Modal, Select, Space, Typography } from 'antd';
import type { FormField } from '../../appDomain';
import { assertionOptions, type Assertion, type EvalCase } from '../../opsDomain';

interface FormValues {
  name: string;
  input: string;
  fields: Record<string, string>;
  expected: string;
  assertions: Assertion[];
}

interface Props {
  open: boolean;
  /** 编辑已有的题；不传就是新增 */
  editing: EvalCase | null;
  /** 应用有表单字段时，每道题要填一份表单内容 */
  formFields: FormField[];
  saving: boolean;
  onCancel: () => void;
  onSubmit: (values: Omit<FormValues, 'fields'> & { fields: Record<string, string> }) => void;
}

/** 新增 / 编辑一道评测题：问题、期望要点（给「模型裁判」看）、规则断言（机器自动检查）。 */
export default function EvalCaseModal({ open, editing, formFields, saving, onCancel, onSubmit }: Props) {
  const [form] = Form.useForm<FormValues>();

  useEffect(() => {
    if (!open) {
      return;
    }
    form.setFieldsValue({
      name: editing?.name ?? '',
      input: editing?.input ?? '',
      fields: editing?.fields ?? {},
      expected: editing?.expected ?? '',
      assertions: editing?.assertions ?? [],
    });
  }, [open, editing, form]);

  const submit = async () => {
    const values = await form.validateFields().catch(() => null);
    if (values) {
      onSubmit({ ...values, assertions: values.assertions ?? [], fields: values.fields ?? {} });
    }
  };

  return (
    <Modal
      open={open}
      title={editing ? '编辑评测题' : '新增评测题'}
      okText="保存"
      cancelText="取消"
      width={640}
      confirmLoading={saving}
      onOk={() => void submit()}
      onCancel={onCancel}
      mask={{ closable: false }}
      destroyOnHidden
      forceRender
    >
      <Form name="evalCase" form={form} layout="vertical" preserve={false}>
        <Form.Item name="name" label="题目名称（可不填）">
          <Input maxLength={60} placeholder="例如：年假天数" />
        </Form.Item>
        {formFields.length ? (
          <>
            <Typography.Paragraph type="secondary">这个应用开头有表单，请填好这道题要用的表单内容。</Typography.Paragraph>
            {formFields.map((field) => (
              <Form.Item
                key={field.key}
                name={['fields', field.key]}
                label={field.label}
                rules={field.required ? [{ required: true, message: `请填写${field.label}` }] : []}
              >
                {field.type === 'select' ? (
                  <Select options={field.options.map((option) => ({ value: option, label: option }))} allowClear />
                ) : (
                  <Input placeholder={field.placeholder} />
                )}
              </Form.Item>
            ))}
          </>
        ) : null}
        <Form.Item
          name="input"
          label={formFields.length ? '补充说明（可不填）' : '问题'}
          rules={formFields.length ? [] : [{ required: true, whitespace: true, message: '请填写要问的问题' }]}
        >
          <Input.TextArea autoSize={{ minRows: 2, maxRows: 5 }} maxLength={2000} placeholder="就像用户会问的那样，例如：年假有几天？" />
        </Form.Item>
        <Form.Item name="expected" label="期望要点（给「模型裁判」看，可不填）" extra="写下一个好回答应该说到的意思，不用逐字一样。填了就会请模型按 1-5 分打分。">
          <Input.TextArea autoSize={{ minRows: 2, maxRows: 5 }} maxLength={1000} placeholder="例如：员工入职满一年享有十个工作日年假" />
        </Form.Item>
        <Typography.Text strong>自动检查（机器直接判断，可添加多条）</Typography.Text>
        <Form.List name="assertions">
          {(items, { add, remove }) => (
            <div className="eval-assertions">
              {items.map((item) => (
                <Space key={item.key} align="start" className="eval-assertion-row">
                  <Form.Item name={[item.name, 'type']} rules={[{ required: true, message: '请选择检查项' }]}>
                    <Select
                      aria-label="检查项"
                      style={{ width: 210 }}
                      placeholder="选择检查项"
                      options={assertionOptions.map(({ value, label }) => ({ value, label }))}
                    />
                  </Form.Item>
                  <Form.Item noStyle shouldUpdate={(before, after) => before.assertions !== after.assertions}>
                    {() => {
                      const type = form.getFieldValue(['assertions', item.name, 'type']) as Assertion['type'] | undefined;
                      const option = assertionOptions.find((entry) => entry.value === type);
                      return option?.needsValue ? (
                        <Form.Item name={[item.name, 'value']} rules={[{ required: true, whitespace: true, message: '请填写内容' }]}>
                          <Input aria-label="检查内容" style={{ width: 230 }} placeholder={option.placeholder} maxLength={200} />
                        </Form.Item>
                      ) : null;
                    }}
                  </Form.Item>
                  <Button type="text" danger aria-label="删除这条检查" icon={<DeleteOutlined />} onClick={() => remove(item.name)} />
                </Space>
              ))}
              <Button icon={<PlusOutlined />} onClick={() => add({ type: 'contains', value: '' })}>
                添加检查项
              </Button>
            </div>
          )}
        </Form.List>
      </Form>
    </Modal>
  );
}
