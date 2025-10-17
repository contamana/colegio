/**
 * SessionState - Comprehensive session state model and manager
 * Represents admin control flow, active questions, timers, and client statuses
 */

const SessionPhase = {
  CREATED: 'created',
  WAITING: 'waiting',
  ACTIVE: 'active',
  QUESTION: 'question',
  REVEALING: 'revealing',
  RESULTS: 'results',
  ENDED: 'ended'
};

const ClientStatus = {
  CONNECTED: 'connected',
  DISCONNECTED: 'disconnected',
  ANSWERING: 'answering',
  ANSWERED: 'answered',
  WAITING: 'waiting'
};

const ActionType = {
  SESSION_CREATED: 'session:created',
  SESSION_STARTED: 'session:started',
  SESSION_ENDED: 'session:ended',
  SESSION_RESET: 'session:reset',
  QUESTION_STARTED: 'question:started',
  QUESTION_REVEALED: 'question:revealed',
  QUESTION_COMPLETED: 'question:completed',
  CLIENT_JOINED: 'client:joined',
  CLIENT_LEFT: 'client:left',
  CLIENT_ANSWERED: 'client:answered',
  CLIENT_SCORE_UPDATED: 'client:score_updated',
  CLIENT_STATUS_CHANGED: 'client:status_changed',
  TIMER_STARTED: 'timer:started',
  TIMER_UPDATED: 'timer:updated',
  TIMER_EXPIRED: 'timer:expired',
  STATE_SYNC: 'state:sync'
};

class SessionState {
  constructor(sessionId) {
    this.sessionId = sessionId;
    this.phase = SessionPhase.CREATED;
    this.createdAt = Date.now();
    this.startedAt = null;
    this.endedAt = null;
    
    this.questions = [];
    this.currentQuestionIndex = -1;
    this.currentQuestion = null;
    
    this.timer = {
      active: false,
      startedAt: null,
      duration: 0,
      remaining: 0,
      type: null
    };
    
    this.clients = new Map();
    
    this.metadata = {
      totalQuestions: 0,
      completedQuestions: 0,
      participantCount: 0
    };
  }

  static fromJSON(json) {
    const state = new SessionState(json.sessionId);
    Object.assign(state, json);
    
    if (json.clients) {
      state.clients = new Map(Object.entries(json.clients));
    }
    
    return state;
  }

  toJSON() {
    return {
      sessionId: this.sessionId,
      phase: this.phase,
      createdAt: this.createdAt,
      startedAt: this.startedAt,
      endedAt: this.endedAt,
      questions: this.questions,
      currentQuestionIndex: this.currentQuestionIndex,
      currentQuestion: this.currentQuestion,
      timer: this.timer,
      clients: Object.fromEntries(this.clients),
      metadata: this.metadata
    };
  }

  setPhase(phase) {
    this.phase = phase;
    
    if (phase === SessionPhase.ACTIVE && !this.startedAt) {
      this.startedAt = Date.now();
    } else if (phase === SessionPhase.ENDED && !this.endedAt) {
      this.endedAt = Date.now();
    }
  }

  addQuestion(question) {
    this.questions.push(question);
    this.metadata.totalQuestions = this.questions.length;
  }

  setCurrentQuestion(index) {
    this.currentQuestionIndex = index;
    if (index >= 0 && index < this.questions.length) {
      this.currentQuestion = this.questions[index];
    } else {
      this.currentQuestion = null;
    }
  }

  addClient(clientId, clientData) {
    this.clients.set(clientId, {
      id: clientId,
      username: clientData.username,
      score: clientData.score || 0,
      stars: clientData.stars || 0,
      status: ClientStatus.CONNECTED,
      joinedAt: Date.now(),
      lastActiveAt: Date.now(),
      answers: new Map(),
      hasAnsweredCurrent: false
    });
    this.metadata.participantCount = this.clients.size;
  }

  removeClient(clientId) {
    this.clients.delete(clientId);
    this.metadata.participantCount = this.clients.size;
  }

  updateClient(clientId, updates) {
    const client = this.clients.get(clientId);
    if (client) {
      Object.assign(client, updates);
      client.lastActiveAt = Date.now();
    }
  }

  getClient(clientId) {
    return this.clients.get(clientId);
  }

  recordAnswer(clientId, questionId, answer) {
    const client = this.clients.get(clientId);
    if (client) {
      client.answers.set(questionId, answer);
      client.hasAnsweredCurrent = true;
      client.status = ClientStatus.ANSWERED;
    }
  }

  resetClientAnswers() {
    this.clients.forEach(client => {
      client.hasAnsweredCurrent = false;
      client.status = ClientStatus.WAITING;
    });
  }

  startTimer(duration, type = 'question') {
    this.timer = {
      active: true,
      startedAt: Date.now(),
      duration,
      remaining: duration,
      type
    };
  }

  updateTimer() {
    if (this.timer.active) {
      const elapsed = Date.now() - this.timer.startedAt;
      this.timer.remaining = Math.max(0, this.timer.duration - elapsed);
      
      if (this.timer.remaining === 0) {
        this.timer.active = false;
      }
    }
  }

  stopTimer() {
    this.timer.active = false;
    this.timer.remaining = 0;
  }

  getLeaderboard() {
    return Array.from(this.clients.values())
      .sort((a, b) => b.score - a.score || a.username.localeCompare(b.username))
      .map((client, index) => ({
        rank: index + 1,
        id: client.id,
        username: client.username,
        score: client.score,
        stars: client.stars
      }));
  }

  getAnsweredCount() {
    return Array.from(this.clients.values()).filter(c => c.hasAnsweredCurrent).length;
  }

  reset() {
    this.phase = SessionPhase.CREATED;
    this.startedAt = null;
    this.endedAt = null;
    this.currentQuestionIndex = -1;
    this.currentQuestion = null;
    this.stopTimer();
    this.clients.clear();
    this.metadata.participantCount = 0;
    this.metadata.completedQuestions = 0;
  }
}

class SessionStateManager {
  constructor(syncBus, dbService) {
    this.syncBus = syncBus;
    this.dbService = dbService;
    this.states = new Map();
    this.currentSessionId = null;
    this.subscribers = new Map();
    
    this.setupSyncListeners();
  }

  setupSyncListeners() {
    this.syncBus.subscribeAll((payload, metadata) => {
      const action = {
        type: metadata.type,
        payload,
        metadata
      };
      
      this.notifySubscribers(action);
    });
  }

  createSession(sessionId, initialData = {}) {
    const state = new SessionState(sessionId);
    Object.assign(state, initialData);
    
    this.states.set(sessionId, state);
    this.currentSessionId = sessionId;
    
    this.dispatch({
      type: ActionType.SESSION_CREATED,
      sessionId,
      state: state.toJSON()
    });
    
    return state;
  }

  getSession(sessionId) {
    return this.states.get(sessionId);
  }

  getCurrentSession() {
    return this.currentSessionId ? this.getSession(this.currentSessionId) : null;
  }

  dispatch(action) {
    const { type, sessionId, ...payload } = action;
    const targetSessionId = sessionId || this.currentSessionId;
    
    if (!targetSessionId) {
      console.warn('No session ID provided for action:', type);
      return;
    }
    
    const state = this.getSession(targetSessionId);
    if (!state) {
      console.warn('Session not found:', targetSessionId);
      return;
    }
    
    this.applyAction(state, type, payload);
    
    this.syncBus.publish(type, {
      sessionId: targetSessionId,
      ...payload
    });
    
    this.persistState(state);
  }

  applyAction(state, type, payload) {
    switch (type) {
      case ActionType.SESSION_STARTED:
        state.setPhase(SessionPhase.ACTIVE);
        break;
        
      case ActionType.SESSION_ENDED:
        state.setPhase(SessionPhase.ENDED);
        break;
        
      case ActionType.SESSION_RESET:
        state.reset();
        break;
        
      case ActionType.QUESTION_STARTED:
        state.setPhase(SessionPhase.QUESTION);
        state.setCurrentQuestion(payload.questionIndex);
        state.resetClientAnswers();
        if (payload.timer) {
          state.startTimer(payload.timer);
        }
        break;
        
      case ActionType.QUESTION_REVEALED:
        state.setPhase(SessionPhase.REVEALING);
        state.stopTimer();
        break;
        
      case ActionType.QUESTION_COMPLETED:
        state.setPhase(SessionPhase.RESULTS);
        state.metadata.completedQuestions++;
        break;
        
      case ActionType.CLIENT_JOINED:
        state.addClient(payload.clientId, payload.clientData);
        break;
        
      case ActionType.CLIENT_LEFT:
        state.removeClient(payload.clientId);
        break;
        
      case ActionType.CLIENT_ANSWERED:
        state.recordAnswer(payload.clientId, payload.questionId, payload.answer);
        break;
        
      case ActionType.CLIENT_SCORE_UPDATED:
        state.updateClient(payload.clientId, {
          score: payload.score,
          stars: payload.stars
        });
        break;
        
      case ActionType.CLIENT_STATUS_CHANGED:
        state.updateClient(payload.clientId, {
          status: payload.status
        });
        break;
        
      case ActionType.TIMER_STARTED:
        state.startTimer(payload.duration, payload.timerType);
        break;
        
      case ActionType.TIMER_UPDATED:
        state.updateTimer();
        break;
        
      case ActionType.TIMER_EXPIRED:
        state.stopTimer();
        break;
        
      default:
        console.log('Unhandled action type:', type);
    }
  }

  subscribe(actionType, callback) {
    if (!this.subscribers.has(actionType)) {
      this.subscribers.set(actionType, new Set());
    }
    
    this.subscribers.get(actionType).add(callback);
    
    return () => this.unsubscribe(actionType, callback);
  }

  subscribeToAll(callback) {
    return this.subscribe('*', callback);
  }

  unsubscribe(actionType, callback) {
    if (this.subscribers.has(actionType)) {
      this.subscribers.get(actionType).delete(callback);
    }
  }

  notifySubscribers(action) {
    const typeSubscribers = this.subscribers.get(action.type);
    if (typeSubscribers) {
      typeSubscribers.forEach(callback => {
        try {
          callback(action);
        } catch (error) {
          console.error(`Error in subscriber for action "${action.type}":`, error);
        }
      });
    }
    
    const allSubscribers = this.subscribers.get('*');
    if (allSubscribers) {
      allSubscribers.forEach(callback => {
        try {
          callback(action);
        } catch (error) {
          console.error('Error in wildcard subscriber:', error);
        }
      });
    }
  }

  async persistState(state) {
    if (!this.dbService || !this.dbService.isInitialized) {
      return;
    }
    
    try {
      const sessionData = {
        id: state.sessionId,
        state: state.phase,
        createdAt: state.createdAt,
        startedAt: state.startedAt,
        endedAt: state.endedAt,
        questionCount: state.metadata.totalQuestions,
        currentQuestionIndex: state.currentQuestionIndex
      };
      
      this.dbService.saveSession(sessionData);
    } catch (error) {
      console.error('Failed to persist state:', error);
    }
  }

  async loadStateFromDB(sessionId) {
    if (!this.dbService || !this.dbService.isInitialized) {
      throw new Error('Database service not initialized');
    }
    
    try {
      const sessionData = this.dbService.getSession(sessionId);
      if (!sessionData) {
        return null;
      }
      
      const state = new SessionState(sessionId);
      state.phase = sessionData.state;
      state.createdAt = sessionData.created_at;
      state.startedAt = sessionData.started_at;
      state.endedAt = sessionData.ended_at;
      state.currentQuestionIndex = sessionData.current_question_index;
      state.metadata.totalQuestions = sessionData.question_count;
      
      const questions = this.dbService.getQuestionsForSession(sessionId);
      state.questions = questions;
      
      if (state.currentQuestionIndex >= 0 && state.currentQuestionIndex < questions.length) {
        state.currentQuestion = questions[state.currentQuestionIndex];
      }
      
      const clients = this.dbService.getClientsForSession(sessionId);
      clients.forEach(clientData => {
        state.addClient(clientData.id, {
          username: clientData.username,
          score: clientData.score,
          stars: clientData.stars
        });
      });
      
      this.states.set(sessionId, state);
      this.currentSessionId = sessionId;
      
      return state;
    } catch (error) {
      console.error('Failed to load state from DB:', error);
      throw error;
    }
  }

  syncState(sessionId) {
    const state = this.getSession(sessionId);
    if (state) {
      this.syncBus.publish(ActionType.STATE_SYNC, {
        sessionId,
        state: state.toJSON()
      });
    }
  }
}

if (typeof window !== 'undefined') {
  window.SessionPhase = SessionPhase;
  window.ClientStatus = ClientStatus;
  window.ActionType = ActionType;
  window.SessionState = SessionState;
  window.SessionStateManager = SessionStateManager;
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    SessionPhase,
    ClientStatus,
    ActionType,
    SessionState,
    SessionStateManager
  };
}
