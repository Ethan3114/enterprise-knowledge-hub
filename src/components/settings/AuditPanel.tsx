import { useEffect, useMemo, useState } from 'react';
import { DownloadOutlined } from '@ant-design/icons';
import { Button, Input, Select, Table } from 'antd';
import { api } from '../../api';
import { shortTime } from '../../appDomain';
import type { AuditEntry } from '../../enterprise';

/** 常用的动作筛选项（也可以在搜索框里直接搜动作名）。 */
const ACTION_OPTIONS = [
  { value: '', label: '全部动作' },
  { value: '登录成功', label: '登录成功' },
  { value: '登录失败', label: '登录失败' },
  { value: '导出审计日志', label: '导出审计日志' },
];

/** 审计日志：谁在什么时候做了什么重要操作（登录成功 / 失败、发布回滚、权限变更、删除、导出等）。可按关键词、动作、日期筛选，并导出成 CSV。 */
export default function AuditPanel() {
  const [items, setItems] = useState<AuditEntry[]>([]);
  const [keyword, setKeyword] = useState('');
  const [action, setAction] = useState('');
  const [since, setSince] = useState('');
  const [until, setUntil] = useState('');
  const [refreshTick, setRefreshTick] = useState(0);

  /** 当前筛选条件拼成的查询串；列表和导出共用，保证「看到什么就导出什么」。 */
  const query = useMemo(() => {
    const params = new URLSearchParams();
    if (keyword.trim()) params.set('q', keyword.trim());
    if (action) params.set('action', action);
    if (since) params.set('since', since);
    if (until) params.set('until', until);
    return params.toString();
  }, [keyword, action, since, until]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void api<AuditEntry[]>(`/audit-logs${query ? `?${query}` : ''}`)
        .then(setItems)
        .catch(() => setItems([]));
    }, 250);
    return () => window.clearTimeout(timer);
  }, [query, refreshTick]);

  /** 导出：浏览器带着登录 Cookie 直接下载，文件名由服务器决定。 */
  const exportCsv = () => {
    const link = document.createElement('a');
    link.href = `/api/audit-logs/export${query ? `?${query}` : ''}`;
    link.download = '';
    document.body.appendChild(link);
    link.click();
    link.remove();
    // 导出这个动作本身会被记进审计日志，稍后刷新一下列表就能看到
    window.setTimeout(() => setRefreshTick((value) => value + 1), 800);
  };

  return (
    <>
      <div className="log-filters">
        <Input.Search allowClear placeholder="搜索操作人、对象或内容" aria-label="搜索审计日志" style={{ maxWidth: 280 }} value={keyword} onChange={(event) => setKeyword(event.target.value)} />
        <Select aria-label="按动作筛选" style={{ width: 150 }} value={action} options={ACTION_OPTIONS} onChange={setAction} />
        <Input type="date" aria-label="开始日期" style={{ width: 150 }} value={since} max={until || undefined} onChange={(event) => setSince(event.target.value)} />
        <span>至</span>
        <Input type="date" aria-label="结束日期" style={{ width: 150 }} value={until} min={since || undefined} onChange={(event) => setUntil(event.target.value)} />
        <Button icon={<DownloadOutlined />} onClick={exportCsv}>导出 CSV</Button>
      </div>
      <Table<AuditEntry>
        rowKey="id"
        size="middle"
        pagination={{ pageSize: 10, hideOnSinglePage: true }}
        dataSource={items}
        locale={{ emptyText: '没有符合条件的记录' }}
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
