import { useEffect, useState } from 'react';
import { Alert, Button, Form, Input, Modal, Space, Typography } from 'antd';
import { api } from '../../api';
import type { AppDetail } from '../../appDomain';
import { versionLabel, type PublishCheck } from '../../opsDomain';
import { useAppState } from '../../state/AppState';

interface Props {
  open: boolean;
  app: AppDetail;
  saving: boolean;
  onCancel: () => void;
  /** 点「发布」：note 是版本说明；force 表示评测没达标、管理员坚持发布 */
  onPublish: (note: string, force: boolean) => void;
  /** 点「查看评测」：跳到评测标签，打开这次评测的报告（没有评测时 runId 为空，只切到评测标签） */
  onViewEval: (runId: string | null) => void;
}

/** 发布弹窗：写版本说明，并显示「这份草稿的评测结果」。开了拦截开关且没达标时，发布按钮是灰的。 */
export default function PublishModal({ open, app, saving, onCancel, onPublish, onViewEval }: Props) {
  const { data } = useAppState();
  const [form] = Form.useForm<{ note: string }>();
  const [check, setCheck] = useState<PublishCheck | null>(null);

  useEffect(() => {
    if (!open) {
      return;
    }
    setCheck(null);
    void api<PublishCheck>(`/apps/${app.id}/publish-check`).then(setCheck).catch(() => setCheck(null));
  }, [open, app.id]);

  const submit = async (force: boolean) => {
    const values = await form.validateFields().catch(() => null);
    if (values) {
      onPublish(values.note.trim(), force);
    }
  };

  const blocked = check !== null && !check.ok;
  const isAdmin = data.role === 'admin';
  const run = check?.run ?? null;
  // 开关关着、这次又没全部通过：主按钮仍是「仍然发布」，照常发出去，不算强制。
  const stillPublish = check !== null && !check.gate.enabled && run !== null && run.total > 0 && run.passed < run.total;

  return (
    <Modal
      open={open}
      title="发布应用"
      onCancel={onCancel}
      mask={{ closable: false }}
      destroyOnHidden
      footer={
        <Space>
          <Button onClick={onCancel}>取消</Button>
          {check ? <Button onClick={() => onViewEval(run?.id ?? null)}>{run ? '查看评测' : '去评测'}</Button> : null}
          {blocked ? (
            isAdmin ? (
              <Button danger loading={saving} onClick={() => void submit(true)}>仍然发布（管理员）</Button>
            ) : (
              <Button type="primary" disabled>发布</Button>
            )
          ) : stillPublish ? (
            <Button type="primary" loading={saving} onClick={() => void submit(false)}>仍然发布</Button>
          ) : (
            <Button type="primary" loading={saving} onClick={() => void submit(false)}>发布</Button>
          )}
        </Space>
      }
    >
      <Typography.Paragraph type="secondary">
        发布会把当前配置定格成一个新版本（v{(app.latestVersion ?? 0) + 1}），使用者马上用上它。以后随时可以回滚。
      </Typography.Paragraph>
      {check === null ? null : run ? (
        <Alert
          showIcon
          className="page-alert"
          type={run.passed === run.total ? 'success' : 'warning'}
          title={
            run.passed === run.total
              ? `评测 ${run.passed}/${run.total} 全部通过`
              : `评测 ${run.passed}/${run.total} 通过（${run.passRate}%），建议修复后再发布`
          }
          description={`这是对${versionLabel(0)}跑的评测${check.gate.enabled ? `，达标线 ${check.gate.minPassRate}%` : ''}。`}
        />
      ) : (
        <Alert
          showIcon
          className="page-alert"
          type={check.gate.enabled ? 'error' : 'info'}
          title={check.reason || (check.caseCount ? '当前草稿还没有跑过评测，建议先跑一遍再发布。' : '这个应用还没有评测题，可以先去「评测」标签添加几道。')}
        />
      )}
      {blocked && run ? <Alert showIcon type="error" className="page-alert" title={check?.reason} /> : null}
      <Form name="publish" form={form} layout="vertical">
        <Form.Item name="note" label="版本说明" rules={[{ required: true, whitespace: true, message: '请写一句这次改了什么' }, { max: 200, message: '不要超过 200 个字' }]}>
          <Input.TextArea autoSize={{ minRows: 2, maxRows: 4 }} maxLength={200} placeholder="例如：把年假规则更新到 2026 版" />
        </Form.Item>
      </Form>
    </Modal>
  );
}
