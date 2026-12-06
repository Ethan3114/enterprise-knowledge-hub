import {
  BookOutlined,
  CalendarOutlined,
  FileTextOutlined,
  FormOutlined,
  NotificationOutlined,
  RobotOutlined,
} from '@ant-design/icons';
import type { ComponentType } from 'react';

/** 应用图标名（后端保存的是名字）对应的 antd 图标 */
const icons: Record<string, ComponentType> = {
  article: FileTextOutlined,
  report: CalendarOutlined,
  qa: BookOutlined,
  copy: NotificationOutlined,
  minutes: FormOutlined,
  robot: RobotOutlined,
};

interface AppIconProps {
  icon: string;
  color: string;
  size?: number;
}

/** 彩色圆角方块 + 图标，用在应用卡片、编排页顶部、使用页侧栏 */
export default function AppIcon({ icon, color, size = 42 }: AppIconProps) {
  const Icon = icons[icon] ?? RobotOutlined;
  return (
    <span
      className="app-icon"
      style={{ width: size, height: size, background: color, fontSize: Math.round(size * 0.46) }}
      aria-hidden="true"
    >
      <Icon />
    </span>
  );
}
