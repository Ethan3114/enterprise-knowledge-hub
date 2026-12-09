import type { ReactNode } from 'react';
import { Space, Typography } from 'antd';

interface PageFrameProps {
  title: string;
  description: string;
  /** 紧挨着标题的次要操作，例如看板上的「每一次提问」。右上角的 actions 另管。 */
  titleExtra?: ReactNode;
  actions?: ReactNode;
  children: ReactNode;
}

export default function PageFrame({
  title,
  description,
  titleExtra,
  actions,
  children,
}: PageFrameProps) {
  return (
    <main className="page-frame">
      <header className="page-heading">
        <Space orientation="vertical" size={4}>
          <div className="page-title-line">
            <Typography.Title level={2}>{title}</Typography.Title>
            {titleExtra}
          </div>
          <Typography.Text type="secondary">{description}</Typography.Text>
        </Space>
        {actions ? <div className="page-actions">{actions}</div> : null}
      </header>
      {children}
    </main>
  );
}

