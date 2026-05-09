
import { SocketMessage } from "../types";

type EventHandler = (payload: any) => void;

class SocketService {
  private socket: WebSocket | null = null;
  private listeners: Map<string, EventHandler[]> = new Map();
  private reconnectInterval: number = 2000;
  private currentUrl: string | null = null;
  private forceClose: boolean = false;
  private reconnectTimer: any = null;
  private messageQueue: string[] = [];
  private isReady: boolean = false;

  connect(url: string) {
    // Normalize URL
    let cleanUrl = url.replace(/^(http|ws)s?:\/\//, '').replace(/\/$/, '');
    // If user enters "localhost", mapped to 127.0.0.1 for consistency
    if (cleanUrl.startsWith('localhost')) cleanUrl = cleanUrl.replace('localhost', '127.0.0.1');

    const wsUrl = `ws://${cleanUrl}`;

    // Prevent redundant connections
    if (this.socket && (this.socket.readyState === WebSocket.OPEN || this.socket.readyState === WebSocket.CONNECTING)) {
        // If url changed, close old one
        if (this.socket.url !== wsUrl) {
            this.socket.close();
        } else {
            return; 
        }
    }

    this.currentUrl = wsUrl;
    this.forceClose = false;
    this.attemptConnection();
  }

  isConnected(): boolean {
      return this.isReady && this.socket !== null && this.socket.readyState === WebSocket.OPEN;
  }

  private attemptConnection() {
    if (!this.currentUrl) return;

    try {
        console.log(`[Socket] Connecting to ${this.currentUrl}...`);
        this.socket = new WebSocket(this.currentUrl);

        this.socket.onopen = () => {
            console.log('[Socket] Connection Established');
            this.isReady = true;
            this.dispatch('CONNECTED', {});
            
            if (this.reconnectTimer) {
                clearTimeout(this.reconnectTimer);
                this.reconnectTimer = null;
            }

            // Flush Queue
            while (this.messageQueue.length > 0) {
                const msg = this.messageQueue.shift();
                if (msg) this.socket?.send(msg);
            }
        };

        this.socket.onmessage = (event) => {
            try {
                const data = JSON.parse(event.data);
                this.handleMessage(data);
            } catch (e) {
                console.error('Failed to parse socket message', e);
            }
        };

        this.socket.onclose = (event) => {
            this.isReady = false;
            if (!this.forceClose) {
                console.log(`[Socket] Lost connection. Retrying in ${this.reconnectInterval}ms...`);
                this.dispatch('DISCONNECTED', {});
                this.socket = null;
                
                this.reconnectTimer = setTimeout(() => {
                    this.attemptConnection();
                }, this.reconnectInterval);
            }
        };

        this.socket.onerror = (err) => {
            console.error('[Socket] Error:', err);
            this.isReady = false;
        };

    } catch (e) {
        console.error('[Socket] Connection failed init', e);
        this.isReady = false;
        if (!this.forceClose) {
             this.reconnectTimer = setTimeout(() => {
                this.attemptConnection();
            }, this.reconnectInterval);
        }
    }
  }

  send(type: string, payload: any) {
    const message: SocketMessage = { type: type as any, payload };
    const jsonString = JSON.stringify(message);

    if (this.isConnected() && this.socket) {
      this.socket.send(jsonString);
    } else {
         console.log(`[Socket] Queuing message: ${type} (Connection not ready)`);
         this.messageQueue.push(jsonString);
    }
  }

  on(event: string, callback: EventHandler) {
    if (!this.listeners.has(event)) {
      this.listeners.set(event, []);
    }
    this.listeners.get(event)?.push(callback);
  }

  off(event: string, callback: EventHandler) {
    const handlers = this.listeners.get(event);
    if (handlers) {
      this.listeners.set(event, handlers.filter(h => h !== callback));
    }
  }

  private handleMessage(message: SocketMessage) {
    this.dispatch(message.type, message.payload);
  }

  private dispatch(event: string, payload: any) {
    const handlers = this.listeners.get(event);
    if (handlers) {
      handlers.forEach(handler => handler(payload));
    }
  }
  
  disconnect() {
      this.forceClose = true;
      this.isReady = false;
      if (this.reconnectTimer) clearTimeout(this.reconnectTimer);
      if (this.socket) {
          this.socket.close();
          this.socket = null;
      }
  }
}

export const socketService = new SocketService();
