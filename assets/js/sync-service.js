/**
 * Sync Service
 * Simulates real-time synchronization using localStorage and events
 * In production, this would use WebSockets or Server-Sent Events
 */

class SyncService {
  constructor(database) {
    this.db = database;
    this.listeners = new Map();
    this.pollingInterval = null;
    this.currentSession = null;
    this.currentQuestion = null;
    this.timer = null;
    this.init();
  }

  init() {
    // Listen for storage events from other tabs/windows
    window.addEventListener('storage', (e) => this.handleStorageEvent(e));
    
    // Start polling for changes
    this.startPolling();
  }

  startPolling() {
    // Poll every 2 seconds for demo purposes
    this.pollingInterval = setInterval(() => {
      this.checkForUpdates();
    }, 2000);
  }

  stopPolling() {
    if (this.pollingInterval) {
      clearInterval(this.pollingInterval);
      this.pollingInterval = null;
    }
  }

  handleStorageEvent(event) {
    if (event.key === 'sync_event') {
      const data = JSON.parse(event.newValue);
      this.emit(data.type, data.payload);
    }
  }

  broadcastEvent(type, payload) {
    const event = {
      type,
      payload,
      timestamp: Date.now()
    };
    
    localStorage.setItem('sync_event', JSON.stringify(event));
    
    // Also emit locally
    this.emit(type, payload);
  }

  on(event, callback) {
    if (!this.listeners.has(event)) {
      this.listeners.set(event, []);
    }
    this.listeners.get(event).push(callback);
  }

  off(event, callback) {
    if (!this.listeners.has(event)) return;
    
    const callbacks = this.listeners.get(event);
    const index = callbacks.indexOf(callback);
    if (index > -1) {
      callbacks.splice(index, 1);
    }
  }

  emit(event, data) {
    if (!this.listeners.has(event)) return;
    
    const callbacks = this.listeners.get(event);
    callbacks.forEach(callback => {
      try {
        callback(data);
      } catch (error) {
        console.error(`Error in ${event} listener:`, error);
      }
    });
  }

  checkForUpdates() {
    // Check for new clients
    this.updateClients();
  }

  updateClients() {
    const clients = this.db.getClients();
    this.emit('clients:updated', clients);
  }

  // Session Management
  startSession(sessionId, duration) {
    this.currentSession = sessionId;
    this.db.updateSessionStatus(sessionId, 'active');
    
    this.broadcastEvent('session:started', {
      sessionId,
      duration
    });
  }

  endSession() {
    if (this.currentSession) {
      this.db.updateSessionStatus(this.currentSession, 'completed');
      this.broadcastEvent('session:ended', {
        sessionId: this.currentSession
      });
      this.currentSession = null;
    }
  }

  // Question Management
  dispatchQuestion(questionId, duration) {
    this.currentQuestion = questionId;
    const question = this.db.getQuestion(questionId);
    
    // Start timer
    this.startQuestionTimer(duration);
    
    // Update client statuses
    const clients = this.db.getClients();
    clients.forEach(client => {
      this.db.updateClientStatus(client.client_id, 'answering');
    });
    
    this.broadcastEvent('question:dispatched', {
      questionId,
      question,
      duration,
      startTime: Date.now()
    });
  }

  startQuestionTimer(duration) {
    if (this.timer) {
      clearTimeout(this.timer);
    }

    this.timer = setTimeout(() => {
      this.lockQuestion();
    }, duration * 1000);
  }

  lockQuestion() {
    if (this.currentQuestion) {
      this.broadcastEvent('question:locked', {
        questionId: this.currentQuestion
      });
      
      // Update client statuses
      const clients = this.db.getClients();
      clients.forEach(client => {
        this.db.updateClientStatus(client.client_id, 'waiting');
      });
    }
  }

  showResults(questionId) {
    const answers = this.db.getAnswersForQuestion(questionId);
    const question = this.db.getQuestion(questionId);
    
    this.broadcastEvent('results:show', {
      questionId,
      question,
      answers
    });
  }

  showLeaderboard(sessionId) {
    const leaderboard = this.db.getLeaderboard(sessionId);
    
    this.broadcastEvent('leaderboard:show', {
      sessionId,
      leaderboard
    });
  }

  // Client Management
  registerClient(clientId, nickname) {
    this.db.addClient(clientId, nickname);
    
    this.broadcastEvent('client:joined', {
      clientId,
      nickname
    });
    
    this.updateClients();
  }

  removeClient(clientId) {
    this.db.run('DELETE FROM clients WHERE client_id = ?', [clientId]);
    this.db.save();
    
    this.broadcastEvent('client:left', {
      clientId
    });
    
    this.updateClients();
  }

  // Answer Submission
  submitAnswer(clientId, questionId, answerIndex) {
    const question = this.db.getQuestion(questionId);
    const isCorrect = question.correct_answer === answerIndex;
    
    this.db.recordAnswer(clientId, questionId, answerIndex, isCorrect);
    this.db.updateClientStatus(clientId, 'answered');
    
    this.broadcastEvent('answer:submitted', {
      clientId,
      questionId,
      answerIndex,
      isCorrect
    });
    
    this.updateClients();
  }

  // Reset
  resetSession() {
    this.currentSession = null;
    this.currentQuestion = null;
    
    if (this.timer) {
      clearTimeout(this.timer);
      this.timer = null;
    }
    
    this.db.resetSession();
    
    this.broadcastEvent('session:reset', {});
    this.updateClients();
  }

  resetAll() {
    this.currentSession = null;
    this.currentQuestion = null;
    
    if (this.timer) {
      clearTimeout(this.timer);
      this.timer = null;
    }
    
    this.db.resetAll();
    
    this.broadcastEvent('data:reset', {});
  }

  // Generate mock clients for demo
  generateMockClients(count = 5) {
    const names = [
      'Alice', 'Bob', 'Charlie', 'Diana', 'Eve',
      'Frank', 'Grace', 'Henry', 'Iris', 'Jack',
      'Kate', 'Liam', 'Mia', 'Noah', 'Olivia'
    ];
    
    const statuses = ['waiting', 'online', 'answering', 'answered'];
    
    for (let i = 0; i < count; i++) {
      const name = names[i % names.length];
      const clientId = `client_${Date.now()}_${i}`;
      const status = statuses[Math.floor(Math.random() * statuses.length)];
      
      this.db.addClient(clientId, name);
      this.db.updateClientStatus(clientId, status);
    }
    
    this.updateClients();
  }
}

window.SyncService = SyncService;
