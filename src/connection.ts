// Where the API key and the server address live. The key is in this device's
// keychain through minerva.secrets, never in the widget's config, which is
// saved in the space and synced. The server address is a device setting.

import type { FetchInit } from '../types/minerva';
import { WANDB_HOST_DEFAULT, type WandbHttpFetcher } from './wandb-api';

export const API_KEY_SECRET = 'api-key';
export const HOST_SETTING = 'host';

export interface Connection {
  apiKey: string | null;
  host: string;
}

export async function loadConnection(): Promise<Connection> {
  const [apiKey, host] = await Promise.all([
    minerva.secrets.get(API_KEY_SECRET),
    minerva.storage.device.get<string>(HOST_SETTING),
  ]);
  return { apiKey, host: host || WANDB_HOST_DEFAULT };
}

// W&B requests go through Minerva, which allows only the hosts in the
// manifest and any the person allowed.
export const minervaFetcher: WandbHttpFetcher = (url, init) =>
  minerva.net.fetch(url, init as FetchInit);
