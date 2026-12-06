/** 节点卡片上显示的「一眼看懂」摘要：选了哪个知识库、用哪个模型、有几个分支…… */

import type { FlowNode } from './flowTypes';
import { operatorLabels } from './nodeCatalog';

export interface NameLookup {
  knowledgeBases: Record<string, string>;
  models: Record<string, string>;
  tools: Record<string, string>;
}

const clip = (text: string, size = 26) => {
  const flat = text.replace(/\s+/g, ' ').trim();
  return flat.length > size ? `${flat.slice(0, size)}…` : flat;
};

export function nodeSummary(node: FlowNode, names: NameLookup): string[] {
  const { config } = node;
  switch (node.type) {
    case 'start': {
      const lines = [config.fields.length ? `表单：${config.fields.map((item: { label: string }) => item.label).join('、')}` : '用户问题'];
      if (config.allowUpload) {
        lines.push('允许上传文件');
      }
      return lines;
    }
    case 'form':
      return [config.fields.length ? `填写：${config.fields.map((item: { label: string }) => item.label).join('、')}` : '还没有填写项', '流程会在这里停下来'];
    case 'choice':
      return [config.prompt ? clip(config.prompt) : '让用户点选一个选项', '流程会在这里停下来'];
    case 'knowledge': {
      const ids: string[] = config.knowledgeBaseIds;
      return [
        ids.length ? ids.map((id) => names.knowledgeBases[id] ?? '（已删除）').join('、') : '还没选知识库',
        `取前 ${config.topK} 条`,
      ];
    }
    case 'doc_parse':
      return ['读取用户上传的文件'];
    case 'llm':
      return [config.modelConfigId ? (names.models[config.modelConfigId] ?? '（模型已删除）') : '还没选模型', clip(config.prompt)];
    case 'classify':
      return [config.modelConfigId ? (names.models[config.modelConfigId] ?? '（模型已删除）') : '还没选模型'];
    case 'extract':
      return [config.fields.length ? `提取：${config.fields.map((item: { key: string }) => item.key).join('、')}` : '还没填要提取的信息'];
    case 'tool':
      return [config.toolId ? (names.tools[config.toolId] ?? '（工具已删除）') : '还没选工具', ...(config.confirm ? ['调用前需用户确认'] : [])];
    case 'branch': {
      const first = config.conditions[0]?.rules[0];
      return first?.left ? [`${first.left.replace(/[{}]/g, '')} ${operatorLabels[first.op] ?? ''}`] : ['还没设置条件'];
    }
    case 'text_join':
      return [config.template ? clip(config.template) : '还没写拼接内容'];
    case 'loop': {
      const splitLabels: Record<string, string> = { files: '按上传的文件', lines: '每行一项', blocks: '每段一项', separator: '自定义分隔符', json: 'JSON 数组' };
      return [config.source ? clip(config.source.replace(/[{}]/g, '')) : '还没填要处理的内容', `${splitLabels[config.split] ?? config.split}，最多 ${config.maxItems} 项`];
    }
    case 'parallel':
      return [`同时跑 ${config.branches.length} 个分支：${config.branches.map((item: { label: string }) => item.label).join('、')}`];
    case 'join':
      return [config.template ? clip(config.template) : '还没写汇总内容'];
    case 'reply':
      return [config.content ? clip(config.content) : '还没写回复内容'];
    case 'handoff':
      return [config.reason ? clip(config.reason) : '转给人工客服'];
    default:
      return [];
  }
}
