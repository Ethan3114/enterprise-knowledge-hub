/**
 * Chat Flow 画布编辑器：搭建、保存、运行调试。
 *
 * 布局：左边节点库 | 中间画布（顶部是工具条）| 右边「流程检查」或选中节点的设置。
 * 数据：流程存在应用草稿的 draft.flow 里，这里不另存一份——每次修改都通过 onChange 交回页面，
 * 页面原有的「保存草稿 / 有未保存修改提示 / 发布」就直接可用。
 * 撤销重做：改动前把旧流程压进历史栈；连续输入同一个节点的文字会合并成一步。
 * 运行调试：点工具条的「运行调试」，右边换成调试面板；跑的是画布上当前的流程（不用先保存），节点按状态变色。
 */

import { useCallback, useEffect, useMemo, useRef, useState, type DragEvent } from 'react';
import {
  Background, BackgroundVariant, Controls, MarkerType, MiniMap, ReactFlow, ReactFlowProvider, useReactFlow,
  type Connection, type OnEdgesChange, type OnNodesChange,
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import {
  AlignLeftOutlined, ApartmentOutlined, BorderTopOutlined, CheckCircleFilled, ColumnWidthOutlined, ExpandOutlined,
  PlayCircleOutlined, RedoOutlined, SettingOutlined, UndoOutlined, VerticalAlignMiddleOutlined, WarningFilled,
} from '@ant-design/icons';
import { App, Button, Dropdown, Space, Tooltip } from 'antd';
import type { AppDraft } from '../appDomain';
import type { KnowledgeBase, ModelConfig } from '../domain';
import type { Tool } from '../toolsDomain';
import './flow.css';
import FlowNodeCard, { type FlowRFNode } from './FlowNodeCard';
import DebugPanel from './DebugPanel';
import FlowSettingsModal from './FlowSettingsModal';
import { nodeRunStates, useFlowRun } from './flowRun';
import NodeDebugModal from './NodeDebugModal';
import IssuePanel from './IssuePanel';
import NodeConfigPanel, { type NodePatch } from './NodeConfigPanel';
import NodeLibrary, { DRAG_TYPE } from './NodeLibrary';
import { alignNodes, autoLayout } from './flowLayout';
import { connectionProblem, duplicateNode, loopBackEdgeIds, removeNodes, updateNode } from './flowOps';
import type { FlowGraph, NodeType } from './flowTypes';
import { createNode, nodeMeta, shortId } from './nodeCatalog';
import { nodeSummary, type NameLookup } from './nodeSummary';
import { useFlowValidation } from './useFlowValidation';

const nodeTypes = { flow: FlowNodeCard };
const HISTORY_LIMIT = 60;
const COALESCE_MS = 1000;

interface Props {
  appId: string;
  draft: AppDraft;
  onChange: (next: AppDraft) => void;
  models: ModelConfig[];
  knowledgeBases: KnowledgeBase[];
  tools: Tool[];
}

function Editor({ appId, draft, onChange, models, knowledgeBases, tools }: Props) {
  const { message: messageApi } = App.useApp();
  const flow = draft.flow;
  const flowRef = useRef(flow);
  const draftRef = useRef(draft);
  flowRef.current = flow;
  draftRef.current = draft;
  const { screenToFlowPosition, fitView, setViewport, setCenter, getViewport, getNodes, getNodesBounds } = useReactFlow();
  const wrapper = useRef<HTMLDivElement>(null);

  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const selectedIdsRef = useRef<string[]>([]);
  selectedIdsRef.current = selectedIds;
  const [selectedEdge, setSelectedEdge] = useState<string | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [debugOpen, setDebugOpen] = useState(false);
  const [debugNodeId, setDebugNodeId] = useState<string | null>(null);
  const runner = useFlowRun(appId);
  const [recordsKey, setRecordsKey] = useState(0);
  // 回看一条已经结束的记录时，画布跟着那一次上色；这次还在跑或等填写时，画布仍跟着这次。
  const [reviewing, setReviewing] = useState(false);
  const canvasView = reviewing && runner.review && runner.view.status !== 'running' && runner.view.status !== 'waiting'
    ? runner.review
    : runner.view;
  const runStates = useMemo(() => nodeRunStates(canvasView), [canvasView]);
  // 撤销/重做栈放在 ref 里（避免在状态更新函数里做副作用），再用两个数字驱动按钮是否可点。
  const pastRef = useRef<FlowGraph[]>([]);
  const futureRef = useRef<FlowGraph[]>([]);
  const [historySize, setHistorySize] = useState({ past: 0, future: 0 });
  const syncHistory = () => setHistorySize({ past: pastRef.current.length, future: futureRef.current.length });
  const lastRecord = useRef<{ key: string; at: number }>({ key: '', at: 0 });
  const checking = useFlowValidation(appId, flow);

  // 运行时让画面跟着「正在跑」或「正在等你」的节点走，长流程不用手动拖。
  const activeNodeId = Object.entries(runStates).find(([, info]) => info.status === 'running' || info.status === 'waiting')?.[0];
  useEffect(() => {
    const node = activeNodeId ? flowRef.current.nodes.find((item) => item.id === activeNodeId) : undefined;
    if (node) {
      void setCenter(node.position.x + 130, node.position.y + 70, { zoom: Math.max(0.6, getViewport().zoom), duration: 350 });
    }
  }, [activeNodeId]);

  // 刷新页面后，如果上次调试停在「等你填写」，自动打开调试面板找回现场。
  useEffect(() => {
    void runner.restore().then((found) => found && setDebugOpen(true)).catch(() => undefined);
  }, [appId]);

  // 打开时的视角：能完整放下就整条显示；流程太长时保持看得清字的缩放（不低于 0.5），从「开始」节点那头看起。
  useEffect(() => {
    let tries = 0;
    const timer = window.setInterval(() => {
      tries += 1;
      const box = document.querySelector('.flow-canvas')?.getBoundingClientRect();
      const nodes = getNodes();
      const measured = nodes.length > 0 && nodes.every((node) => (node.measured?.width ?? 0) > 0);
      if (!measured && tries < 30) {
        return;
      }
      window.clearInterval(timer);
      if (!box || !measured) {
        return;
      }
      const bounds = getNodesBounds(nodes);
      const fit = Math.min((box.width * 0.92) / bounds.width, (box.height * 0.92) / bounds.height);
      const zoom = Math.min(1, Math.max(0.5, fit));
      const x = bounds.width * zoom > box.width * 0.92 ? 24 - bounds.x * zoom : (box.width - bounds.width * zoom) / 2 - bounds.x * zoom;
      const y = (box.height - bounds.height * zoom) / 2 - bounds.y * zoom;
      void setViewport({ x, y, zoom });
    }, 100);
    return () => window.clearInterval(timer);
  }, [appId]);

  /** 提交一次修改。record=true 会进入撤销历史；同一个 coalesce 键在 1 秒内连续修改合并成一步。 */
  const commit = useCallback(
    (next: FlowGraph, record = true, coalesce = '') => {
      if (record) {
        const now = Date.now();
        const merge = coalesce !== '' && lastRecord.current.key === coalesce && now - lastRecord.current.at < COALESCE_MS;
        if (!merge) {
          pastRef.current = [...pastRef.current.slice(-(HISTORY_LIMIT - 1)), flowRef.current];
        }
        futureRef.current = [];
        lastRecord.current = { key: coalesce, at: now };
        syncHistory();
      }
      onChange({ ...draftRef.current, flow: next });
    },
    [onChange],
  );

  const undo = useCallback(() => {
    const previous = pastRef.current[pastRef.current.length - 1];
    if (!previous) {
      return;
    }
    pastRef.current = pastRef.current.slice(0, -1);
    futureRef.current = [flowRef.current, ...futureRef.current];
    lastRecord.current = { key: '', at: 0 };
    syncHistory();
    onChange({ ...draftRef.current, flow: previous });
  }, [onChange]);

  const redo = useCallback(() => {
    const [next, ...rest] = futureRef.current;
    if (!next) {
      return;
    }
    futureRef.current = rest;
    pastRef.current = [...pastRef.current, flowRef.current];
    lastRecord.current = { key: '', at: 0 };
    syncHistory();
    onChange({ ...draftRef.current, flow: next });
  }, [onChange]);

  // Ctrl/⌘+Z 撤销，Ctrl/⌘+Shift+Z 或 Ctrl+Y 重做；在输入框里打字时不抢快捷键。
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (target && (['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName) || target.isContentEditable)) {
        return;
      }
      if (!(event.ctrlKey || event.metaKey)) {
        return;
      }
      const key = event.key.toLowerCase();
      if (key === 'z' && !event.shiftKey) {
        event.preventDefault();
        undo();
      } else if ((key === 'z' && event.shiftKey) || key === 'y') {
        event.preventDefault();
        redo();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [undo, redo]);

  const names: NameLookup = useMemo(
    () => ({
      knowledgeBases: Object.fromEntries(knowledgeBases.map((item) => [item.id, item.name])),
      models: Object.fromEntries(models.map((item) => [item.id, item.displayName])),
      tools: Object.fromEntries(tools.map((item) => [item.id, item.name])),
    }),
    [knowledgeBases, models, tools],
  );

  const issueCount = useMemo(() => {
    const counts: Record<string, number> = {};
    checking.issues.forEach((issue) => {
      if (issue.nodeId && issue.level === 'error') {
        counts[issue.nodeId] = (counts[issue.nodeId] ?? 0) + 1;
      }
    });
    return counts;
  }, [checking.issues]);
  const errorEdges = useMemo(() => new Set(checking.issues.filter((item) => item.edgeId && item.level === 'error').map((item) => item.edgeId as string)), [checking.issues]);
  const errorTotal = checking.issues.filter((item) => item.level === 'error').length;

  const rfNodes: FlowRFNode[] = useMemo(
    () =>
      flow.nodes.map((node) => ({
        id: node.id,
        type: 'flow' as const,
        position: node.position,
        selected: selectedIds.includes(node.id),
        deletable: node.type !== 'start',
        data: { node, issues: issueCount[node.id] ?? 0, summary: nodeSummary(node, names), run: runStates[node.id] },
      })),
    [flow.nodes, selectedIds, issueCount, names, runStates],
  );
  const loopBacks = useMemo(() => loopBackEdgeIds(flow), [flow]);
  const rfEdges = useMemo(
    () =>
      flow.edges.map((edge) => ({
        id: edge.id,
        source: edge.source,
        target: edge.target,
        sourceHandle: edge.sourceHandle,
        selected: edge.id === selectedEdge,
        markerEnd: { type: MarkerType.ArrowClosed },
        className: errorEdges.has(edge.id) ? 'flow-edge-error' : loopBacks.has(edge.id) ? 'flow-edge-loopback' : undefined,
        label: loopBacks.has(edge.id) ? '下一项' : undefined,
      })),
    [flow.edges, selectedEdge, errorEdges, loopBacks],
  );

  const onNodesChange: OnNodesChange<FlowRFNode> = useCallback(
    (changes) => {
      const current = flowRef.current;
      let next = current;
      const removed: string[] = [];
      let selection: string[] | null = null;
      for (const change of Array.from(changes)) {
        if (change.type === 'position' && change.position) {
          const { position } = change;
          next = { ...next, nodes: next.nodes.map((node) => (node.id === change.id ? { ...node, position } : node)) };
        } else if (change.type === 'remove') {
          removed.push(change.id);
        } else if (change.type === 'select') {
          selection = selection ?? [...selectedIdsRef.current];
          selection = change.selected ? [...new Set([...selection, change.id])] : selection.filter((id) => id !== change.id);
        }
      }
      if (selection) {
        setSelectedIds(selection);
        if (selection.length) {
          setSelectedEdge(null);
        }
      }
      if (removed.length) {
        commit(removeNodes(next, removed));
      } else if (next !== current) {
        commit(next, false);
      }
    },
    [commit],
  );
  const onEdgesChange: OnEdgesChange = useCallback(
    (incoming) => {
      const changes = Array.from(incoming);
      const removed = changes.filter((change) => change.type === 'remove').map((change) => change.id);
      if (removed.length) {
        const current = flowRef.current;
        if (current.edges.some((edge) => removed.includes(edge.id))) {
          commit({ ...current, edges: current.edges.filter((edge) => !removed.includes(edge.id)) });
        }
      }
      const picked = changes.find((change) => change.type === 'select' && change.selected);
      if (picked && picked.type === 'select') {
        setSelectedEdge(picked.id);
        setSelectedIds([]);
      }
    },
    [commit],
  );

  const onConnect = useCallback(
    (connection: Connection) => {
      if (!connection.source || !connection.target) {
        return;
      }
      const handle = connection.sourceHandle ?? 'out';
      const problem = connectionProblem(flowRef.current, connection.source, handle, connection.target);
      if (problem) {
        messageApi.warning(problem);
        return;
      }
      commit({
        ...flowRef.current,
        edges: [...flowRef.current.edges, { id: `e${shortId()}${shortId()}`, source: connection.source, target: connection.target, sourceHandle: handle }],
      });
    },
    [commit, messageApi],
  );

  const isValidConnection = useCallback(
    (connection: { source: string; target: string; sourceHandle?: string | null }) =>
      connectionProblem(flowRef.current, connection.source, connection.sourceHandle ?? 'out', connection.target, true) === null,
    [],
  );

  const addNode = useCallback(
    (type: NodeType, position?: { x: number; y: number }) => {
      const current = flowRef.current;
      if (nodeMeta(type).singleton && current.nodes.some((node) => node.type === type)) {
        messageApi.warning('流程里已经有「开始」节点了');
        return;
      }
      let place = position;
      if (!place) {
        const box = wrapper.current?.getBoundingClientRect();
        const offset = (current.nodes.length % 6) * 28;
        place = box
          ? screenToFlowPosition({ x: box.left + box.width / 2 - 130 + offset, y: box.top + box.height / 2 - 40 + offset })
          : { x: 0, y: 0 };
      }
      const node = createNode(type, { x: Math.round(place.x), y: Math.round(place.y) }, current.nodes.map((item) => item.title));
      commit({ ...current, nodes: [...current.nodes, node] });
      setSelectedIds([node.id]);
    },
    [commit, messageApi, screenToFlowPosition],
  );

  const onDrop = (event: DragEvent) => {
    event.preventDefault();
    const type = event.dataTransfer.getData(DRAG_TYPE) as NodeType;
    if (type && nodeMeta(type)) {
      addNode(type, screenToFlowPosition({ x: event.clientX - 110, y: event.clientY - 30 }));
    }
  };

  const selectedNode = selectedIds.length === 1 ? flow.nodes.find((node) => node.id === selectedIds[0]) : undefined;

  const patchSelected = (patch: NodePatch) => {
    if (selectedNode) {
      commit(updateNode(flowRef.current, selectedNode.id, patch), true, `node:${selectedNode.id}`);
    }
  };

  const focusNode = (id: string) => {
    setSelectedIds([id]);
    setSelectedEdge(null);
    void fitView({ nodes: [{ id }], duration: 300, maxZoom: 1.1, padding: 0.8 });
  };

  const relayout = () => {
    commit(autoLayout(flowRef.current));
    window.setTimeout(() => void fitView({ duration: 300, padding: 0.15 }), 50);
  };

  const align = (mode: 'left' | 'top' | 'centerX' | 'centerY') => commit(alignNodes(flowRef.current, selectedIds, mode));

  return (
    <div className="flow-wrap" data-testid="flow-editor">
      <div className="flow-editor">
        <NodeLibrary hasStart={flow.nodes.some((node) => node.type === 'start')} onAdd={(type) => addNode(type)} />
        <div className="flow-center">
          <div className="flow-toolbar" role="toolbar" aria-label="画布工具">
            <Space size={4} wrap>
              <Tooltip title="撤销（Ctrl+Z）">
                <Button size="small" icon={<UndoOutlined />} disabled={!historySize.past} onClick={undo} aria-label="撤销">撤销</Button>
              </Tooltip>
              <Tooltip title="重做（Ctrl+Shift+Z）">
                <Button size="small" icon={<RedoOutlined />} disabled={!historySize.future} onClick={redo} aria-label="重做">重做</Button>
              </Tooltip>
              <Tooltip title="把节点一层一层排整齐，连线尽量不交叉">
                <Button size="small" icon={<ApartmentOutlined />} onClick={relayout} aria-label="自动整理">自动整理</Button>
              </Tooltip>
              <Dropdown
                disabled={selectedIds.length < 2}
                menu={{
                  items: [
                    { key: 'left', icon: <AlignLeftOutlined />, label: '左对齐' },
                    { key: 'top', icon: <BorderTopOutlined />, label: '顶部对齐' },
                    { key: 'centerX', icon: <ColumnWidthOutlined />, label: '水平居中' },
                    { key: 'centerY', icon: <VerticalAlignMiddleOutlined />, label: '垂直居中' },
                  ],
                  onClick: ({ key }) => align(key as 'left' | 'top' | 'centerX' | 'centerY'),
                }}
              >
                <Tooltip title={selectedIds.length < 2 ? '按住 Shift 框选或点选多个节点后可对齐' : ''}>
                  <Button size="small" icon={<AlignLeftOutlined />} disabled={selectedIds.length < 2} aria-label="对齐">对齐</Button>
                </Tooltip>
              </Dropdown>
              <Button size="small" icon={<ExpandOutlined />} onClick={() => void fitView({ duration: 300, padding: 0.15 })} aria-label="适应画面">适应画面</Button>
              <Button size="small" icon={<SettingOutlined />} onClick={() => setSettingsOpen(true)} aria-label="系统配置">系统配置</Button>
              <Button
                size="small"
                type={debugOpen ? 'primary' : 'default'}
                icon={<PlayCircleOutlined />}
                onClick={() => setDebugOpen((value) => !value)}
                aria-label="运行调试"
                data-testid="flow-debug-toggle"
              >
                运行调试
              </Button>
            </Space>
            <button
              type="button"
              className={errorTotal ? 'flow-status flow-status-bad' : 'flow-status flow-status-good'}
              data-testid="flow-status"
              onClick={() => { setSelectedIds([]); setSelectedEdge(null); }}
            >
              {checking.checking ? '检查中…' : errorTotal ? <><WarningFilled /> {errorTotal} 处需要修改</> : <><CheckCircleFilled /> 流程没有问题</>}
            </button>
          </div>
          <div className="flow-canvas" ref={wrapper} onDrop={onDrop} onDragOver={(event) => event.preventDefault()}>
            <ReactFlow
              nodes={rfNodes}
              edges={rfEdges}
              nodeTypes={nodeTypes}
              onNodesChange={onNodesChange}
              onEdgesChange={onEdgesChange}
              onConnect={onConnect}
              isValidConnection={isValidConnection}
              onNodeDragStart={() => commit(flowRef.current, true)}
              onPaneClick={() => { setSelectedIds([]); setSelectedEdge(null); }}
              deleteKeyCode={['Backspace', 'Delete']}
              multiSelectionKeyCode={['Shift', 'Meta', 'Control']}
              snapToGrid
              snapGrid={[16, 16]}
              minZoom={0.2}
              maxZoom={1.6}
              defaultEdgeOptions={{ type: 'default' }}
            >
              <Background variant={BackgroundVariant.Dots} gap={18} size={1.2} color="#d1d1d6" />
              <Controls showInteractive={false} position="bottom-left" />
              <MiniMap
                pannable
                zoomable
                position="bottom-right"
                nodeColor={(node) => nodeMeta((node.data as { node: { type: NodeType } }).node.type).color}
              />
            </ReactFlow>
          </div>
        </div>
        {debugOpen ? (
          <DebugPanel
            appId={appId}
            draft={draft}
            view={runner.view}
            review={runner.review}
            errorCount={errorTotal}
            refreshKey={recordsKey}
            onStart={(question, fields, uploadIds) => {
              void runner.start({ flow: flowRef.current, question, fields, uploadIds }).then(() => setRecordsKey((value) => value + 1));
            }}
            onResume={(body) => void runner.resume(body).then(() => setRecordsKey((value) => value + 1))}
            onOpenRun={(runId) => runner.openRun(runId)}
            onReviewing={setReviewing}
            onAdoptReview={runner.adoptReview}
            onReset={runner.reset}
            onClose={() => { setDebugOpen(false); setReviewing(false); }}
            onFocusNode={focusNode}
          />
        ) : selectedNode ? (
          <NodeConfigPanel
            key={selectedNode.id}
            node={selectedNode}
            flow={flow}
            issues={checking.issues}
            models={models}
            knowledgeBases={knowledgeBases}
            tools={tools}
            onPatch={patchSelected}
            onDuplicate={() => {
              const result = duplicateNode(flowRef.current, selectedNode.id);
              if (result) {
                commit(result.flow);
                setSelectedIds([result.newId]);
              }
            }}
            onDelete={() => {
              commit(removeNodes(flowRef.current, [selectedNode.id]));
              setSelectedIds([]);
            }}
            onDebug={() => setDebugNodeId(selectedNode.id)}
          />
        ) : (
          <IssuePanel flow={flow} issues={checking.issues} checking={checking.checking} error={checking.error} onFocus={focusNode} />
        )}
      </div>
      <NodeDebugModal appId={appId} flow={flow} node={flow.nodes.find((node) => node.id === debugNodeId) ?? null} onClose={() => setDebugNodeId(null)} />
      <FlowSettingsModal open={settingsOpen} draft={draft} onChange={onChange} onClose={() => setSettingsOpen(false)} />
    </div>
  );
}

/** 对外的组件：包一层 Provider，编辑器里才能用 useReactFlow。 */
export default function FlowCanvas(props: Props) {
  return (
    <ReactFlowProvider>
      <Editor {...props} />
    </ReactFlowProvider>
  );
}
