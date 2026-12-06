import { useState } from 'react';
import { Alert, App, Button, Input, Modal, Typography } from 'antd';
import { ApiError, api } from '../../api';
import type { OpenApiDraft } from '../../toolsDomain';

interface OpenApiImportModalProps {
  onClose: () => void;
  /** 选好一个接口后，交给「新建 HTTP 工具」弹窗继续补全 */
  onPick: (draft: OpenApiDraft) => void;
}

/** 从 OpenAPI（JSON）文档导入：粘贴接口文档，挑一个接口，自动生成工具草稿。 */
export default function OpenApiImportModal({ onClose, onPick }: OpenApiImportModalProps) {
  const { message: messageApi } = App.useApp();
  const [text, setText] = useState('');
  const [drafts, setDrafts] = useState<OpenApiDraft[]>([]);
  const [busy, setBusy] = useState(false);

  const parse = async () => {
    let spec: unknown;
    try {
      spec = JSON.parse(text);
    } catch {
      messageApi.error('这不是合法的 JSON。目前只支持 JSON 格式的 OpenAPI 文档');
      return;
    }
    setBusy(true);
    try {
      setDrafts(await api<OpenApiDraft[]>('/tools/openapi/preview', { method: 'POST', body: JSON.stringify({ spec }) }));
    } catch (error) {
      setDrafts([]);
      messageApi.error(error instanceof ApiError ? error.message : '解析失败');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal open title="从 OpenAPI 文档导入" footer={null} width={640} onCancel={onClose} destroyOnHidden>
      <Typography.Paragraph type="secondary">
        粘贴接口文档（OpenAPI 3，JSON 格式），挑一个接口，平台会自动帮你填好网址、方法和参数，之后还能修改。
      </Typography.Paragraph>
      <Input.TextArea
        value={text}
        onChange={(event) => setText(event.target.value)}
        autoSize={{ minRows: 6, maxRows: 12 }}
        className="mono-input"
        placeholder='{"openapi": "3.0.0", "servers": [...], "paths": {...}}'
        aria-label="OpenAPI 文档"
      />
      <div className="tool-import-actions">
        <Button type="primary" loading={busy} disabled={!text.trim()} onClick={() => void parse()}>解析接口</Button>
      </div>
      {drafts.length ? (
        <div className="tool-import-list" role="list" aria-label="可导入的接口">
          {drafts.map((draft) => (
            <button key={`${draft.method}-${draft.url}`} type="button" role="listitem" className="tool-import-item" onClick={() => onPick(draft)}>
              <strong>{draft.name}</strong>
              <span>{draft.method} {draft.url}</span>
            </button>
          ))}
        </div>
      ) : null}
      {drafts.length ? <Alert showIcon type="info" title="点击接口即可导入；鉴权密钥需要在下一步自己选。" /> : null}
    </Modal>
  );
}
