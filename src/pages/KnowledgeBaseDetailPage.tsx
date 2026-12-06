import { useEffect, useRef, useState } from 'react';
import {
  ArrowLeftOutlined,
  CloudUploadOutlined,
  DeleteOutlined,
  FileSearchOutlined,
  FileTextOutlined,
  ImportOutlined,
  InboxOutlined,
  SaveOutlined,
  SettingOutlined,
  TeamOutlined,
} from '@ant-design/icons';
import {
  Alert,
  App,
  Button,
  Card,
  Col,
  Descriptions,
  Empty,
  Form,
  Input,
  InputNumber,
  List,
  Modal,
  Popconfirm,
  Row,
  Segmented,
  Select,
  Space,
  Steps,
  Switch,
  Table,
  Tabs,
  Tag,
  Tooltip,
  Typography,
  Upload,
} from 'antd';
import type { TableColumnsType, TabsProps, UploadProps } from 'antd';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { ApiError, api } from '../api';
import ChunkColumnTable from '../components/ChunkColumnTable';
import ChunkManager from '../components/kb/ChunkManager';
import ImportWizard from '../components/kb/ImportWizard';
import KnowledgeBaseMembers from '../components/kb/KnowledgeBaseMembers';
import RetrievalTester from '../components/kb/RetrievalTester';
import { chunkMethodLabels } from '../domain';
import { effectiveOf, summarizeConfig } from '../components/kb/chunkConfigUtils';
import PageFrame from '../components/PageFrame';
import {
  documentStatusLabels,
  knowledgeBaseStatusLabels,
  type DocumentIndex,
  type DocumentMetadata,
  type DocumentStatus,
  type KnowledgeBaseSettings,
  chunkMethodHints,
  knowledgeBaseTypeLabels,
  stageLabels,
  supportedExtensions as supportedExtensionList,
  uploadHint,
  type ChunkMethod,
  type KnowledgeBaseType,
} from '../domain';
import { useAppState } from '../state/AppState';

const { Dragger } = Upload;

const supportedExtensions = new Set(supportedExtensionList);
const acceptAttribute = supportedExtensionList.map((extension) => `.${extension}`).join(',');

interface SettingsFormValues {
  name: string;
  description: string;
  type: KnowledgeBaseType;
  color: string;
  settings: KnowledgeBaseSettings;
}

/** 知识库的代表色：选一个，列表里的卡片图标就用这个颜色。 */
const knowledgeBaseColors = ['#6757e8', '#007aff', '#34c759', '#ff9500', '#ff3b30', '#af52de'];

function ColorChoice({ value, onChange }: { value?: string; onChange?: (value: string) => void }) {
  return (
    <div className="color-choice" role="radiogroup" aria-label="知识库颜色">
      {knowledgeBaseColors.map((color) => (
        <button
          key={color}
          type="button"
          role="radio"
          aria-checked={value === color}
          aria-label={`颜色 ${color}`}
          className={value === color ? 'color-dot is-selected' : 'color-dot'}
          style={{ background: color }}
          onClick={() => onChange?.(color)}
        />
      ))}
    </div>
  );
}

interface KnowledgeChunkRow {
  id: string;
  documentId: string;
  documentName: string;
  location: string;
  content: string;
  tokenCount: number;
  tags: DocumentIndex | null;
}

function formatFileSize(size: number) {
  if (size < 1024) {
    return `${size} B`;
  }
  if (size < 1024 * 1024) {
    return `${(size / 1024).toFixed(1)} KB`;
  }
  return `${(size / 1024 / 1024).toFixed(1)} MB`;
}

function MetadataView({ metadata }: { metadata: DocumentIndex }) {
  return (
    <Space orientation="vertical" size={16} style={{ width: '100%' }}>
      <Descriptions column={1} size="small">
        <Descriptions.Item label="时间">{metadata.time || '未注明'}</Descriptions.Item>
        <Descriptions.Item label="版本">{metadata.version || '未注明'}</Descriptions.Item>
        <Descriptions.Item label="主体">{metadata.subject || '未注明'}</Descriptions.Item>
        <Descriptions.Item label="负责人">{metadata.owner || '未注明'}</Descriptions.Item>
        <Descriptions.Item label="可见范围">{metadata.visibility || '全员'}</Descriptions.Item>
      </Descriptions>
      <div>
        <Typography.Text strong>检索关键词</Typography.Text>
        <div style={{ marginTop: 8 }}>
          {metadata.keywords.length
            ? metadata.keywords.map((keyword) => <Tag key={keyword}>{keyword}</Tag>)
            : <Typography.Text type="secondary">未抽出关键词</Typography.Text>}
        </div>
      </div>
      <div>
        <Typography.Text strong>可能被问到的问题</Typography.Text>
        {metadata.questions.length ? (
          <List
            size="small"
            dataSource={metadata.questions}
            renderItem={(question) => <List.Item>{question}</List.Item>}
          />
        ) : (
          <Typography.Paragraph type="secondary">未抽出问题</Typography.Paragraph>
        )}
      </div>
      <Typography.Text type="secondary" className="small-text">
        这些是贴在每个知识片段上的标签。关键词和问题只帮助关键词检索命中正文，不会单独变成一条片段。版本和可见范围用于后续的版本管理与员工权限。
      </Typography.Text>
    </Space>
  );
}

function DocumentsPanel({ knowledgeBaseId }: { knowledgeBaseId: string }) {
  const { data, uploadDocuments, removeDocument, buildKnowledgeBase, refresh } = useAppState();
  const { message: messageApi } = App.useApp();
  const knowledgeBase = data.knowledgeBases.find((item) => item.id === knowledgeBaseId)!;
  const pendingFiles = useRef<File[]>([]);
  const flushTimer = useRef<number>(0);
  const [metadataDocument, setMetadataDocument] = useState<DocumentMetadata | null>(null);
  // 导入向导：打开时记下要处理的文件，导入过程中文件状态变化也不会让向导里的列表跳动
  const [wizardDocuments, setWizardDocuments] = useState<DocumentMetadata[] | null>(null);
  const isBuilding = knowledgeBase.documents.some((document) => document.status === 'building')
    || knowledgeBase.status === 'building';
  const rebuild = knowledgeBase.documents.length > 0
    && knowledgeBase.documents.every((document) => document.status === 'ready');

  useEffect(() => {
    if (!isBuilding) {
      return;
    }
    const timer = window.setInterval(() => {
      void refresh();
    }, 1500);
    return () => window.clearInterval(timer);
  }, [isBuilding, refresh]);

  const beforeUpload: UploadProps['beforeUpload'] = (file) => {
    const extension = file.name.split('.').pop()?.toLocaleLowerCase('en-US') ?? '';
    if (!supportedExtensions.has(extension)) {
      messageApi.error(`不支持 .${extension || '未知'} 文件，请选择页面列出的格式`);
      return Upload.LIST_IGNORE;
    }
    pendingFiles.current.push(file);
    window.clearTimeout(flushTimer.current);
    flushTimer.current = window.setTimeout(() => {
      const files = pendingFiles.current.splice(0);
      void uploadDocuments(knowledgeBaseId, files)
        .then(() => messageApi.success(files.length > 1 ? `已上传 ${files.length} 个文件` : `已上传“${files[0]?.name ?? '文件'}”`))
        .catch((error: unknown) => {
          messageApi.error(error instanceof ApiError ? error.message : '上传失败');
          void refresh();
        });
    }, 0);
    return Upload.LIST_IGNORE;
  };

  const columns: TableColumnsType<DocumentMetadata> = [
    {
      title: '文件',
      dataIndex: 'name',
      minWidth: 220,
      render: (name: string, record) => (
        <Space>
          <span className="file-icon"><FileTextOutlined /></span>
          <div>
            <Typography.Text strong>{name}</Typography.Text>
            <br />
            <Typography.Text type="secondary" className="small-text">
              {record.mimeType || '未提供 MIME 类型'}
            </Typography.Text>
            {record.metadata ? (
              <div>
                <Button type="link" size="small" className="metadata-link" onClick={() => setMetadataDocument(record)}>
                  {[record.metadata.subject, record.metadata.owner].filter(Boolean).join(' · ') || '查看元数据'}
                </Button>
              </div>
            ) : null}
          </div>
        </Space>
      ),
    },
    {
      title: '大小',
      dataIndex: 'size',
      width: 110,
      render: (size: number) => formatFileSize(size),
    },
    {
      title: '状态',
      dataIndex: 'status',
      width: 150,
      render: (status: DocumentStatus, record) => (
        <Tooltip title={record.error || undefined}>
          <Tag color={status === 'ready' ? 'green' : status === 'failed' ? 'red' : status === 'building' ? 'blue' : 'gold'}>
            {status === 'building'
              ? `${stageLabels[record.stage] ?? documentStatusLabels[status]} ${record.progress}%`
              : documentStatusLabels[status]}
          </Tag>
        </Tooltip>
      ),
    },
    {
      title: '切块方式',
      width: 170,
      render: (_, record) => (
        <Tag color={record.chunkConfig ? 'purple' : 'default'}>
          {summarizeConfig(effectiveOf(knowledgeBase.settings, record.chunkConfig), chunkMethodLabels)}
        </Tag>
      ),
    },
    {
      title: '知识片段',
      width: 120,
      render: (_, record) => record.chunkCount || '—',
    },
    {
      title: '操作',
      width: 150,
      fixed: 'right',
      render: (_, record) => (
        <Space size={0}>
        <Button
          type="link"
          size="small"
          disabled={isBuilding}
          aria-label={`切块设置${record.name}`}
          onClick={() => setWizardDocuments([record])}
        >
          {record.status === 'ready' ? '重新切块' : '切块设置'}
        </Button>
        <Popconfirm
          title={`移除“${record.name}”`}
          description="此操作会删除本机保存的文件和已构建片段。"
          okText="确认移除"
          cancelText="取消"
          onConfirm={() => {
            void removeDocument(knowledgeBaseId, record.id).catch((error: unknown) => {
              messageApi.error(error instanceof ApiError ? error.message : '移除失败');
            });
          }}
        >
          <Button danger type="text" icon={<DeleteOutlined />} aria-label={`移除${record.name}`} />
        </Popconfirm>
        </Space>
      ),
    },
  ];

  return (
    <Space orientation="vertical" size={16} className="full-width">
      <Card className="workflow-card">
        <Steps
          current={0}
          items={[
            { title: '选择文件', content: '上传到本机' },
            { title: '切块设置', content: '逐文件设置并预览' },
            { title: '导入构建', content: '解析、切块、向量化' },
            { title: '检查结果', content: '分块管理与检索测试' },
          ]}
          responsive
        />
      </Card>
      <Dragger
        multiple
        accept={acceptAttribute}
        beforeUpload={beforeUpload}
        showUploadList={false}
        className="knowledge-uploader"
      >
        <p className="ant-upload-drag-icon"><InboxOutlined /></p>
        <p className="ant-upload-text">选择文件或将文件拖到此处</p>
        <p className="ant-upload-hint">
          支持 {uploadHint}
        </p>
      </Dragger>
      <Alert
        showIcon
        type="info"
        title="文件会保存到本机，管理员手动构建后才能检索"
        description="构建时会把时间、版本、主体、负责人、可见范围、关键词和可能的问题记成每个片段的标签。需要先配置一个对话模型。旧版 .doc、.ppt、.xls 请先另存为 .docx、.pptx、.xlsx 或 .csv。"
      />
      <Space wrap>
      <Button
        icon={<ImportOutlined />}
        aria-label="导入向导"
        disabled={!knowledgeBase.documents.length || isBuilding}
        onClick={() =>
          setWizardDocuments(
            knowledgeBase.documents.filter((document) => document.status === 'uploaded' || document.status === 'failed'),
          )
        }
      >
        导入向导
      </Button>
      <Button
        type="primary"
        icon={<SaveOutlined />}
        aria-label={rebuild ? '重新构建' : '开始构建'}
        disabled={!knowledgeBase.documents.length || isBuilding}
        loading={isBuilding}
        onClick={() => {
          void buildKnowledgeBase(knowledgeBaseId, rebuild)
            .then(() => messageApi.success(rebuild ? '已开始重新构建' : '已开始构建'))
            .catch((error: unknown) => {
              messageApi.error(error instanceof ApiError ? error.message : '构建失败');
            });
        }}
      >
        {isBuilding ? '正在构建' : rebuild ? '重新构建' : '开始构建'}
      </Button>
      </Space>
      <Card className="content-card" title={`文件列表（${knowledgeBase.documents.length}）`}>
        <Table<DocumentMetadata>
          rowKey="id"
          columns={columns}
          dataSource={knowledgeBase.documents}
          pagination={false}
          scroll={{ x: 980 }}
          locale={{ emptyText: <Empty description="尚未选择文件" image={Empty.PRESENTED_IMAGE_SIMPLE} /> }}
        />
      </Card>
      <ImportWizard
        open={wizardDocuments !== null}
        knowledgeBase={knowledgeBase}
        documents={wizardDocuments ?? []}
        onClose={() => setWizardDocuments(null)}
        onRefresh={refresh}
      />
      <Modal
        title={metadataDocument ? `${metadataDocument.name} 的元数据` : '元数据'}
        width={640}
        open={metadataDocument !== null}
        onCancel={() => setMetadataDocument(null)}
        footer={null}
        destroyOnHidden
      >
        {metadataDocument?.metadata ? <MetadataView metadata={metadataDocument.metadata} /> : null}
      </Modal>
    </Space>
  );
}

/** 「知识片段」页：默认按文件管理每个分块，也可以切到「标签总览」按列看元数据。 */
function ChunksPanel({ knowledgeBaseId }: { knowledgeBaseId: string }) {
  const { data, refresh } = useAppState();
  const knowledgeBase = data.knowledgeBases.find((item) => item.id === knowledgeBaseId)!;
  const [view, setView] = useState<'manage' | 'overview'>('manage');
  return (
    <Space orientation="vertical" size={16} className="full-width">
      <Segmented
        value={view}
        onChange={setView}
        options={[
          { value: 'manage', label: '按文件管理' },
          { value: 'overview', label: '标签总览' },
        ]}
      />
      {view === 'manage' ? (
        <ChunkManager knowledgeBase={knowledgeBase} onChanged={refresh} />
      ) : (
        <ChunkOverview knowledgeBaseId={knowledgeBaseId} />
      )}
    </Space>
  );
}

function ChunkOverview({ knowledgeBaseId }: { knowledgeBaseId: string }) {
  const [rows, setRows] = useState<KnowledgeChunkRow[]>([]);
  const [total, setTotal] = useState(0);

  useEffect(() => {
    let active = true;
    void api<{ total: number; items: KnowledgeChunkRow[] }>(`/knowledge-bases/${knowledgeBaseId}/chunks`)
      .then((result) => {
        if (!active) {
          return;
        }
        setRows(result.items);
        setTotal(result.total);
      })
      .catch(() => {
        if (active) {
          setRows([]);
          setTotal(0);
        }
      });
    return () => {
      active = false;
    };
  }, [knowledgeBaseId]);

  return (
    <Space orientation="vertical" size={16} className="full-width">
      <Alert
        showIcon
        type="info"
        title="每个标签单独一列"
        description="时间、版本、主体、负责人、可见范围、关键词和可能的问题各占一列。不想看的列可以点掉，选择会留在这台电脑上。修改分块设置后，需要重新构建才会更新。"
      />
      <Card title={`知识片段（${total}）`} className="content-card">
        <ChunkColumnTable rows={rows} />
      </Card>
    </Space>
  );
}

function SettingsPanel({ knowledgeBaseId }: { knowledgeBaseId: string }) {
  const { data, updateKnowledgeBase } = useAppState();
  const { message: messageApi } = App.useApp();
  const [form] = Form.useForm<SettingsFormValues>();
  const knowledgeBase = data.knowledgeBases.find((item) => item.id === knowledgeBaseId)!;
  const embeddingModels = data.models.filter((model) => model.capability === 'embedding');
  const rerankModels = data.models.filter((model) => model.capability === 'rerank');
  const rerankEnabled = Form.useWatch(['settings', 'rerankEnabled'], form);
  const chunkMethod = Form.useWatch(['settings', 'chunkMethod'], form);

  useEffect(() => {
    form.setFieldsValue({
      name: knowledgeBase.name,
      description: knowledgeBase.description,
      type: knowledgeBase.type,
      color: knowledgeBase.color,
      settings: knowledgeBase.settings,
    });
  }, [form, knowledgeBase]);

  const saveSettings = async (values: SettingsFormValues) => {
    if (values.settings.chunkOverlap >= values.settings.chunkSize) {
      messageApi.error('分块重叠长度必须小于分块大小');
      return;
    }
    try {
      await updateKnowledgeBase(knowledgeBaseId, {
        ...values,
        name: values.name.trim(),
        description: values.description.trim(),
      });
      messageApi.success('知识库配置已保存');
    } catch (error) {
      messageApi.error(error instanceof ApiError ? error.message : '保存失败');
    }
  };

  return (
    <Row gutter={[16, 16]}>
      <Col xs={24} xl={16}>
        <Card title="知识库配置" className="content-card">
          <Form<SettingsFormValues>
            form={form}
            layout="vertical"
            onFinish={saveSettings}
            requiredMark="optional"
          >
            <Form.Item
              name="name"
              label="知识库名称"
              rules={[{ required: true, whitespace: true, message: '请填写知识库名称' }]}
            >
              <Input />
            </Form.Item>
            <Form.Item name="description" label="知识库说明">
              <Input.TextArea rows={3} maxLength={200} showCount />
            </Form.Item>
            <Row gutter={16}>
              <Col xs={24} md={12}>
                <Form.Item name="type" label="知识库类型">
                  <Select
                    aria-label="知识库类型"
                    options={(Object.keys(knowledgeBaseTypeLabels) as KnowledgeBaseType[]).map((value) => ({
                      value,
                      label: knowledgeBaseTypeLabels[value],
                    }))}
                  />
                </Form.Item>
              </Col>
              <Col xs={24} md={12}>
                <Form.Item name="color" label="代表色">
                  <ColorChoice />
                </Form.Item>
              </Col>
            </Row>
            <Typography.Title level={5}>文档解析</Typography.Title>
            <div className="form-switch-grid">
              <Form.Item name={['settings', 'ocrEnabled']} label="扫描页 OCR" valuePropName="checked">
                <Switch checkedChildren="启用" unCheckedChildren="关闭" />
              </Form.Item>
              <Form.Item name={['settings', 'tableRecognition']} label="表格结构识别" valuePropName="checked">
                <Switch checkedChildren="启用" unCheckedChildren="关闭" />
              </Form.Item>
              <Form.Item name={['settings', 'imageTextRecognition']} label="图片文字识别" valuePropName="checked">
                <Switch checkedChildren="启用" unCheckedChildren="关闭" />
              </Form.Item>
            </div>
            <Typography.Title level={5}>分块与检索</Typography.Title>
            {knowledgeBase.embeddingLocked ? (
              <Alert
                showIcon
                type="warning"
                title="Embedding 模型已锁定"
                description="已有构建结果。要更换向量模型，请先移除全部文件。"
                className="form-alert"
              />
            ) : (
              <Alert
                showIcon
                type="info"
                title="修改分块后需要重新构建"
                className="form-alert"
              />
            )}
            {!embeddingModels.length ? (
              <Alert
                showIcon
                type="warning"
                title="管理员配置 Embedding 模型后才能构建索引"
                className="form-alert"
              />
            ) : null}
            <Form.Item name={['settings', 'embeddingModelId']} label="Embedding 模型">
              <Select
                allowClear
                placeholder={embeddingModels.length ? '选择生成向量的模型' : '等待管理员配置'}
                disabled={!embeddingModels.length || knowledgeBase.embeddingLocked}
                options={embeddingModels.map((model) => ({
                  value: model.id,
                  label: model.displayName,
                }))}
              />
            </Form.Item>
            <Form.Item
              name={['settings', 'chunkMethod']}
              label="切分方式"
              extra={chunkMethod ? chunkMethodHints[chunkMethod as ChunkMethod] : undefined}
              rules={[{ required: true, message: '请选择切分方式' }]}
            >
              <Select
                options={(Object.keys(chunkMethodLabels) as ChunkMethod[]).map((value) => ({
                  value,
                  label: chunkMethodLabels[value],
                }))}
              />
            </Form.Item>
            {chunkMethod === 'table_row' ? (
              <Row gutter={16}>
                <Col xs={24} md={12}>
                  <Form.Item
                    name={['settings', 'rowsPerChunk']}
                    label="每块行数"
                    rules={[{ required: true, message: '请填写每块行数' }]}
                  >
                    <InputNumber min={1} max={50} className="full-width" />
                  </Form.Item>
                </Col>
                <Col xs={24} md={12}>
                  <Form.Item name={['settings', 'headerAsContext']} label="每块带上列名" valuePropName="checked">
                    <Switch checkedChildren="带上" unCheckedChildren="不带" />
                  </Form.Item>
                </Col>
              </Row>
            ) : null}
            <Row gutter={16} style={chunkMethod === 'table_row' ? { display: 'none' } : undefined}>
              <Col xs={24} md={chunkMethod === 'parent_child' ? 8 : 12}>
                <Form.Item
                  name={['settings', 'chunkSize']}
                  label={chunkMethod === 'parent_child' ? '父块大小（Token）' : '分块大小（Token）'}
                  rules={[{ required: true, message: '请填写分块大小' }]}
                >
                  <InputNumber min={100} max={4000} step={50} className="full-width" />
                </Form.Item>
              </Col>
              {chunkMethod === 'parent_child' ? (
                <Col xs={24} md={8}>
                  <Form.Item
                    name={['settings', 'childChunkSize']}
                    label="子块大小（Token）"
                    dependencies={[['settings', 'chunkSize']]}
                    rules={[
                      { required: true, message: '请填写子块大小' },
                      ({ getFieldValue }) => ({
                        validator: (_, value: number | undefined) => {
                          const chunkSize = getFieldValue(['settings', 'chunkSize']) as number | undefined;
                          return value !== undefined && chunkSize !== undefined && value >= chunkSize
                            ? Promise.reject(new Error('子块大小必须小于父块大小'))
                            : Promise.resolve();
                        },
                      }),
                    ]}
                  >
                    <InputNumber min={50} max={2000} step={10} className="full-width" />
                  </Form.Item>
                </Col>
              ) : null}
              <Col xs={24} md={chunkMethod === 'parent_child' ? 8 : 12}>
                <Form.Item
                  name={['settings', 'chunkOverlap']}
                  label="重叠长度（Token）"
                  dependencies={[['settings', 'chunkSize']]}
                  rules={[
                    { required: true, message: '请填写重叠长度' },
                    ({ getFieldValue }) => ({
                      validator: (_, value: number | undefined) => {
                        const chunkSize = getFieldValue(['settings', 'chunkSize']) as number | undefined;
                        return value !== undefined && chunkSize !== undefined && value >= chunkSize
                          ? Promise.reject(new Error('重叠长度必须小于分块大小'))
                          : Promise.resolve();
                      },
                    }),
                  ]}
                >
                  <InputNumber min={0} max={1000} step={10} className="full-width" />
                </Form.Item>
              </Col>
            </Row>
            <Form.Item
              name={['settings', 'retrievalMode']}
              label="默认检索方式"
              rules={[{ required: true, message: '请选择默认检索方式' }]}
            >
              <Select
                options={[
                  { value: 'hybrid', label: '混合检索' },
                  { value: 'semantic', label: '语义检索' },
                  { value: 'keyword', label: '关键词检索' },
                ]}
              />
            </Form.Item>
            <Row gutter={16}>
              <Col xs={24} md={8}>
                <Form.Item
                  name={['settings', 'retrievalCount']}
                  label="候选片段数量"
                  rules={[{ required: true, message: '请填写候选片段数量' }]}
                >
                  <InputNumber min={1} max={100} className="full-width" />
                </Form.Item>
              </Col>
              <Col xs={24} md={8}>
                <Form.Item
                  name={['settings', 'scoreThreshold']}
                  label="最低相关度"
                  rules={[{ required: true, message: '请填写最低相关度' }]}
                >
                  <InputNumber min={0} max={1} step={0.05} className="full-width" />
                </Form.Item>
              </Col>
              <Col xs={24} md={8}>
                <Form.Item
                  name={['settings', 'maxContextTokens']}
                  label="引用 Token 上限"
                  rules={[{ required: true, message: '请填写引用 Token 上限' }]}
                >
                  <InputNumber min={256} max={100000} step={256} className="full-width" />
                </Form.Item>
              </Col>
            </Row>
            <div className="form-switch-grid">
              <Form.Item name={['settings', 'queryOptimization']} label="问题优化" valuePropName="checked">
                <Switch checkedChildren="启用" unCheckedChildren="关闭" />
              </Form.Item>
              <Form.Item name={['settings', 'rerankEnabled']} label="结果重排" valuePropName="checked">
                <Switch checkedChildren="启用" unCheckedChildren="关闭" />
              </Form.Item>
            </div>
            <Form.Item name={['settings', 'rerankModelId']} label="Rerank 模型">
              <Select
                allowClear
                placeholder={rerankModels.length ? '选择结果重排模型' : '等待管理员配置'}
                disabled={!rerankEnabled || !rerankModels.length}
                options={rerankModels.map((model) => ({
                  value: model.id,
                  label: model.displayName,
                }))}
              />
            </Form.Item>
            <Button
              type="primary"
              htmlType="submit"
              icon={<SaveOutlined />}
              aria-label="保存配置"
            >
              保存配置
            </Button>
          </Form>
        </Card>
      </Col>
      <Col xs={24} xl={8}>
        <Card title="配置说明" className="content-card">
          <Space orientation="vertical" size={16}>
            <div>
              <Typography.Text strong>切分方式</Typography.Text>
              <Typography.Paragraph type="secondary">
                固定长度按窗口切开，递归照顾句子边界，父子用小块检索、大块回答，语义按句子相似度分组；按标题、按页、表格按行会尊重文档自己的结构。每个文件也可以在「文件」页的导入向导里单独设置。
              </Typography.Paragraph>
            </div>
            <div>
              <Typography.Text strong>混合检索</Typography.Text>
              <Typography.Paragraph type="secondary">
                同时使用语义和关键词召回。
              </Typography.Paragraph>
            </div>
            <div>
              <Typography.Text strong>结果重排</Typography.Text>
              <Typography.Paragraph type="secondary">
                重新计算候选片段与问题的相关程度。
              </Typography.Paragraph>
            </div>
          </Space>
        </Card>
      </Col>
    </Row>
  );
}

export default function KnowledgeBaseDetailPage() {
  const { knowledgeBaseId } = useParams();
  const { data } = useAppState();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const knowledgeBase = data.knowledgeBases.find((item) => item.id === knowledgeBaseId);

  if (!knowledgeBaseId || !knowledgeBase) {
    return (
      <div className="state-page">
        <Empty
          description={
            <Space orientation="vertical" size={4}>
              <Typography.Text strong>知识库不存在</Typography.Text>
              <Typography.Text type="secondary">该记录可能已被移除。</Typography.Text>
            </Space>
          }
        >
          <Button type="primary" onClick={() => navigate('/knowledge-bases')}>返回知识库</Button>
        </Empty>
      </div>
    );
  }

  const tabKey = searchParams.get('tab') ?? 'documents';
  const tabItems: TabsProps['items'] = [
    {
      key: 'documents',
      label: <Space><CloudUploadOutlined aria-hidden="true" />文件</Space>,
      children: <DocumentsPanel knowledgeBaseId={knowledgeBaseId} />,
    },
    {
      key: 'chunks',
      label: <Space><FileTextOutlined aria-hidden="true" />知识片段</Space>,
      children: <ChunksPanel knowledgeBaseId={knowledgeBaseId} />,
    },
    {
      key: 'retrieval',
      label: <Space><FileSearchOutlined aria-hidden="true" />检索测试</Space>,
      children: (
        <RetrievalTester
          knowledgeBaseId={knowledgeBaseId}
          settings={knowledgeBase.settings}
          canSearch={knowledgeBase.documents.some((document) => document.status === 'ready')}
        />
      ),
    },
    {
      key: 'settings',
      label: <Space><SettingOutlined aria-hidden="true" />知识库设置</Space>,
      children: <SettingsPanel knowledgeBaseId={knowledgeBaseId} />,
    },
    {
      key: 'members',
      label: <Space><TeamOutlined aria-hidden="true" />协作者</Space>,
      children: <KnowledgeBaseMembers knowledgeBaseId={knowledgeBaseId} />,
    },
  ];

  return (
    <PageFrame
      title={knowledgeBase.name}
      description={knowledgeBase.description || '管理文件、知识片段和检索配置。'}
      actions={
        <Link to="/knowledge-bases">
          <Button icon={<ArrowLeftOutlined />}>返回列表</Button>
        </Link>
      }
    >
      {searchParams.get('gap') ? (
        <Alert
          showIcon
          type="info"
          className="page-alert"
          title={`你想补充的问题：「${searchParams.get('gap')}」`}
          description="这个问题大家反复在问，但现在的资料答不上来。请在「文件」里上传包含答案的文档，传完后到「检索测试」里搜一下这句话，确认能搜到。"
        />
      ) : null}
      {knowledgeBase.myPerm === 'read' ? (
        <Alert showIcon type="info" className="page-alert" title="你对这个知识库只有「只读」权限：可以查看文件和片段、做检索测试，但不能修改。" />
      ) : null}
      <div className="detail-status-row">
        <Tag color={knowledgeBase.status === 'ready' ? 'green' : knowledgeBase.status === 'failed' ? 'red' : 'gold'}>
          {knowledgeBaseStatusLabels[knowledgeBase.status]}
        </Tag>
        <Tag color={knowledgeBase.color}>{knowledgeBase.typeLabel}</Tag>
        <Typography.Text type="secondary">
          {knowledgeBase.documents.length} 个文件 · {knowledgeBase.documents.reduce((total, document) => total + document.chunkCount, 0)} 个知识片段
        </Typography.Text>
      </div>
      <Card className="tab-card">
        <Tabs
          activeKey={tabItems.some((item) => item.key === tabKey) ? tabKey : 'documents'}
          onChange={(key) => {
            const next: Record<string, string> = key === 'documents' ? {} : { tab: key };
            const gap = searchParams.get('gap');
            setSearchParams(gap ? { ...next, gap } : next);
          }}
          items={tabItems}
        />
      </Card>
    </PageFrame>
  );
}
