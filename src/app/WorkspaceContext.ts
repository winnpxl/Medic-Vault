import { createContext, useContext } from 'react';
import type { Workspace } from '../api/workspaces';

export const WorkspaceContext = createContext<Workspace | null>(null);

export function useWorkspace() {
  return useContext(WorkspaceContext);
}
