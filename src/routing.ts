/** 各角色登录后的首页，以及各页面允许哪些角色进入。 */

import type { Role } from './domain';

export function homePathFor(role: Role) {
  switch (role) {
    case 'user':
      return '/workbench';
    case 'developer':
      return '/apps';
    default:
      return '/overview';
  }
}

export const pageRoles = {
  overview: ['admin', 'manager'],
  insights: ['admin', 'manager', 'developer'],
  workbench: ['admin', 'developer', 'manager', 'user'],
  appEditor: ['admin', 'developer'],
  tools: ['admin', 'developer'],
  knowledgeBases: ['admin', 'manager'],
  models: ['admin'],
  logs: ['admin'],
  settings: ['admin'],
} satisfies Record<string, Role[]>;
