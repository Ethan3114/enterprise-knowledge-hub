import { useState } from 'react';
import { DeleteOutlined, PlusOutlined } from '@ant-design/icons';
import { Alert, App, Button, Checkbox, Collapse, Form, Input, InputNumber, Modal, Select, Switch, Typography } from 'antd';
import { ApiError, api } from '../../api';
import {
  authTypeLabels,
  paramTypeLabels,
  type HttpToolPayload,
  type OpenApiDraft,
  type ParamType,
  type Secret,
  type Tool,
  type ToolParam,
  type ToolTestResult,
} from '../../toolsDomain';
import ToolTestPanel from './ToolTestPanel';

/** 表单里的参数行：可选值在输入框里用逗号分开，提交时再拆成列表。 */
interface ParamRow {
  name: string;
  type: ParamType;
  required: boolean;
  description: string;
  enumText: string;
}

interface FormValues {
  name: string;
  key: string;
  description: string;
  method: HttpToolPayload['method'];
  url: string;
  authType: HttpToolPayload['auth']['type'];
  authHeader: string;
  secretId: string | null;
  headers: Array<{ name: string; value: string }>;
  body: string;
  parameters: ParamRow[];
  timeoutSec: number;
  retries: number;
  sideEffect: boolean;
}

interface HttpToolModalProps {
  /** 编辑已有工具时传入；新建时不传 */
  tool?: Tool | null;
  /** 从 OpenAPI 导入时预填的内容 */
  draft?: OpenApiDraft | null;
  secrets: Secret[];
  allowHosts: string[];
  /** 打开密钥库。和工具页标题上的「密钥库」是同一处。 */
  onManageSecrets: () => void;
  onClose: () => void;
  onSaved: () => void;
}

const methods = ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'] as const;

function toRows(params: ToolParam[]): ParamRow[] {
  return params.map((param) => ({ ...param, enumText: param.enum.join('，') }));
}

function initialValues(tool?: Tool | null, draft?: OpenApiDraft | null): FormValues {
  if (tool) {
    const config = tool.config;
    return {
      name: tool.name,
      key: tool.key,
      description: tool.description,
      method: config.method ?? 'GET',
      url: config.url ?? '',
      authType: config.authType ?? 'none',
      authHeader: config.authHeader ?? 'X-API-Key',
      secretId: config.secretId ?? null,
      headers: config.headers ?? [],
      body: config.body ?? '',
      parameters: toRows(tool.parameters),
      timeoutSec: config.timeoutSec ?? 10,
      retries: config.retries ?? 0,
      sideEffect: tool.sideEffect,
    };
  }
  return {
    name: draft?.name ?? '',
    key: draft?.key ?? '',
    description: draft?.description ?? '',
    method: draft?.method ?? 'GET',
    url: draft?.url ?? '',
    authType: 'none',
    authHeader: 'X-API-Key',
    secretId: null,
    headers: [],
    body: draft?.body ?? '',
    parameters: toRows(draft?.parameters ?? []),
    timeoutSec: 10,
    retries: 0,
    sideEffect: draft?.sideEffect ?? false,
  };
}

/** 表单内容 → 后端需要的格式 */
function buildPayload(values: FormValues): HttpToolPayload {
  return {
    name: (values.name ?? '').trim(),
    key: (values.key ?? '').trim() || undefined,
    description: (values.description ?? '').trim(),
    method: values.method,
    url: (values.url ?? '').trim(),
    headers: (values.headers ?? []).filter((item) => item?.name?.trim()),
    body: values.body ?? '',
    auth: { type: values.authType, headerName: values.authHeader || 'X-API-Key', secretId: values.authType === 'none' ? null : values.secretId },
    parameters: (values.parameters ?? [])
      .filter((row) => row?.name?.trim())
      .map((row) => ({
        name: row.name.trim(),
        type: row.type ?? 'string',
        required: Boolean(row.required),
        description: (row.description ?? '').trim(),
        enum: (row.enumText ?? '').split(/[,，]/).map((item) => item.trim()).filter(Boolean),
      })),
    timeoutSec: values.timeoutSec ?? 10,
    retries: values.retries ?? 0,
    sideEffect: Boolean(values.sideEffect),
  };
}

/** 新建 / 编辑 HTTP 工具：告诉平台「调哪个网址、要哪些参数」，AI 就能按需调用它。 */
export default function HttpToolModal({ tool, draft, secrets, allowHosts, onManageSecrets, onClose, onSaved }: HttpToolModalProps) {
  const { message: messageApi } = App.useApp();
  const [form] = Form.useForm<FormValues>();
  const [busy, setBusy] = useState(false);
  const authType = Form.useWatch('authType', form) ?? 'none';
  const method = Form.useWatch('method', form) ?? 'GET';
  const sideEffect = Form.useWatch('sideEffect', form);
  const watchedParams = Form.useWatch('parameters', form) as ParamRow[] | undefined;

  const submit = async () => {
    const values = await form.validateFields().catch(() => null);
    if (!values) {
      return;
    }
    setBusy(true);
    try {
      await api(tool ? `/tools/${tool.id}` : '/tools', {
        method: tool ? 'PUT' : 'POST',
        body: JSON.stringify(buildPayload(values)),
      });
      messageApi.success(tool ? '工具已更新' : '工具已创建');
      onSaved();
    } catch (error) {
      messageApi.error(error instanceof ApiError ? error.message : '保存失败');
    } finally {
      setBusy(false);
    }
  };

  const testParams: ToolParam[] = (watchedParams ?? [])
    .filter((row) => row?.name?.trim())
    .map((row) => ({
      name: row.name.trim(),
      type: row.type ?? 'string',
      required: Boolean(row.required),
      description: row.description ?? '',
      enum: [],
    }));

  return (
    <Modal
      open
      width={720}
      title={tool ? `编辑工具：${tool.name}` : '新建 HTTP 工具'}
      okText="保存"
      cancelText="取消"
      confirmLoading={busy}
      onOk={() => void submit()}
      onCancel={onClose}
      mask={{ closable: false }}
      destroyOnHidden
    >
      <Alert
        showIcon
        type="info"
        className="tool-form-alert"
        title="安全提示"
        description={
          allowHosts.length
            ? `为防止访问公司内网，平台只放行公网地址；管理员额外放行了：${allowHosts.join('、')}。`
            : '为防止访问公司内网，平台只放行公网地址；本机和内网地址会被拦截，需要管理员先放行。'
        }
      />
      <Form form={form} layout="vertical" initialValues={initialValues(tool, draft)} className="tool-form">
        <div className="tool-form-row">
          <Form.Item name="name" label="工具名称" rules={[{ required: true, whitespace: true, message: '请填写工具名称' }, { max: 30, message: '不要超过 30 个字' }]}>
            <Input placeholder="例如：查天气" maxLength={30} />
          </Form.Item>
          <Form.Item name="key" label="调用名（可不填）" extra="英文小写，AI 用它称呼这个工具；不填自动生成">
            <Input placeholder="例如：get_weather" maxLength={40} />
          </Form.Item>
        </div>
        <Form.Item
          name="description"
          label="工具说明"
          extra="写清楚「什么时候该用它」，AI 靠这句话判断要不要调用"
          rules={[{ required: true, whitespace: true, message: '请写一两句话说明工具的作用' }, { max: 300, message: '不要超过 300 字' }]}
        >
          <Input.TextArea autoSize={{ minRows: 2, maxRows: 4 }} maxLength={300} placeholder="例如：根据城市名查询当天天气" />
        </Form.Item>

        <div className="tool-form-url">
          <Form.Item name="method" label="请求方式">
            <Select options={methods.map((item) => ({ value: item, label: item }))} aria-label="请求方式" />
          </Form.Item>
          <Form.Item
            name="url"
            label="请求网址"
            extra="参数用 {{参数名}} 占位，例如 https://api.example.com/orders/{{order_no}}"
            rules={[{ required: true, whitespace: true, message: '请填写网址' }, { pattern: /^https?:\/\//i, message: '要以 http:// 或 https:// 开头' }]}
          >
            <Input placeholder="https://api.example.com/..." aria-label="请求网址" />
          </Form.Item>
        </div>

        <Typography.Text strong>参数（AI 调用时要填的内容）</Typography.Text>
        <Form.List name="parameters">
          {(fields, { add, remove }) => (
            <div className="tool-param-list">
              {fields.map((field) => (
                <div key={field.key} className="tool-param-row">
                  <Form.Item name={[field.name, 'name']} rules={[{ required: true, message: '参数名' }, { pattern: /^[A-Za-z_][A-Za-z0-9_]*$/, message: '用英文或下划线' }]}>
                    <Input placeholder="参数名，如 order_no" aria-label="参数名" />
                  </Form.Item>
                  <Form.Item name={[field.name, 'type']}>
                    <Select
                      aria-label="参数类型"
                      options={(Object.keys(paramTypeLabels) as ParamType[]).map((key) => ({ value: key, label: paramTypeLabels[key] }))}
                    />
                  </Form.Item>
                  <Form.Item name={[field.name, 'required']} valuePropName="checked">
                    <Checkbox>必填</Checkbox>
                  </Form.Item>
                  <Form.Item name={[field.name, 'description']}>
                    <Input placeholder="说明，如 订单号" aria-label="参数说明" />
                  </Form.Item>
                  <Form.Item name={[field.name, 'enumText']}>
                    <Input placeholder="可选值（逗号分隔，可空）" aria-label="参数可选值" />
                  </Form.Item>
                  <Button type="text" danger icon={<DeleteOutlined />} aria-label="删除参数" onClick={() => remove(field.name)} />
                </div>
              ))}
              <Button
                type="dashed"
                icon={<PlusOutlined />}
                onClick={() => add({ name: '', type: 'string', required: true, description: '', enumText: '' })}
              >
                添加参数
              </Button>
            </div>
          )}
        </Form.List>

        {method !== 'GET' ? (
          <Form.Item name="body" label="请求体模板（JSON）" extra="例如 {&quot;title&quot;: &quot;{{title}}&quot;}，{{参数名}} 会替换成 AI 填的值" className="tool-form-gap">
            <Input.TextArea autoSize={{ minRows: 3, maxRows: 8 }} className="mono-input" aria-label="请求体模板" />
          </Form.Item>
        ) : null}

        <Collapse
          ghost
          className="tool-form-more"
          items={[
            {
              key: 'more',
              label: '鉴权、请求头和高级设置',
              forceRender: true,
              children: (
                <>
                  <div className="tool-form-row">
                    <Form.Item label="鉴权方式">
                      <div className="auth-field">
                        <Form.Item name="authType" noStyle>
                          <Select
                            aria-label="鉴权方式"
                            options={(Object.keys(authTypeLabels) as Array<keyof typeof authTypeLabels>).map((key) => ({ value: key, label: authTypeLabels[key] }))}
                          />
                        </Form.Item>
                        <Button type="link" htmlType="button" className="manage-secrets-link" onClick={onManageSecrets}>
                          管理密钥
                        </Button>
                      </div>
                    </Form.Item>
                    {authType !== 'none' ? (
                      <Form.Item
                        name="secretId"
                        label="使用的密钥"
                        extra={secrets.some((item) => item.purpose === 'tool') ? '钥匙加密保存，页面上看不到原文' : '还没有工具钥匙，点「管理密钥」新增'}
                        rules={[{ required: true, message: '请选择密钥' }]}
                      >
                        <Select
                          aria-label="使用的密钥"
                          placeholder="选择密钥"
                          options={secrets.filter((item) => item.purpose === 'tool').map((item) => ({ value: item.id, label: item.name }))}
                        />
                      </Form.Item>
                    ) : null}
                  </div>
                  {authType === 'header' ? (
                    <Form.Item name="authHeader" label="放密钥的请求头名称">
                      <Input placeholder="X-API-Key" />
                    </Form.Item>
                  ) : null}
                  <Typography.Text strong>固定请求头</Typography.Text>
                  <Form.List name="headers">
                    {(fields, { add, remove }) => (
                      <div className="tool-param-list">
                        {fields.map((field) => (
                          <div key={field.key} className="tool-header-row">
                            <Form.Item name={[field.name, 'name']}>
                              <Input placeholder="名称，如 Accept" aria-label="请求头名称" />
                            </Form.Item>
                            <Form.Item name={[field.name, 'value']}>
                              <Input placeholder="值" aria-label="请求头值" />
                            </Form.Item>
                            <Button type="text" danger icon={<DeleteOutlined />} aria-label="删除请求头" onClick={() => remove(field.name)} />
                          </div>
                        ))}
                        <Button type="dashed" icon={<PlusOutlined />} onClick={() => add({ name: '', value: '' })}>添加请求头</Button>
                      </div>
                    )}
                  </Form.List>
                  <div className="tool-form-row tool-form-gap">
                    <Form.Item name="timeoutSec" label="超时（秒）">
                      <InputNumber min={1} max={30} />
                    </Form.Item>
                    <Form.Item name="retries" label="失败后重试次数">
                      <InputNumber min={0} max={2} />
                    </Form.Item>
                  </div>
                  <Form.Item name="sideEffect" label="这个工具会改动数据" valuePropName="checked" extra="例如创建、修改、删除。打开后建议在 Agent 里设为「需确认」">
                    <Switch aria-label="会改动数据" />
                  </Form.Item>
                </>
              ),
            },
          ]}
        />
      </Form>

      <div className="tool-form-test">
        <Typography.Text strong>试一试（会真实发出请求）</Typography.Text>
        <ToolTestPanel
          key={testParams.map((item) => item.name).join('|')}
          params={testParams}
          warn={Boolean(sideEffect)}
          run={async (args) => {
            const values = await form.validateFields().catch(() => null);
            if (!values) {
              throw new ApiError('请先把上面必填的内容填完整', 400);
            }
            return api<ToolTestResult>('/tools/test', {
              method: 'POST',
              body: JSON.stringify({ args, tool: buildPayload(values) }),
            });
          }}
        />
      </div>
    </Modal>
  );
}
