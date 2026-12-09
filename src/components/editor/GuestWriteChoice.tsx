import { Radio, Typography } from 'antd';
import { writeToolsOptions, type WriteToolsPolicy } from '../../opsDomain';

/** 访客能不能执行会改数据的操作。只有两档，默认是不允许。 */
export default function GuestWriteChoice({
  value,
  onChange,
}: {
  value?: WriteToolsPolicy;
  onChange?: (value: WriteToolsPolicy) => void;
}) {
  return (
    <div>
      <div className="guest-field-label">访客改数据</div>
      <Radio.Group
        aria-label="访客改数据"
        value={value ?? 'off'}
        onChange={(event) => onChange?.(event.target.value as WriteToolsPolicy)}
      >
        {writeToolsOptions.map((option) => (
          <Radio key={option.value} value={option.value}>
            {option.label}
          </Radio>
        ))}
      </Radio.Group>
      <Typography.Paragraph type="secondary" className="small-text" style={{ margin: '6px 0 0' }}>
        默认不允许。另一档是每次执行会改数据的操作前，都要访客自己点确认。
      </Typography.Paragraph>
    </div>
  );
}
