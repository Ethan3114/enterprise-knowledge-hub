import { Checkbox, InputNumber, Select, Space, Switch, Tag, Typography } from 'antd';
import {
  chunkMethodHints,
  chunkMethodLabels,
  type ChunkConfig,
  type ChunkMethod,
  type FullChunkConfig,
} from '../../domain';
import { recommendedMethod } from './chunkConfigUtils';

interface Props {
  fileName: string;
  /** 这个文件改过的几项；null 表示完全沿用知识库默认 */
  override: ChunkConfig | null;
  /** 知识库默认设置，也是「改一项」时其他项的起点 */
  defaults: FullChunkConfig;
  onChange: (override: ChunkConfig | null) => void;
}

const methodOptions = (Object.keys(chunkMethodLabels) as ChunkMethod[]).map((value) => ({
  value,
  label: chunkMethodLabels[value],
}));

/** 单个文件的切块设置：默认沿用知识库，取消勾选后可以逐项修改。 */
export default function ChunkSettingsEditor({ fileName, override, defaults, onChange }: Props) {
  const useDefaults = override === null;
  const current: FullChunkConfig = { ...defaults, ...(override ?? {}) };
  const recommended = recommendedMethod(fileName);

  /** 改一项：把当前完整设置写进 override，再覆盖这一项 */
  const patch = (changes: ChunkConfig) => onChange({ ...current, ...changes });

  return (
    <Space orientation="vertical" size={14} className="full-width">
      <Checkbox
        checked={useDefaults}
        onChange={(event) => onChange(event.target.checked ? null : { ...current })}
      >
        沿用知识库默认设置（{chunkMethodLabels[defaults.method]}）
      </Checkbox>
      {recommended && recommended !== current.method ? (
        <Typography.Text type="secondary" className="small-text">
          这类文件推荐用
          <Tag
            color="purple"
            className="clickable-tag"
            onClick={() => patch({ method: recommended })}
          >
            {chunkMethodLabels[recommended]}
          </Tag>
          点一下就能切换。
        </Typography.Text>
      ) : null}
      <div className="chunk-editor-grid">
        <label>
          <span className="field-label">切分方式</span>
          <Select
            aria-label="本文件切分方式"
            value={current.method}
            disabled={useDefaults}
            options={methodOptions}
            onChange={(method: ChunkMethod) => patch({ method })}
            className="full-width"
          />
        </label>
        {current.method === 'table_row' ? (
          <>
            <label>
              <span className="field-label">每块行数</span>
              <InputNumber
                aria-label="每块行数"
                min={1}
                max={50}
                value={current.rowsPerChunk}
                disabled={useDefaults}
                onChange={(value) => value !== null && patch({ rowsPerChunk: value })}
                className="full-width"
              />
            </label>
            <label>
              <span className="field-label">每块带上列名</span>
              <Switch
                aria-label="每块带上列名"
                checked={current.headerAsContext}
                disabled={useDefaults}
                onChange={(checked) => patch({ headerAsContext: checked })}
              />
            </label>
          </>
        ) : null}
        {current.method !== 'table_row' ? (
          <label>
            <span className="field-label">
              {current.method === 'parent_child'
                ? '父块大小（Token）'
                : current.method === 'page' || current.method === 'heading'
                  ? '单块上限（Token）'
                  : '分块大小（Token）'}
            </span>
            <InputNumber
              aria-label="本文件分块大小"
              min={100}
              max={4000}
              step={50}
              value={current.chunkSize}
              disabled={useDefaults}
              onChange={(value) => value !== null && patch({ chunkSize: value })}
              className="full-width"
            />
          </label>
        ) : null}
        {current.method === 'parent_child' ? (
          <label>
            <span className="field-label">子块大小（Token）</span>
            <InputNumber
              aria-label="本文件子块大小"
              min={50}
              max={2000}
              step={10}
              value={current.childChunkSize}
              disabled={useDefaults}
              onChange={(value) => value !== null && patch({ childChunkSize: value })}
              className="full-width"
            />
          </label>
        ) : null}
        {current.method !== 'table_row' && current.method !== 'semantic' ? (
          <label>
            <span className="field-label">重叠长度（Token）</span>
            <InputNumber
              aria-label="本文件重叠长度"
              min={0}
              max={1000}
              step={10}
              value={current.chunkOverlap}
              disabled={useDefaults}
              onChange={(value) => value !== null && patch({ chunkOverlap: value })}
              className="full-width"
            />
          </label>
        ) : null}
      </div>
      <Typography.Text type="secondary" className="small-text">
        {chunkMethodHints[current.method]}
      </Typography.Text>
    </Space>
  );
}
