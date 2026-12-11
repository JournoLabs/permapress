import type React from "react"
import { FolderIcon, UsersIcon, BookOpenIcon, LayoutGridIcon } from "lucide-react";

export type LeftNavItem = {
  name: string
  href: string
  icon: React.ComponentType<{ className?: string; "aria-hidden"?: boolean | string }>
}

export enum AppStateKey {
  Trash = 'trash',
}

/** Workspace objects. Utility zone (Files, Runs, Trash, Settings) is rendered in LeftNav. */
export const LeftNavItems: LeftNavItem[] = [
  { name: 'Publications', href: 'publications', icon: BookOpenIcon },
  { name: 'Posts', href: 'posts', icon: FolderIcon },
  { name: 'Identities', href: 'identities', icon: UsersIcon },
  { name: 'Portfolios', href: 'portfolios', icon: LayoutGridIcon },
]
