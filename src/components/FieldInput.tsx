import { Checkbox, Input, Select } from 'antd';
import type { FormField } from '../appDomain';

/** 多选的值在表单里用「、」连成一段文字，和后端约定一致。 */
const MULTI_SEPARATOR = '、';

/** 表单里的一个输入控件：按字段类型显示单行、多行、下拉或多选。应用对话和 Chat Flow 的填表卡片共用。 */
export default function FieldInput({ field, value, onChange }: { field: FormField; value: string; onChange: (value: string) => void }) {
  if (field.type === 'textarea') {
    return (
      <Input.TextArea
        value={value}
        placeholder={field.placeholder}
        aria-label={field.label}
        autoSize={{ minRows: 3, maxRows: 8 }}
        onChange={(event) => onChange(event.target.value)}
      />
    );
  }
  if (field.type === 'select') {
    return (
      <Select
        value={value || undefined}
        allowClear
        placeholder={field.placeholder || '请选择'}
        aria-label={field.label}
        options={field.options.map((option) => ({ value: option, label: option }))}
        onChange={(next) => onChange(next ?? '')}
      />
    );
  }
  if (field.type === 'multiselect') {
    const selected = value ? value.split(MULTI_SEPARATOR) : [];
    return (
      <Checkbox.Group
        value={selected}
        options={field.options}
        onChange={(next) => onChange(next.join(MULTI_SEPARATOR))}
      />
    );
  }
  return (
    <Input value={value} placeholder={field.placeholder} aria-label={field.label} onChange={(event) => onChange(event.target.value)} />
  );
}
