// Minerva's extension API, version 1: the global `minerva` that code in an
// extension's frames sees. A copy of the declarations Minerva keeps, until
// they're published as a package.

export type Unsubscribe = () => void;

export interface Minerva {
  readonly apiVersion: 1;
  readonly extension: { readonly id: string; readonly version: string };
  // Which frame this code runs in. Each manifest entry gets its own kind.
  readonly frame: 'widget' | 'settings' | 'background';

  // Only in widget frames.
  readonly widget: MinervaWidget;
  readonly net: MinervaNet;
  readonly storage: {
    // This device only. Removed with the extension.
    readonly device: KeyValue;
    // In the open universe, synced with it and readable by collaborators.
    // Stays when the extension is removed.
    readonly universe: KeyValue;
  };
  // This device's keychain. Never synced.
  readonly secrets: MinervaSecrets;
  readonly ui: MinervaUi;
  readonly assets: {
    // A blob: URL, made inside the frame, for a file in the package.
    url(path: string): Promise<string>;
  };
  readonly theme: MinervaTheme;
}

export interface MinervaWidget {
  readonly instanceId: string;
  // The instance's config, saved in the space and synced with it. It starts
  // as the manifest's defaultConfig. Never put secrets in it.
  config<T extends object>(): T;
  setConfig<T extends object>(next: T): Promise<void>;
  // The tile's title and subtitle. null puts back the default.
  setTitle(title: string | null): Promise<void>;
  setSubtitle(subtitle: string | null): Promise<void>;
  onConfigChange<T extends object>(listener: (config: T) => void): Unsubscribe;
  // A hidden tile's frame stays loaded. Pause work while it's hidden.
  onVisibilityChange(listener: (visible: boolean) => void): Unsubscribe;
}

export interface FetchInit {
  method?: 'GET' | 'HEAD' | 'POST' | 'PUT' | 'PATCH' | 'DELETE' | 'OPTIONS';
  headers?: Record<string, string>;
  // Text only, up to 5 MB.
  body?: string;
}

export interface FetchResult {
  ok: boolean;
  status: number;
  statusText: string;
  // Lowercase names. Repeated headers are joined with ", ".
  headers: Record<string, string>;
  // Up to 10 MB, decoded as UTF-8.
  body: string;
  // Where the response came from, after redirects.
  url: string;
}

export interface MinervaNet {
  // Only to the origins in the manifest's permissions.network, plus any the
  // person allowed through requestOrigin. Redirects to anywhere else fail.
  // Rejects when the request can't be made. An HTTP error status resolves.
  fetch(url: string, init?: FetchInit): Promise<FetchResult>;
  // Ask the person to let the extension reach one more origin, such as a
  // self-hosted server. Resolves true if they allow it.
  requestOrigin(origin: string): Promise<boolean>;
}

// Values are anything JSON can hold. Each store has a 1 MB cap.
export interface KeyValue {
  get<T>(key: string): Promise<T | undefined>;
  set<T>(key: string, value: T): Promise<void>;
  delete(key: string): Promise<void>;
  keys(): Promise<string[]>;
}

export interface MinervaSecrets {
  // Names are letters, digits, dots, underscores and hyphens.
  get(name: string): Promise<string | null>;
  set(name: string, value: string): Promise<void>;
  delete(name: string): Promise<void>;
}

export interface MenuItem {
  id: string;
  label: string;
  disabled?: boolean;
  danger?: boolean;
}

export interface MinervaUi {
  notify(message: string, kind?: 'info' | 'success' | 'error'): void;
  confirm(options: { title: string; message?: string; confirmLabel?: string }): Promise<boolean>;
  // Drawn by the app, since a frame's own menus can't leave it. `at` is in
  // the frame's coordinates. Resolves with the chosen item's id.
  menu(items: MenuItem[], at: { x: number; y: number }): Promise<string | null>;
  // In Minerva's browser, or the system browser with external: true.
  openUrl(url: string, options?: { external?: boolean }): Promise<void>;
  // This extension's settings page.
  openSettings(): Promise<void>;
}

export interface MinervaTheme {
  current(): { scheme: 'light' | 'dark' };
  onChange(listener: (theme: { scheme: 'light' | 'dark' }) => void): Unsubscribe;
}

declare global {
  const minerva: Minerva;
}
