import { useEffect, useState } from 'react';
import { Alert, App, Button, Typography } from 'antd';
import { ApiError, api } from '../../api';
import type { KbMember } from '../../enterprise';
import SubjectPicker, { type PickedSubject } from '../SubjectPicker';

interface MembersResponse {
  members: KbMember[];
  canEdit: boolean;
}

const strip = (items: PickedSubject[]) => JSON.stringify(items.map(({ subjectType, subjectId, perm }) => ({ subjectType, subjectId, perm })));

/** 知识库「协作者」：决定谁能编辑、谁只读、谁只能通过应用间接使用。 */
export default function KnowledgeBaseMembers({ knowledgeBaseId }: { knowledgeBaseId: string }) {
  const { message: messageApi } = App.useApp();
  const [members, setMembers] = useState<PickedSubject[]>([]);
  const [saved, setSaved] = useState('[]');
  const [canEdit, setCanEdit] = useState(false);
  const [busy, setBusy] = useState(false);

  const apply = (result: MembersResponse) => {
    setMembers(result.members);
    setSaved(strip(result.members));
    setCanEdit(result.canEdit);
  };

  useEffect(() => {
    void api<MembersResponse>(`/knowledge-bases/${knowledgeBaseId}/members`)
      .then(apply)
      .catch(() => undefined);
  }, [knowledgeBaseId]);

  const save = async () => {
    setBusy(true);
    try {
      apply(
        await api<MembersResponse>(`/knowledge-bases/${knowledgeBaseId}/members`, {
          method: 'PUT',
          body: JSON.stringify({ members: JSON.parse(strip(members)) }),
        }),
      );
      messageApi.success('协作者已保存');
    } catch (error) {
      messageApi.error(error instanceof ApiError ? error.message : '保存失败');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="visibility-box">
      <Alert
        showIcon
        type="info"
        title="三档权限"
        description={
          <ul style={{ margin: 0, paddingLeft: 18 }}>
            <li><strong>可编辑</strong>：能改文件、分块和设置（还需要是知识库管理员角色）。</li>
            <li><strong>只读</strong>：能看文件和片段，也能直接在线对话。</li>
            <li><strong>仅通过应用使用</strong>：只能通过应用间接用，看不到文件内容。</li>
          </ul>
        }
      />
      {canEdit ? (
        <SubjectPicker value={members} onChange={setMembers} withPerm label="添加：全员 / 部门 / 某个成员" />
      ) : (
        <Typography.Text type="secondary">只有这个知识库的「可编辑」成员才能调整协作者。当前名单：{members.map((item) => `${item.label}（${item.permLabel}）`).join('、') || '空'}</Typography.Text>
      )}
      {canEdit ? (
        <div>
          <Button type="primary" loading={busy} disabled={strip(members) === saved} onClick={() => void save()}>
            保存协作者
          </Button>
        </div>
      ) : null}
    </div>
  );
}
