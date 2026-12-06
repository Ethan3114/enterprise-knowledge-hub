import type { ChunkConfig, ChunkMethod, FullChunkConfig, KnowledgeBaseSettings } from '../../domain';

/** 知识库默认的切块设置，整理成「完整切块设置」的形状。 */
export function defaultsOf(settings: KnowledgeBaseSettings): FullChunkConfig {
  return {
    method: settings.chunkMethod,
    chunkSize: settings.chunkSize,
    chunkOverlap: settings.chunkOverlap,
    childChunkSize: settings.childChunkSize,
    rowsPerChunk: settings.rowsPerChunk,
    headerAsContext: settings.headerAsContext,
  };
}

/** 默认设置 + 文件自己改过的几项 = 实际使用的设置。 */
export function effectiveOf(settings: KnowledgeBaseSettings, override: ChunkConfig | null): FullChunkConfig {
  return { ...defaultsOf(settings), ...(override ?? {}) };
}

export function extensionOf(name: string): string {
  const index = name.lastIndexOf('.');
  return index < 0 ? '' : name.slice(index + 1).toLocaleLowerCase('en-US');
}

/** 按文件类型推荐切分方式：表格按行、PDF/PPT 按页、有标题结构的文档按标题。 */
export function recommendedMethod(name: string): ChunkMethod | null {
  const extension = extensionOf(name);
  if (['csv', 'xlsx'].includes(extension)) {
    return 'table_row';
  }
  if (['pdf', 'pptx'].includes(extension)) {
    return 'page';
  }
  if (['md', 'docx', 'html', 'htm'].includes(extension)) {
    return 'heading';
  }
  return null;
}

/** 两份设置是否一样（用来判断「是不是等于默认」）。 */
export function sameConfig(left: FullChunkConfig, right: FullChunkConfig): boolean {
  return (
    left.method === right.method &&
    left.chunkSize === right.chunkSize &&
    left.chunkOverlap === right.chunkOverlap &&
    left.childChunkSize === right.childChunkSize &&
    left.rowsPerChunk === right.rowsPerChunk &&
    left.headerAsContext === right.headerAsContext
  );
}

/** 一句话描述一份设置，文件列表里的小标签用。 */
export function summarizeConfig(config: FullChunkConfig, labels: Record<ChunkMethod, string>): string {
  if (config.method === 'table_row') {
    return `${labels[config.method]} · ${config.rowsPerChunk} 行/块`;
  }
  if (config.method === 'page' || config.method === 'heading') {
    return labels[config.method];
  }
  return `${labels[config.method]} · ${config.chunkSize}`;
}
