import { useEffect, useState } from 'react';
import { App, Alert, Button, Card } from 'antd';
import { ApiError, api } from '../../api';
import SubjectPicker, { type PickedSubject } from '../SubjectPicker';

/** 应用的「可见范围」：只有名单里的人（和他们的下级部门）在工作台能看到并使用已发布的应用。 */
export default function VisibilitySection({ appId }: { appId: string }) {
  const { message: messageApi } = App.useApp();
  const [subjects, setSubjects] = useState<PickedSubject[]>([]);
  const [saved, setSaved] = useState('[]');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    void api<{ subjects: PickedSubject[] }>(`/apps/${appId}/visibility`)
      .then((result) => {
        setSubjects(result.subjects);
        setSaved(JSON.stringify(result.subjects.map(({ subjectType, subjectId }) => ({ subjectType, subjectId }))));
      })
      .catch(() => undefined);
  }, [appId]);

  const current = JSON.stringify(subjects.map(({ subjectType, subjectId }) => ({ subjectType, subjectId })));

  const save = async () => {
    setBusy(true);
    try {
      const result = await api<{ subjects: PickedSubject[] }>(`/apps/${appId}/visibility`, {
        method: 'PUT',
        body: JSON.stringify({ subjects: subjects.map(({ subjectType, subjectId }) => ({ subjectType, subjectId })) }),
      });
      setSubjects(result.subjects);
      setSaved(JSON.stringify(result.subjects.map(({ subjectType, subjectId }) => ({ subjectType, subjectId }))));
      messageApi.success('可见范围已保存');
    } catch (error) {
      messageApi.error(error instanceof ApiError ? error.message : '保存失败');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card
      title="可见范围"
      className="editor-card"
      extra={
        <Button size="small" type="primary" loading={busy} disabled={current === saved} onClick={() => void save()}>
          更新可见范围
        </Button>
      }
    >
      <Alert
        showIcon
        type="info"
        className="page-alert"
        title={subjects.length ? '下面这些人在工作台能看到并使用这个应用（上线后生效）。' : '名单是空的：只有管理员和你自己能用。'}
      />
      <SubjectPicker value={subjects} onChange={setSubjects} label="添加：全员 / 部门 / 某个成员" />
    </Card>
  );
}
