import { Input, Select, Space } from 'antd';
import { sceneOptions } from '../../appDomain';

/** 应用的基本信息：名称、简介、业务场景、图标、颜色。简易应用 / Agent 放在「基本信息」卡片里，Chat Flow 放在弹窗里。 */
export interface AppMeta {
  name: string;
  description: string;
  scene: string;
  icon: string;
  color: string;
}

const iconOptions = [
  { value: 'article', label: '文章' },
  { value: 'report', label: '周报' },
  { value: 'qa', label: '问答' },
  { value: 'copy', label: '文案' },
  { value: 'minutes', label: '纪要' },
  { value: 'robot', label: '机器人' },
];

const colorOptions = ['#5e5ce6', '#007aff', '#34c759', '#ff9500', '#ff3b30', '#af52de'];

export default function BasicInfoFields({ meta, onChange }: { meta: AppMeta; onChange: (next: AppMeta) => void }) {
  return (
    <Space orientation="vertical" size={12} className="full-width">
      <Input
        value={meta.name}
        maxLength={40}
        placeholder="应用名称"
        aria-label="应用名称"
        onChange={(event) => onChange({ ...meta, name: event.target.value })}
      />
      <Input.TextArea
        value={meta.description}
        maxLength={200}
        autoSize={{ minRows: 2, maxRows: 4 }}
        placeholder="简介：一句话说明这个应用能做什么"
        aria-label="应用简介"
        onChange={(event) => onChange({ ...meta, description: event.target.value })}
      />
      <div className="editor-meta-row">
        <Select value={meta.scene} options={sceneOptions} onChange={(scene) => onChange({ ...meta, scene })} aria-label="业务场景" />
        <Select value={meta.icon} options={iconOptions} onChange={(icon) => onChange({ ...meta, icon })} aria-label="图标" />
        <div className="editor-colors" role="radiogroup" aria-label="颜色">
          {colorOptions.map((color) => (
            <button
              key={color}
              type="button"
              role="radio"
              aria-checked={meta.color === color}
              aria-label={`颜色 ${color}`}
              className={meta.color === color ? 'editor-color editor-color-active' : 'editor-color'}
              style={{ background: color }}
              onClick={() => onChange({ ...meta, color })}
            />
          ))}
        </div>
      </div>
    </Space>
  );
}
