import type { Department } from '../../enterprise';

/** 部门名单上的小工具：按上下级排好、拼出「上级 / 下级」的名字、找出不能选的下级。 */

function byId(departments: Department[]) {
  return new Map(departments.map((item) => [item.id, item]));
}

/** 从顶层到自己的名字。数据如果绕成圈，走到重复的地方就停，避免页面卡死。 */
export function departmentPath(department: Department, departments: Department[]): string[] {
  const lookup = byId(departments);
  const names: string[] = [];
  const seen = new Set<string>();
  let current: Department | undefined = department;
  while (current && !seen.has(current.id)) {
    seen.add(current.id);
    names.unshift(current.name);
    current = current.parentId ? lookup.get(current.parentId) : undefined;
  }
  return names;
}

/** 给下拉框用的名字：顶层只显示自己，有上级时写成「客服中心 / 客服一组」。 */
export function departmentLabel(department: Department, departments: Department[]): string {
  return departmentPath(department, departments).join(' / ');
}

/** 自己下面的所有部门（不含自己）。编辑时不能把上级选成这些，否则会绕成圈。 */
export function descendantIds(departmentId: string, departments: Department[]): Set<string> {
  const children = new Map<string, string[]>();
  for (const item of departments) {
    if (!item.parentId) {
      continue;
    }
    const list = children.get(item.parentId) ?? [];
    list.push(item.id);
    children.set(item.parentId, list);
  }
  const result = new Set<string>();
  const stack = [...(children.get(departmentId) ?? [])];
  while (stack.length > 0) {
    const id = stack.pop();
    if (!id || result.has(id)) {
      continue;
    }
    result.add(id);
    stack.push(...(children.get(id) ?? []));
  }
  return result;
}

/**
 * 先父后子排好，同一层保持原来的先后。
 * 上级已经不在名单里的，当成顶层，避免整行消失。
 */
export function departmentsInTreeOrder(departments: Department[]): Department[] {
  const ids = new Set(departments.map((item) => item.id));
  const byParent = new Map<string | null, Department[]>();
  for (const item of departments) {
    const parentId = item.parentId && ids.has(item.parentId) ? item.parentId : null;
    const list = byParent.get(parentId) ?? [];
    list.push(item);
    byParent.set(parentId, list);
  }
  const ordered: Department[] = [];
  const walk = (parentId: string | null) => {
    for (const item of byParent.get(parentId) ?? []) {
      ordered.push(item);
      walk(item.id);
    }
  };
  walk(null);
  return ordered;
}

/** 下拉选项：按上下级排，可排除自己和下级（改上级时用）。 */
export function departmentSelectOptions(departments: Department[], exclude: Set<string> = new Set()) {
  return departmentsInTreeOrder(departments)
    .filter((item) => !exclude.has(item.id))
    .map((item) => ({ value: item.id, label: departmentLabel(item, departments) }));
}
