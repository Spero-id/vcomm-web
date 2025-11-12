import { registerPlugin } from '@capacitor/core';

export interface BackgroundServicePlugin {
  start(options?: { wsUrl?: string; userId?: number; sessionToken?: string }): Promise<void>;
  stop(): Promise<void>;
}

const BackgroundService = registerPlugin<BackgroundServicePlugin>('BackgroundService');

export default BackgroundService;
