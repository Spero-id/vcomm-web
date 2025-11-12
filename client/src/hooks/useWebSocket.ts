import { useState, useEffect, useRef, useCallback } from 'react';
import { WebSocketMessage } from '@shared/schema';
import { useAuth } from './useAuth';

// Capacitor detection helper
const isCapacitor = () => {
  return !!(window as any).Capacitor;
};

// Get WebSocket URL based on platform
const getWebSocketUrl = () => {
  if (isCapacitor()) {
    // For Capacitor Android app - connect to server IP
    // User should replace with actual server IP
    const serverHost = localStorage.getItem('vcomm_server_host') || '192.168.1.100';
    const serverPort = localStorage.getItem('vcomm_server_port') || '5000';
    return `wss://${serverHost}:${serverPort}/ws`;
  } else {
    // For web browser
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    return `${protocol}//${window.location.host}/ws`;
  }
};

export function useWebSocket() {
  const [isConnected, setIsConnected] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const socketRef = useRef<WebSocket | null>(null);
  const { user } = useAuth();
  const reconnectTimeoutRef = useRef<NodeJS.Timeout>();

  // WebSocket connection with auto-reconnect
  useEffect(() => {
    if (!user) {
      console.log("No user logged in, skipping WebSocket connection");
      return;
    }

    const connectWebSocket = () => {
      try {
        const wsUrl = getWebSocketUrl();
        console.log(`[WebSocket] Connecting to: ${wsUrl}`);
        
        const ws = new WebSocket(wsUrl);
        socketRef.current = ws;

        ws.onopen = () => {
          console.log('[WebSocket] Connected successfully');
          setIsConnected(true);
          setError(null);
          
          // Send authentication message
          if (user?.id) {
            ws.send(JSON.stringify({
              type: 'auth',
              payload: { userId: user.id }
            }));
          }
        };

        ws.onerror = (event) => {
          console.error('[WebSocket] Connection error:', event);
          setError('WebSocket connection failed');
        };

        ws.onclose = () => {
          console.log('[WebSocket] Connection closed');
          setIsConnected(false);
          
          // Auto-reconnect after 3 seconds
          reconnectTimeoutRef.current = setTimeout(() => {
            console.log('[WebSocket] Attempting to reconnect...');
            connectWebSocket();
          }, 3000);
        };

        ws.onmessage = (event) => {
          // Message handling will be done via listeners
          console.log('[WebSocket] Message received:', event.data);
        };
      } catch (err) {
        console.error('[WebSocket] Error creating connection:', err);
        setError('Failed to create WebSocket connection');
      }
    };

    connectWebSocket();
    
    return () => {
      if (reconnectTimeoutRef.current) {
        clearTimeout(reconnectTimeoutRef.current);
      }
      if (socketRef.current) {
        socketRef.current.close();
      }
    };
  }, [user]);

  // Send message via WebSocket
  const sendMessage = useCallback((message: WebSocketMessage) => {
    if (socketRef.current && socketRef.current.readyState === WebSocket.OPEN) {
      socketRef.current.send(JSON.stringify(message));
      return true;
    } else {
      console.warn('[WebSocket] Cannot send message - not connected');
      return false;
    }
  }, []);

  // Send typing indicator
  const sendTypingIndicator = useCallback((conversationId: number, isTyping: boolean) => {
    return sendMessage({
      type: 'typing',
      payload: {
        conversationId,
        isTyping
      }
    });
  }, [sendMessage]);

  // Add message listener
  const addMessageListener = useCallback((callback: (data: WebSocketMessage) => void) => {
    const ws = socketRef.current;
    if (!ws) {
      console.warn('[WebSocket] Cannot add listener - no connection');
      return () => {};
    }

    const handler = (event: MessageEvent) => {
      try {
        const data = JSON.parse(event.data);
        callback(data);
      } catch (error) {
        console.error('[WebSocket] Error parsing message:', error);
      }
    };

    ws.addEventListener('message', handler);
    
    return () => {
      ws.removeEventListener('message', handler);
    };
  }, []);

  return {
    isConnected,
    error,
    sendMessage,
    sendTypingIndicator,
    addMessageListener,
    socket: socketRef.current
  };
}
