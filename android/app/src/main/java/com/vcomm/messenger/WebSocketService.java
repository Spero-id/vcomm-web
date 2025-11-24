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
            Log.d(TAG, "Raw message data: " + messageData.toString());
            
            // Parse the payload object which contains the actual message
            JSONObject payload = messageData.optJSONObject("payload");
            if (payload == null) {
                Log.e(TAG, "No payload in message data");
                return;
            }
            
            // Extract sender info (added by server)
            String senderName = payload.optString("senderName", "Unknown");
            String senderFullName = payload.optString("senderFullName", senderName);
            String senderRank = payload.optString("senderRank", "");
            
            // Extract message content
            String messageContent = payload.optString("content", "");
            
            // Check for attachments
            boolean hasAttachment = payload.optBoolean("hasAttachment", false);
            String attachmentType = payload.optString("attachmentType", "");
            
            // Extract conversation info
            String conversationName = payload.optString("conversationName", "");
            boolean isGroupChat = payload.optBoolean("isGroupChat", false);
            int conversationId = payload.optInt("conversationId", 0);
            
            Log.d(TAG, "New message from: " + senderName + " (" + senderFullName + ")");
            Log.d(TAG, "Content: " + messageContent);
            Log.d(TAG, "Is group: " + isGroupChat + ", Conversation: " + conversationName);
            
            // Create intent to open app and navigate to conversation
            Intent intent = new Intent(this, MainActivity.class);
            intent.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
            intent.putExtra("conversationId", conversationId);
            
            PendingIntent pendingIntent = PendingIntent.getActivity(
                this, conversationId, intent, 
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
            );
            
            // Determine notification title and text
            String notificationTitle;
            String notificationText;
            
            if (isGroupChat && conversationName != null && !conversationName.isEmpty()) {
                // Group chat: show "SenderName in GroupName"
                notificationTitle = conversationName;
                String displayName = senderRank != null && !senderRank.isEmpty() 
                    ? senderRank + " " + senderFullName 
                    : senderFullName;
                notificationText = displayName + ": " + getMessagePreview(messageContent, hasAttachment, attachmentType);
            } else {
                // Direct chat: show sender name
                notificationTitle = senderRank != null && !senderRank.isEmpty() 
                    ? senderRank + " " + senderFullName 
                    : senderFullName;
                notificationText = getMessagePreview(messageContent, hasAttachment, attachmentType);
            }
            
            // Create notification with message channel (not the service channel)
            NotificationCompat.Builder builder = new NotificationCompat.Builder(this, "VCommMessagesChannel")
                    .setSmallIcon(android.R.drawable.ic_dialog_email)
                    .setContentTitle(notificationTitle)
                    .setContentText(notificationText)
                    .setStyle(new NotificationCompat.BigTextStyle().bigText(notificationText))
                    .setPriority(NotificationCompat.PRIORITY_HIGH)
                    .setCategory(NotificationCompat.CATEGORY_MESSAGE)
                    .setContentIntent(pendingIntent)
                    .setAutoCancel(true)
                    .setGroup("VCOMM_MESSAGES_" + conversationId) // Group by conversation
                    .setGroupAlertBehavior(NotificationCompat.GROUP_ALERT_CHILDREN);
            
            NotificationManager notificationManager = getSystemService(NotificationManager.class);
            if (notificationManager != null) {
                // Use conversation ID as notification ID for grouping
                notificationManager.notify(conversationId, builder.build());
                Log.d(TAG, "Notification displayed for conversation " + conversationId);
            }
        } catch (Exception e) {
            Log.e(TAG, "Error handling new message", e);
        }
    }
    
    private String getMessagePreview(String content, boolean hasAttachment, String attachmentType) {
        if (hasAttachment) {
            String prefix = "";
            switch (attachmentType) {
                case "image":
                    prefix = "📷 Photo";
                    break;
                case "video":
                    prefix = "🎥 Video";
                    break;
                case "audio":
                    prefix = "🎵 Voice message";
                    break;
                case "document":
                    prefix = "📄 Document";
                    break;
                default:
                    prefix = "📎 File";
            }
            
            if (content != null && !content.trim().isEmpty()) {
                return prefix + ": " + content;
            }
            return prefix;
        }
        
        return content != null && !content.isEmpty() ? content : "New message";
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
            // Channel for background service (low priority - persistent)
            NotificationChannel serviceChannel = new NotificationChannel(
                    CHANNEL_ID,
                    "VComm Background Service",
                    NotificationManager.IMPORTANCE_LOW
            );
            serviceChannel.setDescription("Keeps VComm running to receive messages and calls");
            serviceChannel.setShowBadge(false);
            
            // Channel for incoming calls (max priority for full screen intent)
            NotificationChannel callChannel = new NotificationChannel(
                    CALL_CHANNEL_ID,
                    "Incoming Calls",
                    NotificationManager.IMPORTANCE_HIGH
            );
            callChannel.setDescription("Notifications for incoming voice and video calls");
            callChannel.enableVibration(true);
            callChannel.setVibrationPattern(new long[]{0, 1000, 500, 1000});
            callChannel.setShowBadge(true);
            
            // Channel for messages (high priority - shows on lock screen)
            NotificationChannel messageChannel = new NotificationChannel(
                    "VCommMessagesChannel",
                    "Messages",
                    NotificationManager.IMPORTANCE_HIGH
            );
            messageChannel.setDescription("Notifications for new messages");
            messageChannel.enableVibration(true);
            messageChannel.setShowBadge(true);
            messageChannel.enableLights(true);
            
            NotificationManager manager = getSystemService(NotificationManager.class);
            if (manager != null) {
                manager.createNotificationChannel(serviceChannel);
                manager.createNotificationChannel(callChannel);
                manager.createNotificationChannel(messageChannel);
                Log.d(TAG, "Notification channels created successfully");
            }
        }
    }
}
