/** 左侧节点库：按分类分组，可搜索；拖到画布上，或点一下直接添加。 */

import { useMemo, useState } from 'react';
import { SearchOutlined } from '@ant-design/icons';
import { Empty, Input, Tooltip, Typography } from 'antd';
import type { NodeType } from './flowTypes';
import { categoryOrder, nodeCatalog } from './nodeCatalog';

export const DRAG_TYPE = 'application/zhishu-flow-node';

interface Props {
  /** 流程里已经有「开始」时，开始节点不能再加 */
  hasStart: boolean;
  onAdd: (type: NodeType) => void;
}

export default function NodeLibrary({ hasStart, onAdd }: Props) {
  const [keyword, setKeyword] = useState('');
  const groups = useMemo(() => {
    const text = keyword.trim();
    return categoryOrder
      .map((category) => ({
        ...category,
        items: nodeCatalog.filter(
          (item) => item.category === category.key && (!text || item.label.includes(text) || item.description.includes(text)),
        ),
      }))
      .filter((group) => group.items.length);
  }, [keyword]);

  return (
    <aside className="flow-library" aria-label="节点库">
      <Input
        allowClear
        size="small"
        prefix={<SearchOutlined />}
        placeholder="搜索节点"
        aria-label="搜索节点"
        value={keyword}
        onChange={(event) => setKeyword(event.target.value)}
      />
      <Typography.Text type="secondary" className="small-text flow-library-tip">拖到画布，或点一下直接添加</Typography.Text>
      <div className="flow-library-scroll">
        {groups.length ? groups.map((group) => (
          <section key={group.key}>
            <div className="flow-library-group">{group.label}</div>
            {group.items.map((item) => {
              const disabled = item.singleton && hasStart;
              return (
                <Tooltip key={item.type} placement="right" title={disabled ? '流程里已经有「开始」了' : item.description}>
                  <button
                    type="button"
                    className={disabled ? 'flow-library-item flow-library-item-disabled' : 'flow-library-item'}
                    draggable={!disabled}
                    disabled={disabled}
                    data-testid={`library-${item.type}`}
                    onDragStart={(event) => {
                      event.dataTransfer.setData(DRAG_TYPE, item.type);
                      event.dataTransfer.effectAllowed = 'move';
                    }}
                    onClick={() => onAdd(item.type)}
                  >
                    <span className="flow-node-icon flow-library-icon" style={{ background: item.color }}>{item.icon}</span>
                    <span>{item.label}</span>
                  </button>
                </Tooltip>
              );
            })}
          </section>
        )) : <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="没有找到这样的节点" />}
      </div>
    </aside>
  );
}
