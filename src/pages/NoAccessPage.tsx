import { LockOutlined } from '@ant-design/icons';
import { Button, Result } from 'antd';
import { useNavigate } from 'react-router-dom';

export default function NoAccessPage() {
  const navigate = useNavigate();
  return (
    <div className="state-page">
      <Result
        status="403"
        icon={<LockOutlined className="state-icon" />}
        title="当前账号无法访问此页面"
        subTitle="如果需要这个功能，请联系平台管理员调整你的角色。"
        extra={
          <Button type="primary" onClick={() => navigate('/')}>
            回到首页
          </Button>
        }
      />
    </div>
  );
}
