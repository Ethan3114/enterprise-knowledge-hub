import { Card, Tag, Typography } from 'antd';
import { roleLabels, roleSchema } from '../../domain';
import { roleDescriptions } from '../../enterprise';

/** 角色与权限：用白话讲清楚四种角色各自能做什么（这里只读，角色在「成员」里分配）。 */
export default function RolesPanel() {
  return (
    <div className="role-explain-grid">
      {roleSchema.options.map((role) => (
        <Card key={role} title={roleLabels[role]} size="small">
          <Typography.Paragraph type="secondary">{roleDescriptions[role].summary}</Typography.Paragraph>
          <div className="app-card-tags">
            {roleDescriptions[role].can.map((item) => (
              <Tag key={item}>{item}</Tag>
            ))}
          </div>
        </Card>
      ))}
    </div>
  );
}
