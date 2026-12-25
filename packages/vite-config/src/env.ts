import { loadEnv } from 'vite'

export type Env = Record<string, string | undefined>

/** The repository's `.env` files as Vite reads them, under the shell's own values. */
export function loadWorkspaceEnv(workspaceRoot: string, mode = 'development'): Env {
  return { ...loadEnv(mode, workspaceRoot, ''), ...process.env }
}
