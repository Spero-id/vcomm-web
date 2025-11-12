package com.vcomm.messenger;

import android.content.Intent;
import android.os.Build;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

@CapacitorPlugin(name = "BackgroundService")
public class BackgroundServicePlugin extends Plugin {

    @PluginMethod
    public void start(PluginCall call) {
        Intent serviceIntent = new Intent(getContext(), WebSocketService.class);
        
        // Pass WebSocket parameters to the service
        String wsUrl = call.getString("wsUrl");
        Integer userId = call.getInt("userId");
        String sessionToken = call.getString("sessionToken");
        
        if (wsUrl != null) {
            serviceIntent.putExtra("wsUrl", wsUrl);
        }
        if (userId != null) {
            serviceIntent.putExtra("userId", userId);
        }
        if (sessionToken != null) {
            serviceIntent.putExtra("sessionToken", sessionToken);
        }
        
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            getContext().startForegroundService(serviceIntent);
        } else {
            getContext().startService(serviceIntent);
        }
        
        call.resolve();
    }

    @PluginMethod
    public void stop(PluginCall call) {
        Intent serviceIntent = new Intent(getContext(), WebSocketService.class);
        getContext().stopService(serviceIntent);
        call.resolve();
    }
}
