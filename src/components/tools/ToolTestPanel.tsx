import { useState } from 'react';
import { PlayCircleOutlined } from '@ant-design/icons';
import { Alert, Button, Input, InputNumber, Switch, Typography } from 'antd';
import { ApiError } from '../../api';
import { paramTypeLabels, type ToolParam, type ToolTestResult } from '../../toolsDomain';

interface ToolTestPanelProps {
  params: ToolParam[];
  /** 真正去发请求：传入填好的参数，返回工具的执行结果 */
  run: (args: Record<string, unknown>) => Promise<ToolTestResult>;
  /** 会改动数据的工具，在按钮旁提醒「会真的执行」 */
  warn?: boolean;
}

/** 「试一试」面板：按参数表生成输入框，点按钮真实调用一次工具，把返回内容摆出来。新建、编辑和工具卡片上的「测试」共用它。 */
export default function ToolTestPanel({ params, run, warn }: ToolTestPanelProps) {
  const [values, setValues] = useState<Record<string, unknown>>({});
  const [result, setResult] = useState<ToolTestResult | null>(null);
  const [failure, setFailure] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const setValue = (name: string, value: unknown) => setValues((current) => ({ ...current, [name]: value }));

  const submit = async () => {
    // 空的可选参数不传；数字类按数字传
    const args: Record<string, unknown> = {};
    for (const param of params) {
      const value = values[param.name];
      if (value === undefined || value === '' || value === null) {
        continue;
      }
      args[param.name] = value;
    }
    setBusy(true);
    setResult(null);
    setFailure(null);
    try {
      setResult(await run(args));
    } catch (error) {
      setFailure(error instanceof ApiError ? error.message : '测试失败');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="tool-test">
      {params.length ? (
        <div className="tool-test-fields">
          {params.map((param) => (
            <div key={param.name} className="tool-test-field">
              <Typography.Text strong>
                {param.name}
                <span className="tool-param-type">{paramTypeLabels[param.type]}{param.required ? ' · 必填' : ''}</span>
              </Typography.Text>
              {param.type === 'boolean' ? (
                <Switch
                  checked={Boolean(values[param.name])}
                  aria-label={`测试参数 ${param.name}`}
                  onChange={(checked) => setValue(param.name, checked)}
                />
              ) : param.type === 'integer' || param.type === 'number' ? (
                <InputNumber
                  value={(values[param.name] as number | undefined) ?? null}
                  aria-label={`测试参数 ${param.name}`}
                  placeholder={param.description}
                  precision={param.type === 'integer' ? 0 : undefined}
                  onChange={(value) => setValue(param.name, value)}
                />
              ) : (
                <Input
                  value={(values[param.name] as string | undefined) ?? ''}
                  aria-label={`测试参数 ${param.name}`}
                  placeholder={param.description || param.name}
                  onChange={(event) => setValue(param.name, event.target.value)}
                />
              )}
            </div>
          ))}
        </div>
      ) : (
        <Typography.Text type="secondary">这个工具不需要参数，直接点测试即可。</Typography.Text>
      )}
      <div className="tool-test-actions">
        <Button type="primary" icon={<PlayCircleOutlined />} loading={busy} onClick={() => void submit()}>
          发送测试请求
        </Button>
        {warn ? <Typography.Text type="warning" className="small-text">这个工具会改动数据，测试也会真的执行。</Typography.Text> : null}
      </div>
      {failure ? <Alert showIcon type="error" title={failure} /> : null}
      {result ? (
        <div className="tool-test-result" aria-label="测试结果">
          <Alert
            showIcon
            type={result.ok ? 'success' : 'error'}
            title={result.ok ? `调用成功 · ${result.durationMs} ms` : `调用失败 · ${result.durationMs} ms`}
            description={result.ok ? result.summary : result.error}
          />
          {result.output ? <pre className="tool-output">{result.output}</pre> : null}
        </div>
      ) : null}
    </div>
  );
}
