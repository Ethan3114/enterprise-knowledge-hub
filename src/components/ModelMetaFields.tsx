import { Form, InputNumber, Select, Switch } from 'antd';
import type { ModelCapability } from '../domain';

/** 新增、编辑模型时共用的「附加信息」表单项：上下文长度、标签，向量模型多一个维度，对话模型多一个工具调用。 */
export interface ModelMetaValues {
  contextWindow?: number | null;
  tags?: string[];
  dims?: number | null;
  supportsTools?: boolean;
}

export default function ModelMetaFields({ capability }: { capability: ModelCapability }) {
  return (
    <>
      <Form.Item
        name="contextWindow"
        label="上下文长度（Token）"
        extra="模型一次最多能读多少内容，可以不填。"
      >
        <InputNumber min={512} max={10_000_000} step={1024} className="full-width" placeholder="例如 32000" />
      </Form.Item>
      {capability === 'embedding' ? (
        <Form.Item name="dims" label="向量维度" extra="向量模型输出的数字个数，可以不填。">
          <InputNumber min={1} max={20_000} className="full-width" placeholder="例如 1024" />
        </Form.Item>
      ) : null}
      {capability === 'llm' ? (
        <Form.Item name="supportsTools" label="支持工具调用" valuePropName="checked">
          <Switch checkedChildren="支持" unCheckedChildren="不支持" />
        </Form.Item>
      ) : null}
      <Form.Item name="tags" label="标签" extra="用来备注模型特点，例如「快」「便宜」「中文强」，最多 8 个。">
        <Select mode="tags" tokenSeparators={[',', '，']} maxCount={8} placeholder="输入后回车" />
      </Form.Item>
    </>
  );
}
