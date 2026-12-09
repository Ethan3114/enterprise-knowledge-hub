import { useCallback, useEffect, useState } from 'react';
import { Tabs } from 'antd';
import { api } from '../api';
import AuditPanel from '../components/settings/AuditPanel';
import DepartmentsPanel from '../components/settings/DepartmentsPanel';
import MembersPanel from '../components/settings/MembersPanel';
import RolesPanel from '../components/settings/RolesPanel';
import WipeDataCard from '../components/settings/WipeDataCard';
import PageFrame from '../components/PageFrame';
import type { Department, Member } from '../enterprise';

/** 成员与权限（仅平台管理员）：成员、部门、角色说明、审计日志。最底下是清空数据，不跟这四个标签走。 */
export default function SettingsPage() {
  const [members, setMembers] = useState<Member[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);

  const load = useCallback(async () => {
    const [users, depts] = await Promise.all([api<Member[]>('/users'), api<Department[]>('/departments')]);
    setMembers(users);
    setDepartments(depts);
  }, []);

  useEffect(() => {
    void load().catch(() => undefined);
  }, [load]);

  return (
    <PageFrame title="成员与权限" description="管理谁能登录、属于哪个部门、是什么角色，并查看重要操作的记录。">
      <Tabs
        items={[
          { key: 'members', label: `成员 ${members.length}`, children: <MembersPanel members={members} departments={departments} onChanged={load} /> },
          { key: 'departments', label: `部门 ${departments.length}`, children: <DepartmentsPanel departments={departments} onChanged={load} /> },
          { key: 'roles', label: '角色与权限', children: <RolesPanel /> },
          { key: 'audit', label: '审计日志', children: <AuditPanel /> },
        ]}
      />
      <WipeDataCard />
    </PageFrame>
  );
}
