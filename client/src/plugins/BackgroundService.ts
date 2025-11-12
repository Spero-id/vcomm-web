import { registerPlugin } from '@capacitor/core';

export interface BackgroundServicePlugin {
  start(): Promise<void>;
  stop(): Promise<void>;
}

const BackgroundService = registerPlugin<BackgroundServicePlugin>('BackgroundService');

export default BackgroundService;
