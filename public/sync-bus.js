/**
 * SyncBus - Real-time synchronization layer using BroadcastChannel with localStorage fallback
 * Enables cross-tab/window communication for state synchronization
 */

class SyncBus {
  constructor(channelName = 'quiz_sync_channel') {
    this.channelName = channelName;
    this.channel = null;
    this.subscribers = new Map();
    this.useBroadcastChannel = false;
    this.storageKey = `${channelName}_message`;
    this.lastMessageId = null;
    
    this.initialize();
  }

  initialize() {
    if (typeof BroadcastChannel !== 'undefined') {
      try {
        this.channel = new BroadcastChannel(this.channelName);
        this.useBroadcastChannel = true;
        this.channel.onmessage = (event) => this.handleMessage(event.data);
        console.log('SyncBus initialized with BroadcastChannel');
      } catch (error) {
        console.warn('BroadcastChannel failed, falling back to localStorage:', error);
        this.setupLocalStorageFallback();
      }
    } else {
      console.log('BroadcastChannel not supported, using localStorage fallback');
      this.setupLocalStorageFallback();
    }
  }

  setupLocalStorageFallback() {
    this.useBroadcastChannel = false;
    window.addEventListener('storage', (event) => {
      if (event.key === this.storageKey && event.newValue) {
        try {
          const message = JSON.parse(event.newValue);
          if (message.id !== this.lastMessageId) {
            this.handleMessage(message);
          }
        } catch (error) {
          console.error('Failed to parse storage message:', error);
        }
      }
    });
  }

  publish(type, payload, metadata = {}) {
    const message = {
      id: this.generateMessageId(),
      type,
      payload,
      metadata: {
        ...metadata,
        timestamp: Date.now(),
        source: this.getTabId()
      }
    };

    this.lastMessageId = message.id;

    if (this.useBroadcastChannel) {
      try {
        this.channel.postMessage(message);
      } catch (error) {
        console.error('Failed to post message via BroadcastChannel:', error);
        this.fallbackToLocalStorage(message);
      }
    } else {
      this.fallbackToLocalStorage(message);
    }

    return message;
  }

  fallbackToLocalStorage(message) {
    try {
      localStorage.setItem(this.storageKey, JSON.stringify(message));
      setTimeout(() => {
        try {
          localStorage.removeItem(this.storageKey);
        } catch (e) {
          console.warn('Failed to cleanup storage message:', e);
        }
      }, 1000);
    } catch (error) {
      console.error('Failed to publish via localStorage:', error);
    }
  }

  subscribe(type, callback) {
    if (!this.subscribers.has(type)) {
      this.subscribers.set(type, new Set());
    }
    
    this.subscribers.get(type).add(callback);

    return () => this.unsubscribe(type, callback);
  }

  subscribeAll(callback) {
    return this.subscribe('*', callback);
  }

  unsubscribe(type, callback) {
    if (this.subscribers.has(type)) {
      this.subscribers.get(type).delete(callback);
      if (this.subscribers.get(type).size === 0) {
        this.subscribers.delete(type);
      }
    }
  }

  handleMessage(message) {
    if (!message || !message.type) {
      return;
    }

    const typeSubscribers = this.subscribers.get(message.type);
    if (typeSubscribers) {
      typeSubscribers.forEach(callback => {
        try {
          callback(message.payload, message.metadata);
        } catch (error) {
          console.error(`Error in subscriber for type "${message.type}":`, error);
        }
      });
    }

    const allSubscribers = this.subscribers.get('*');
    if (allSubscribers) {
      allSubscribers.forEach(callback => {
        try {
          callback(message.payload, { ...message.metadata, type: message.type });
        } catch (error) {
          console.error('Error in wildcard subscriber:', error);
        }
      });
    }
  }

  generateMessageId() {
    return `${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }

  getTabId() {
    if (!sessionStorage.getItem('tabId')) {
      sessionStorage.setItem('tabId', this.generateMessageId());
    }
    return sessionStorage.getItem('tabId');
  }

  close() {
    if (this.channel) {
      this.channel.close();
    }
    this.subscribers.clear();
  }
}

class SyncBusManager {
  constructor() {
    this.buses = new Map();
    this.defaultBus = null;
  }

  getBus(channelName = 'default') {
    if (channelName === 'default' && this.defaultBus) {
      return this.defaultBus;
    }

    if (!this.buses.has(channelName)) {
      const bus = new SyncBus(channelName);
      this.buses.set(channelName, bus);
      
      if (channelName === 'default') {
        this.defaultBus = bus;
      }
    }

    return this.buses.get(channelName);
  }

  closeAll() {
    this.buses.forEach(bus => bus.close());
    this.buses.clear();
    this.defaultBus = null;
  }
}

const syncBusManager = new SyncBusManager();

if (typeof window !== 'undefined') {
  window.SyncBus = SyncBus;
  window.SyncBusManager = SyncBusManager;
  window.syncBusManager = syncBusManager;
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { SyncBus, SyncBusManager, syncBusManager };
}
