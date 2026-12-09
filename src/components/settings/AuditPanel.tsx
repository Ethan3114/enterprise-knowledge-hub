import { useEffect, useMemo, useState } from 'react';
import { DownloadOutlined } from '@ant-design/icons';
import { App, Button, Input, Select, Table } from 'antd';
import { ApiError, UNAUTHORIZED_EVENT, api } from '../../api';
import { shortTime } from '../../appDomain';
import type { AuditEntry } from '../../enterprise';

/** 常用的动作筛选项（也可以在搜索框里直接搜动作名）。 */
const ACTION_OPTIONS = [
  { value: '', label: '全部动作' },
  { value: '登录成功', label: '登录成功' },
  { value: '登录失败', label: '登录失败' },
  { value: '导出审计日志', label: '导出审计日志' },
  { value: '清空业务数据', label: '清空业务数据' },
];

/** 从下载响应里取出服务器给的文件名。 */
function fileNameFrom(header: string | null) {
  const matched = /filename="([^"]+)"/.exec(header ?? '');
  return matched?.[1] || 'audit-logs.csv';
}

/** 审计日志：谁在什么时候做了什么重要操作。可按关键词、动作、日期筛选，右上角把当前筛出来的行导出成表格。 */
export default function AuditPanel() {
  const { message: messageApi } = App.useApp();
  const [items, setItems] = useState<AuditEntry[]>([]);
  const [keyword, setKeyword] = useState('');
  const [action, setAction] = useState('');
  const [since, setSince] = useState('');
  const [until, setUntil] = useState('');
  const [refreshTick, setRefreshTick] = useState(0);
  const [exporting, setExporting] = useState(false);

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

  // 清空数据之后，审计里会多一条记录，这里跟着刷新。
  useEffect(() => {
    const refresh = () => setRefreshTick((value) => value + 1);
    window.addEventListener('hub:audit-changed', refresh);
    return () => window.removeEventListener('hub:audit-changed', refresh);
  }, []);

  /** 导出当前筛选结果。导出这个动作本身会被记进审计日志，所以下完就刷新列表。 */
  const exportTable = async () => {
    setExporting(true);
    try {
      const response = await fetch(`/api/audit-logs/export${query ? `?${query}` : ''}`, { credentials: 'same-origin' });
      if (!response.ok) {
        const payload: unknown = await response.json().catch(() => null);
        const detail = payload && typeof payload === 'object' && 'detail' in payload && typeof payload.detail === 'string'
          ? payload.detail
          : '导出失败';
        if (response.status === 401) {
          window.dispatchEvent(new Event(UNAUTHORIZED_EVENT));
        }
        throw new ApiError(detail, response.status);
      }
      const url = URL.createObjectURL(await response.blob());
      const link = document.createElement('a');
      link.href = url;
      link.download = fileNameFrom(response.headers.get('Content-Disposition'));
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
      setRefreshTick((value) => value + 1);
    } catch (error) {
      messageApi.error(error instanceof ApiError ? error.message : '导出失败');
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="audit-panel">
      <div className="audit-head">
        <div className="log-filters">
          <Input.Search allowClear placeholder="搜索操作人、对象或内容" aria-label="搜索审计日志" style={{ maxWidth: 280 }} value={keyword} onChange={(event) => setKeyword(event.target.value)} />
          <Select aria-label="按动作筛选" style={{ width: 150 }} value={action} options={ACTION_OPTIONS} onChange={setAction} />
          <Input type="date" aria-label="开始日期" style={{ width: 150 }} value={since} max={until || undefined} onChange={(event) => setSince(event.target.value)} />
          <span>至</span>
          <Input type="date" aria-label="结束日期" style={{ width: 150 }} value={until} min={since || undefined} onChange={(event) => setUntil(event.target.value)} />
        </div>
        <Button className="audit-export" icon={<DownloadOutlined />} loading={exporting} onClick={() => void exportTable()}>
          导出表格
        </Button>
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
    </div>
  );
}
