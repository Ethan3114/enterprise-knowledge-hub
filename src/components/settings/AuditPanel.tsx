import { useEffect, useState } from 'react';
import { Input, Table } from 'antd';
import { api } from '../../api';
import { shortTime } from '../../appDomain';
import type { AuditEntry } from '../../enterprise';

/** 审计日志：谁在什么时候做了什么重要操作（登录相关、发布回滚、权限变更、删除等）。 */
export default function AuditPanel() {
  const [items, setItems] = useState<AuditEntry[]>([]);
  const [keyword, setKeyword] = useState('');

  useEffect(() => {
    const timer = window.setTimeout(() => {
      const query = keyword.trim() ? `?q=${encodeURIComponent(keyword.trim())}` : '';
      void api<AuditEntry[]>(`/audit-logs${query}`)
        .then(setItems)
        .catch(() => setItems([]));
    }, 250);
    return () => window.clearTimeout(timer);
  }, [keyword]);

  return (
    <>
      <div className="log-filters">
        <Input.Search allowClear placeholder="搜索操作人、对象或内容" aria-label="搜索审计日志" style={{ maxWidth: 320 }} value={keyword} onChange={(event) => setKeyword(event.target.value)} />
      </div>
      <Table<AuditEntry>
        rowKey="id"
        size="middle"
        pagination={{ pageSize: 10, hideOnSinglePage: true }}
        dataSource={items}
        locale={{ emptyText: '还没有记录' }}
        columns={[
          { title: '时间', width: 130, render: (_, row) => shortTime(row.createdAt) },
          { title: '操作人', dataIndex: 'userName', width: 110 },
          { title: '操作', dataIndex: 'action', width: 160 },
          { title: '对象', dataIndex: 'targetName', width: 160 },
          { title: '详情', dataIndex: 'detail' },
        ]}
      />
    </>
  );
}
