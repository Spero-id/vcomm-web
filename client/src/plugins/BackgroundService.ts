import { registerPlugin, Capacitor } from '@capacitor/core';

export interface BackgroundServicePlugin {
  start(options?: { wsUrl?: string; userId?: number; sessionToken?: string }): Promise<void>;
  stop(): Promise<void>;
}

// Register plugin with explicit name matching Java @CapacitorPlugin annotation
const BackgroundService = registerPlugin<BackgroundServicePlugin>('BackgroundService', {
  web: () => {
    // Web implementation stub (not used in production)
    return {
      start: async () => { console.log('[BackgroundService] Web stub - start called'); },
      stop: async () => { console.log('[BackgroundService] Web stub - stop called'); }
    };
  }
});

export default BackgroundService;
