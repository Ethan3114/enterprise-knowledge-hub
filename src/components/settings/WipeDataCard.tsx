import { useState } from 'react';
import { App, Button, Input } from 'antd';
import { ApiError } from '../../api';
import { useAppState } from '../../state/AppState';

/** 必须原样输入这几个字，按钮才会亮。避免误点一下就把全站清掉。 */
const CONFIRM_PHRASE = '清空数据';

/**
 * 设置页最底下的清空卡片。不跟四个标签走，也不放在头像菜单里。
 * 只有管理员看得到；执行的是已有的 DELETE /api/workspace?confirm=true。
 */
export default function WipeDataCard() {
  const { data, resetWorkspace } = useAppState();
  const { message: messageApi } = App.useApp();
  const [phrase, setPhrase] = useState('');
  const [busy, setBusy] = useState(false);
  const armed = phrase.trim() === CONFIRM_PHRASE;

  if (data.role !== 'admin') {
    return null;
  }

  const run = async () => {
    if (phrase.trim() !== CONFIRM_PHRASE || busy) {
      return;
    }
    setBusy(true);
    try {
      await resetWorkspace();
      setPhrase('');
      window.dispatchEvent(new Event('hub:audit-changed'));
      messageApi.success('已清空业务数据');
    } catch (error) {
      messageApi.error(error instanceof ApiError ? error.message : '清空失败');
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="wipe-card" aria-labelledby="wipe-data-title">
      <h3 id="wipe-data-title">清空数据</h3>
      <p>
        清掉的是知识库、模型、应用、对话和提问记录。还在的是账号、部门和审计日志。系统自带的示例应用会回来。密钥库里给模型服务商用的钥匙会跟着模型清掉，给工具用的钥匙还在。
      </p>
      <p>自建工具、人工单和站内通知也会一起清掉。</p>
      <div className="wipe-confirm">
        <Input
          aria-label="确认字样"
          autoComplete="off"
          placeholder="请输入清空数据"
          value={phrase}
          disabled={busy}
          onChange={(event) => setPhrase(event.target.value)}
        />
        <Button danger type="primary" disabled={!armed || busy} loading={busy} onClick={() => void run()}>
          清空数据
        </Button>
      </div>
      <p className="wipe-hint">输入「清空数据」后，按钮才会亮起。</p>
    </section>
  );
}
