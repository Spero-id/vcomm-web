package com.vcomm.messenger;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Intent;
import android.os.Build;
import android.os.IBinder;
import android.util.Log;
import androidx.core.app.NotificationCompat;
import okhttp3.OkHttpClient;
import okhttp3.Request;
import okhttp3.Response;
import okhttp3.WebSocket;
import okhttp3.WebSocketListener;
import org.json.JSONObject;

public class WebSocketService extends Service {
    private static final String TAG = "WebSocketService";
    private static final String CHANNEL_ID = "VCommWebSocketChannel";
    private static final String CALL_CHANNEL_ID = "VCommCallChannel";
    private static final int NOTIFICATION_ID = 100;
    private static final int CALL_NOTIFICATION_ID = 200;
    
    private WebSocket webSocket;
    private OkHttpClient client;
    private String wsUrl;
    private int userId;
    private String sessionToken;

    @Override
    public void onCreate() {
        super.onCreate();
        createNotificationChannels();
        client = new OkHttpClient();
    }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        // Get connection parameters from intent
        if (intent != null) {
            wsUrl = intent.getStringExtra("wsUrl");
            userId = intent.getIntExtra("userId", -1);
            sessionToken = intent.getStringExtra("sessionToken");
            
            Log.d(TAG, "Service started with wsUrl: " + wsUrl + ", userId: " + userId);
        }

        // Create notification for foreground service
        Intent notificationIntent = new Intent(this, MainActivity.class);
        PendingIntent pendingIntent = PendingIntent.getActivity(this, 0, 
            notificationIntent, PendingIntent.FLAG_IMMUTABLE);

        Notification notification = new NotificationCompat.Builder(this, CHANNEL_ID)
                .setContentTitle("VComm Messenger")
                .setContentText("Running in background to receive calls")
                .setSmallIcon(android.R.drawable.ic_dialog_info)
                .setContentIntent(pendingIntent)
                .setPriority(NotificationCompat.PRIORITY_LOW)
                .setOngoing(true)
                .build();

        startForeground(NOTIFICATION_ID, notification);

        // Connect to WebSocket if we have a URL
        if (wsUrl != null && !wsUrl.isEmpty()) {
            connectWebSocket();
        }

        // Return START_STICKY to keep service alive
        return START_STICKY;
    }

    private void connectWebSocket() {
        if (webSocket != null) {
            webSocket.close(1000, "Reconnecting");
        }

        Request request = new Request.Builder()
                .url(wsUrl)
                .build();

        webSocket = client.newWebSocket(request, new WebSocketListener() {
            @Override
            public void onOpen(WebSocket webSocket, Response response) {
                Log.d(TAG, "WebSocket connected");
                
                // Send authentication message
                try {
                    JSONObject authMsg = new JSONObject();
                    authMsg.put("type", "authenticate");
                    authMsg.put("userId", userId);
                    authMsg.put("sessionToken", sessionToken);
                    webSocket.send(authMsg.toString());
                } catch (Exception e) {
                    Log.e(TAG, "Error sending auth message", e);
                }
            }

            @Override
            public void onMessage(WebSocket webSocket, String text) {
                Log.d(TAG, "WebSocket message received: " + text);
                
                try {
                    JSONObject msg = new JSONObject(text);
                    String type = msg.optString("type");
                    
                    if ("incoming_call".equals(type)) {
                        handleIncomingCall(msg);
                    } else if ("new_message".equals(type)) {
                        handleNewMessage(msg);
                    }
                } catch (Exception e) {
                    Log.e(TAG, "Error parsing message", e);
                }
            }

            @Override
            public void onFailure(WebSocket webSocket, Throwable t, Response response) {
                Log.e(TAG, "WebSocket error", t);
                
                // Try to reconnect after a delay
                new android.os.Handler(android.os.Looper.getMainLooper()).postDelayed(() -> {
                    if (wsUrl != null) {
                        connectWebSocket();
                    }
                }, 5000);
            }

            @Override
            public void onClosed(WebSocket webSocket, int code, String reason) {
                Log.d(TAG, "WebSocket closed: " + code + " " + reason);
            }
        });
    }

    private void handleIncomingCall(JSONObject callData) {
        try {
            String callerId = callData.optString("callerId", "Unknown");
            String callerName = callData.optString("callerName", "Unknown Caller");
            String callType = callData.optString("callType", "voice");
            
            Log.d(TAG, "Incoming call from: " + callerName);
            
            // Create full screen intent for incoming call
            Intent fullScreenIntent = new Intent(this, MainActivity.class);
            fullScreenIntent.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
            fullScreenIntent.putExtra("incomingCall", true);
            fullScreenIntent.putExtra("callerId", callerId);
            fullScreenIntent.putExtra("callerName", callerName);
            fullScreenIntent.putExtra("callType", callType);
            
            PendingIntent fullScreenPendingIntent = PendingIntent.getActivity(
                this, 0, fullScreenIntent, 
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
            );
            
            // Create notification with full screen intent
            NotificationCompat.Builder builder = new NotificationCompat.Builder(this, CALL_CHANNEL_ID)
                    .setSmallIcon(android.R.drawable.ic_menu_call)
                    .setContentTitle("Incoming " + callType + " call")
                    .setContentText("From: " + callerName)
                    .setPriority(NotificationCompat.PRIORITY_HIGH)
                    .setCategory(NotificationCompat.CATEGORY_CALL)
                    .setAutoCancel(true)
                    .setFullScreenIntent(fullScreenPendingIntent, true);
            
            NotificationManager notificationManager = getSystemService(NotificationManager.class);
            if (notificationManager != null) {
                notificationManager.notify(CALL_NOTIFICATION_ID, builder.build());
            }
        } catch (Exception e) {
            Log.e(TAG, "Error handling incoming call", e);
        }
    }

    private void handleNewMessage(JSONObject messageData) {
        try {
            String senderName = messageData.optString("senderName", "Unknown");
            String messageText = messageData.optString("text", "");
            String messageType = messageData.optString("messageType", "text");
            
            Log.d(TAG, "New message from: " + senderName);
            
            // Create intent to open app
            Intent intent = new Intent(this, MainActivity.class);
            intent.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
            
            PendingIntent pendingIntent = PendingIntent.getActivity(
                this, 0, intent, 
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
            );
            
            // Determine message content for notification
            String notificationText = messageText;
            if ("voice".equals(messageType)) {
                notificationText = "Voice message";
            } else if ("image".equals(messageType)) {
                notificationText = "Image";
            }
            
            // Create notification
            NotificationCompat.Builder builder = new NotificationCompat.Builder(this, CHANNEL_ID)
                    .setSmallIcon(android.R.drawable.ic_dialog_email)
                    .setContentTitle(senderName)
                    .setContentText(notificationText)
                    .setPriority(NotificationCompat.PRIORITY_DEFAULT)
                    .setContentIntent(pendingIntent)
                    .setAutoCancel(true);
            
            NotificationManager notificationManager = getSystemService(NotificationManager.class);
            if (notificationManager != null) {
                notificationManager.notify((int) System.currentTimeMillis(), builder.build());
            }
        } catch (Exception e) {
            Log.e(TAG, "Error handling new message", e);
        }
    }

    @Override
    public IBinder onBind(Intent intent) {
        return null;
    }

    @Override
    public void onDestroy() {
        super.onDestroy();
        if (webSocket != null) {
            webSocket.close(1000, "Service destroyed");
        }
        stopForeground(true);
    }

    private void createNotificationChannels() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            // Channel for background service
            NotificationChannel serviceChannel = new NotificationChannel(
                    CHANNEL_ID,
                    "VComm WebSocket Service",
                    NotificationManager.IMPORTANCE_LOW
            );
            
            // Channel for incoming calls (high priority for full screen intent)
            NotificationChannel callChannel = new NotificationChannel(
                    CALL_CHANNEL_ID,
                    "VComm Incoming Calls",
                    NotificationManager.IMPORTANCE_HIGH
            );
            callChannel.setDescription("Notifications for incoming voice and video calls");
            
            NotificationManager manager = getSystemService(NotificationManager.class);
            if (manager != null) {
                manager.createNotificationChannel(serviceChannel);
                manager.createNotificationChannel(callChannel);
            }
        }
    }
}
