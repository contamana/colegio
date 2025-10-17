/**
 * StateAPI - Utility APIs for subscribing to state updates and dispatching actions
 * Provides high-level interface for admin/client to interact with session state
 */

class StateAPI {
  constructor(stateManager) {
    this.stateManager = stateManager;
    this.subscriptions = [];
  }

  startSession(sessionId) {
    return this.stateManager.dispatch({
      type: ActionType.SESSION_STARTED,
      sessionId
    });
  }

  endSession(sessionId) {
    return this.stateManager.dispatch({
      type: ActionType.SESSION_ENDED,
      sessionId
    });
  }

  resetSession(sessionId) {
    return this.stateManager.dispatch({
      type: ActionType.SESSION_RESET,
      sessionId
    });
  }

  startQuestion(sessionId, questionIndex, timer = null) {
    return this.stateManager.dispatch({
      type: ActionType.QUESTION_STARTED,
      sessionId,
      questionIndex,
      timer
    });
  }

  revealQuestion(sessionId) {
    return this.stateManager.dispatch({
      type: ActionType.QUESTION_REVEALED,
      sessionId
    });
  }

  completeQuestion(sessionId) {
    return this.stateManager.dispatch({
      type: ActionType.QUESTION_COMPLETED,
      sessionId
    });
  }

  joinClient(sessionId, clientId, clientData) {
    return this.stateManager.dispatch({
      type: ActionType.CLIENT_JOINED,
      sessionId,
      clientId,
      clientData
    });
  }

  leaveClient(sessionId, clientId) {
    return this.stateManager.dispatch({
      type: ActionType.CLIENT_LEFT,
      sessionId,
      clientId
    });
  }

  submitAnswer(sessionId, clientId, questionId, answer) {
    return this.stateManager.dispatch({
      type: ActionType.CLIENT_ANSWERED,
      sessionId,
      clientId,
      questionId,
      answer
    });
  }

  updateClientScore(sessionId, clientId, score, stars) {
    return this.stateManager.dispatch({
      type: ActionType.CLIENT_SCORE_UPDATED,
      sessionId,
      clientId,
      score,
      stars
    });
  }

  updateClientStatus(sessionId, clientId, status) {
    return this.stateManager.dispatch({
      type: ActionType.CLIENT_STATUS_CHANGED,
      sessionId,
      clientId,
      status
    });
  }

  startTimer(sessionId, duration, timerType = 'question') {
    return this.stateManager.dispatch({
      type: ActionType.TIMER_STARTED,
      sessionId,
      duration,
      timerType
    });
  }

  onSessionStarted(callback) {
    const unsubscribe = this.stateManager.subscribe(ActionType.SESSION_STARTED, callback);
    this.subscriptions.push(unsubscribe);
    return unsubscribe;
  }

  onSessionEnded(callback) {
    const unsubscribe = this.stateManager.subscribe(ActionType.SESSION_ENDED, callback);
    this.subscriptions.push(unsubscribe);
    return unsubscribe;
  }

  onSessionReset(callback) {
    const unsubscribe = this.stateManager.subscribe(ActionType.SESSION_RESET, callback);
    this.subscriptions.push(unsubscribe);
    return unsubscribe;
  }

  onQuestionStarted(callback) {
    const unsubscribe = this.stateManager.subscribe(ActionType.QUESTION_STARTED, callback);
    this.subscriptions.push(unsubscribe);
    return unsubscribe;
  }

  onQuestionRevealed(callback) {
    const unsubscribe = this.stateManager.subscribe(ActionType.QUESTION_REVEALED, callback);
    this.subscriptions.push(unsubscribe);
    return unsubscribe;
  }

  onQuestionCompleted(callback) {
    const unsubscribe = this.stateManager.subscribe(ActionType.QUESTION_COMPLETED, callback);
    this.subscriptions.push(unsubscribe);
    return unsubscribe;
  }

  onClientJoined(callback) {
    const unsubscribe = this.stateManager.subscribe(ActionType.CLIENT_JOINED, callback);
    this.subscriptions.push(unsubscribe);
    return unsubscribe;
  }

  onClientLeft(callback) {
    const unsubscribe = this.stateManager.subscribe(ActionType.CLIENT_LEFT, callback);
    this.subscriptions.push(unsubscribe);
    return unsubscribe;
  }

  onClientAnswered(callback) {
    const unsubscribe = this.stateManager.subscribe(ActionType.CLIENT_ANSWERED, callback);
    this.subscriptions.push(unsubscribe);
    return unsubscribe;
  }

  onClientScoreUpdated(callback) {
    const unsubscribe = this.stateManager.subscribe(ActionType.CLIENT_SCORE_UPDATED, callback);
    this.subscriptions.push(unsubscribe);
    return unsubscribe;
  }

  onClientStatusChanged(callback) {
    const unsubscribe = this.stateManager.subscribe(ActionType.CLIENT_STATUS_CHANGED, callback);
    this.subscriptions.push(unsubscribe);
    return unsubscribe;
  }

  onTimerStarted(callback) {
    const unsubscribe = this.stateManager.subscribe(ActionType.TIMER_STARTED, callback);
    this.subscriptions.push(unsubscribe);
    return unsubscribe;
  }

  onTimerUpdated(callback) {
    const unsubscribe = this.stateManager.subscribe(ActionType.TIMER_UPDATED, callback);
    this.subscriptions.push(unsubscribe);
    return unsubscribe;
  }

  onTimerExpired(callback) {
    const unsubscribe = this.stateManager.subscribe(ActionType.TIMER_EXPIRED, callback);
    this.subscriptions.push(unsubscribe);
    return unsubscribe;
  }

  onStateSync(callback) {
    const unsubscribe = this.stateManager.subscribe(ActionType.STATE_SYNC, callback);
    this.subscriptions.push(unsubscribe);
    return unsubscribe;
  }

  onAnyAction(callback) {
    const unsubscribe = this.stateManager.subscribeToAll(callback);
    this.subscriptions.push(unsubscribe);
    return unsubscribe;
  }

  getSession(sessionId = null) {
    if (sessionId) {
      return this.stateManager.getSession(sessionId);
    }
    return this.stateManager.getCurrentSession();
  }

  getClient(sessionId, clientId) {
    const session = this.stateManager.getSession(sessionId);
    return session ? session.getClient(clientId) : null;
  }

  getLeaderboard(sessionId = null) {
    const session = sessionId 
      ? this.stateManager.getSession(sessionId)
      : this.stateManager.getCurrentSession();
    
    return session ? session.getLeaderboard() : [];
  }

  getAnsweredCount(sessionId = null) {
    const session = sessionId 
      ? this.stateManager.getSession(sessionId)
      : this.stateManager.getCurrentSession();
    
    return session ? session.getAnsweredCount() : 0;
  }

  getCurrentQuestion(sessionId = null) {
    const session = sessionId 
      ? this.stateManager.getSession(sessionId)
      : this.stateManager.getCurrentSession();
    
    return session ? session.currentQuestion : null;
  }

  getTimer(sessionId = null) {
    const session = sessionId 
      ? this.stateManager.getSession(sessionId)
      : this.stateManager.getCurrentSession();
    
    return session ? session.timer : null;
  }

  syncState(sessionId = null) {
    const targetSessionId = sessionId || this.stateManager.currentSessionId;
    if (targetSessionId) {
      this.stateManager.syncState(targetSessionId);
    }
  }

  unsubscribeAll() {
    this.subscriptions.forEach(unsubscribe => unsubscribe());
    this.subscriptions = [];
  }
}

class StateAPIFactory {
  static create(dbService = null, channelName = 'quiz_sync_channel') {
    const syncBus = window.syncBusManager ? 
      window.syncBusManager.getBus(channelName) : 
      new SyncBus(channelName);
    
    const stateManager = new SessionStateManager(syncBus, dbService);
    const stateAPI = new StateAPI(stateManager);
    
    return {
      api: stateAPI,
      manager: stateManager,
      syncBus
    };
  }

  static createWithExisting(stateManager) {
    return new StateAPI(stateManager);
  }
}

if (typeof window !== 'undefined') {
  window.StateAPI = StateAPI;
  window.StateAPIFactory = StateAPIFactory;
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    StateAPI,
    StateAPIFactory
  };
}
