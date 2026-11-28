/** Gemeinsame Konstanten für den eingeklappten Zustand der Seitenleiste (Server-Layout + Client-Shell). */
export const SIDEBAR_COOKIE = "fs_sidebar";
export const SIDEBAR_STORAGE_KEY = "foresight.sidebar";
export type SidebarState = "expanded" | "collapsed";

export const parseSidebarState = (v: string | undefined | null): SidebarState =>
  v === "collapsed" ? "collapsed" : "expanded";
