import { useCallback, useEffect, useState } from 'react';
import { DeleteOutlined, DownloadOutlined, EditOutlined, PlusOutlined } from '@ant-design/icons';
import {
  Alert,
  App,
  Button,
  Card,
  Empty,
  Form,
  Input,
  Modal,
  Pagination,
  Popconfirm,
  Segmented,
  Select,
  Space,
  Tag,
  Typography,
} from 'antd';
import { ApiError, api, downloadFile } from '../../api';
import type { DocumentIndex, KnowledgeBase } from '../../domain';
import ChunkTags from '../ChunkTags';

interface ChunkItem {
  id: string;
  documentId: string;
  position: number;
  location: string;
  titlePath: string;
  content: string;
  tokenCount: number;
  hitCount: number;
  edited: boolean;
  tags: DocumentIndex | null;
}

interface ChunkPage {
  total: number;
  page: number;
  pageSize: number;
  items: ChunkItem[];
}

interface EditValues {
  content: string;
  location: string;
}

const PAGE_SIZE = 10;

/** 分块管理：按文件查看每一个分块，可以搜索、排序、修改正文、新增、删除。 */
export default function ChunkManager({ knowledgeBase, onChanged }: { knowledgeBase: KnowledgeBase; onChanged: () => Promise<void> }) {
  const { message: messageApi } = App.useApp();
  const documents = knowledgeBase.documents.filter((document) => document.chunkCount > 0);
  const [documentId, setDocumentId] = useState('');
  const [query, setQuery] = useState('');
  const [keyword, setKeyword] = useState('');
  const [sort, setSort] = useState<'position' | 'hits'>('position');
  const [page, setPage] = useState(1);
  const [result, setResult] = useState<ChunkPage | null>(null);
  const [editing, setEditing] = useState<ChunkItem | 'new' | null>(null);
  const [saving, setSaving] = useState(false);
  const [form] = Form.useForm<EditValues>();
  const selectedId = documents.some((document) => document.id === documentId) ? documentId : documents[0]?.id ?? '';
  const selected = documents.find((document) => document.id === selectedId);
  const building = selected?.status === 'building';

  const load = useCallback(async () => {
    if (!selectedId) {
      setResult(null);
      return;
    }
    const params = new URLSearchParams({ q: keyword, sort, page: String(page), pageSize: String(PAGE_SIZE) });
    try {
      setResult(await api<ChunkPage>(`/knowledge-bases/${knowledgeBase.id}/documents/${selectedId}/chunks?${params}`));
    } catch {
      setResult(null);
    }
  }, [keyword, knowledgeBase.id, page, selectedId, sort]);

  useEffect(() => {
    void load();
  }, [load]);

  const openEditor = (target: ChunkItem | 'new') => {
    setEditing(target);
    form.setFieldsValue(
      target === 'new' ? { content: '', location: '' } : { content: target.content, location: target.location },
    );
  };

  const save = async (values: EditValues) => {
    setSaving(true);
    try {
      if (editing === 'new') {
        await api(`/knowledge-bases/${knowledgeBase.id}/documents/${selectedId}/chunks`, {
          method: 'POST',
          body: JSON.stringify(values),
        });
      } else if (editing) {
        await api(`/knowledge-bases/${knowledgeBase.id}/chunks/${editing.id}`, {
          method: 'PATCH',
          body: JSON.stringify(values),
        });
      }
      setEditing(null);
      messageApi.success('已保存，向量和关键词索引已更新');
      await load();
      await onChanged();
    } catch (error) {
      messageApi.error(error instanceof ApiError ? error.message : '保存失败');
    } finally {
      setSaving(false);
    }
  };

  const remove = async (chunk: ChunkItem) => {
    try {
      await api(`/knowledge-bases/${knowledgeBase.id}/chunks/${chunk.id}`, { method: 'DELETE' });
      messageApi.success('已删除');
      await load();
      await onChanged();
    } catch (error) {
      messageApi.error(error instanceof ApiError ? error.message : '删除失败');
    }
  };

  if (!documents.length) {
    return (
      <Empty
        image={Empty.PRESENTED_IMAGE_SIMPLE}
        description="还没有已构建的文件。到「文件」里上传并导入后，这里就能管理每个分块了。"
      />
    );
  }

  return (
    <Space orientation="vertical" size={16} className="full-width">
      <Alert
        showIcon
        type="info"
        title="改了分块，检索马上用新内容"
        description="保存一个分块时，会用知识库的向量模型重新算向量并更新关键词索引。「引用次数」是正式对话和应用里引用过它的次数，检索测试不计。"
      />
      <div className="chunk-toolbar">
        <Select
          aria-label="选择文件"
          value={selectedId}
          onChange={(value) => {
            setDocumentId(value);
            setPage(1);
          }}
          options={documents.map((document) => ({ value: document.id, label: `${document.name}（${document.chunkCount}）` }))}
          className="chunk-doc-select"
        />
        <Input.Search
          allowClear
          placeholder="搜索分块内容、位置或标题"
          aria-label="搜索分块"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          onSearch={(value) => {
            setKeyword(value.trim());
            setPage(1);
          }}
          className="chunk-search"
        />
        <Segmented
          value={sort}
          onChange={(value) => {
            setSort(value as 'position' | 'hits');
            setPage(1);
          }}
          options={[
            { value: 'position', label: '按位置' },
            { value: 'hits', label: '按引用次数' },
          ]}
        />
        <Button
          icon={<DownloadOutlined />}
          disabled={!selected}
          onClick={() => {
            if (selected) {
              void downloadFile(`/knowledge-bases/${knowledgeBase.id}/documents/${selected.id}/file`, selected.name).catch(
                (error: unknown) => messageApi.error(error instanceof ApiError ? error.message : '下载失败'),
              );
            }
          }}
        >
          看原文
        </Button>
        <Button type="primary" icon={<PlusOutlined />} disabled={building} onClick={() => openEditor('new')}>
          新增分块
        </Button>
      </div>
      {result?.items.length ? (
        <>
          <div className="chunk-list">
            {result.items.map((chunk) => (
              <Card key={chunk.id} size="small" className="chunk-card" data-testid="chunk-card">
                <div className="chunk-card-head">
                  <Space size={6} wrap>
                    <Tag color="purple">#{chunk.position + 1}</Tag>
                    <Tag>{chunk.location}</Tag>
                    {chunk.titlePath ? <Tag color="blue">{chunk.titlePath}</Tag> : null}
                    {chunk.edited ? <Tag color="orange">已编辑</Tag> : null}
                    <Typography.Text type="secondary" className="small-text">
                      {chunk.tokenCount} Token · 引用 {chunk.hitCount} 次
                    </Typography.Text>
                  </Space>
                  <Space size={0}>
                    <Button type="text" icon={<EditOutlined />} aria-label={`编辑分块${chunk.position + 1}`} disabled={building} onClick={() => openEditor(chunk)} />
                    <Popconfirm
                      title="删除这个分块？"
                      description="删除后检索不会再用到它，但原文件不受影响。"
                      okText="确认删除"
                      cancelText="取消"
                      okButtonProps={{ danger: true }}
                      onConfirm={() => void remove(chunk)}
                    >
                      <Button danger type="text" icon={<DeleteOutlined />} aria-label={`删除分块${chunk.position + 1}`} disabled={building} />
                    </Popconfirm>
                  </Space>
                </div>
                <Typography.Paragraph className="chunk-content" ellipsis={{ rows: 5, expandable: 'collapsible' }}>
                  {chunk.content}
                </Typography.Paragraph>
                <ChunkTags metadata={chunk.tags} />
              </Card>
            ))}
          </div>
          <Pagination
            current={page}
            pageSize={PAGE_SIZE}
            total={result.total}
            showSizeChanger={false}
            showTotal={(total) => `共 ${total} 个分块`}
            onChange={setPage}
          />
        </>
      ) : (
        <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={keyword ? '没有符合搜索的分块' : '这个文件还没有分块'} />
      )}
      <Modal
        title={editing === 'new' ? '新增分块' : '编辑分块'}
        open={editing !== null}
        onCancel={() => setEditing(null)}
        onOk={() => form.submit()}
        okText="保存"
        cancelText="取消"
        confirmLoading={saving}
        width={720}
        destroyOnHidden
        forceRender
      >
        <Form<EditValues> form={form} layout="vertical" onFinish={save}>
          <Form.Item
            name="content"
            label="分块内容"
            rules={[{ required: true, whitespace: true, message: '分块内容不能为空' }]}
          >
            <Input.TextArea rows={10} maxLength={8000} showCount aria-label="分块内容" />
          </Form.Item>
          <Form.Item name="location" label="位置说明" extra="例如「第3页」「第2节」，留空则保持原样。">
            <Input aria-label="位置说明" />
          </Form.Item>
        </Form>
      </Modal>
    </Space>
  );
}
