const CLIENT_EVENTS = {
  LOGIN: 'client:login',
  SUBMIT_ANSWER: 'client:submit_answer',
  REQUEST_STATE: 'client:request_state',
  PING: 'client:ping'
};

const SERVER_EVENTS = {
  LOGIN_SUCCESS: 'server:login_success',
  LOGIN_ERROR: 'server:login_error',
  STATE_UPDATE: 'server:state_update',
  SESSION_STATE_CHANGE: 'server:session_state_change',
  QUESTION_START: 'server:question_start',
  ANSWER_SUBMITTED: 'server:answer_submitted',
  QUESTION_RESULTS: 'server:question_results',
  FINAL_LEADERBOARD: 'server:final_leaderboard',
  RECONNECTED: 'server:reconnected',
  PONG: 'server:pong'
};

const SESSION_STATES = {
  LOBBY: 'LOBBY',
  WAITING: 'WAITING',
  QUESTION: 'QUESTION',
  QUESTION_RESULTS: 'QUESTION_RESULTS',
  FINAL_RESULTS: 'FINAL_RESULTS',
  ENDED: 'ENDED'
};

class QuizClient {
  constructor() {
    this.socket = null;
    this.sessionId = null;
    this.userId = null;
    this.username = null;
    this.currentState = null;
    this.currentQuestionId = null;
    this.hasAnswered = false;
    this.selectedAnswer = null;
    this.score = 0;
    this.stars = 0;
    this.reconnectAttempts = 0;
    this.maxReconnectAttempts = 10;
    this.db = null;

    this.initializeElements();
    this.initializeDatabase();
  }

  async initializeDatabase() {
    try {
      this.db = new DatabaseService();
      await this.db.initialize();
      await this.loadSavedSession();
      this.setupEventListeners();
      console.log('Client initialized with database support');
    } catch (error) {
      console.error('Failed to initialize database, falling back to localStorage:', error);
      this.db = null;
      this.loadSavedSession();
      this.setupEventListeners();
    }
  }

  initializeElements() {
    this.screens = {
      login: document.getElementById('login-screen'),
      waiting: document.getElementById('waiting-screen'),
      question: document.getElementById('question-screen'),
      results: document.getElementById('results-screen'),
      leaderboard: document.getElementById('leaderboard-screen')
    };

    this.elements = {
      loginForm: document.getElementById('login-form'),
      sessionIdInput: document.getElementById('session-id'),
      usernameInput: document.getElementById('username'),
      loginError: document.getElementById('login-error'),
      displayUsername: document.getElementById('display-username'),
      participantCount: document.getElementById('participant-count'),
      connectionStatus: document.getElementById('connection-status'),
      questionNumber: document.getElementById('question-number'),
      totalQuestions: document.getElementById('total-questions'),
      userStars: document.getElementById('user-stars'),
      userScore: document.getElementById('user-score'),
      questionText: document.getElementById('question-text'),
      answerOptions: document.getElementById('answer-options'),
      answerStatus: document.getElementById('answer-status'),
      answerFeedback: document.getElementById('answer-feedback'),
      resultsScore: document.getElementById('results-score'),
      resultsStars: document.getElementById('results-stars'),
      personalRanking: document.getElementById('personal-ranking'),
      leaderboardList: document.getElementById('leaderboard-list'),
      disconnectedOverlay: document.getElementById('disconnected-overlay')
    };
  }

  async loadSavedSession() {
    if (this.db) {
      try {
        if (this.userId) {
          const client = this.db.getClient(this.userId);
          if (client) {
            this.sessionId = client.sessionId;
            this.userId = client.id;
            this.username = client.username;
            this.score = client.score;
            this.stars = client.stars;
          }
        }
      } catch (error) {
        console.error('Error loading session from database:', error);
      }
    } else {
      const savedSession = localStorage.getItem('quizSession');
      if (savedSession) {
        try {
          const data = JSON.parse(savedSession);
          this.sessionId = data.sessionId;
          this.userId = data.userId;
          this.username = data.username;
        } catch (e) {
          localStorage.removeItem('quizSession');
        }
      }
    }

    const urlParams = new URLSearchParams(window.location.search);
    const sessionIdParam = urlParams.get('session');
    if (sessionIdParam) {
      this.elements.sessionIdInput.value = sessionIdParam;
    }
  }

  saveSession() {
    if (this.sessionId && this.userId && this.username) {
      if (this.db) {
        try {
          const session = this.db.getSession(this.sessionId);
          if (!session) {
            this.db.saveSession({
              id: this.sessionId,
              state: this.currentState || SESSION_STATES.LOBBY,
              createdAt: Date.now(),
              questionCount: 0,
              currentQuestionIndex: -1
            });
          }

          this.db.saveClient({
            id: this.userId,
            sessionId: this.sessionId,
            username: this.username,
            score: this.score,
            stars: this.stars,
            joinedAt: Date.now(),
            lastActiveAt: Date.now()
          });
        } catch (error) {
          console.error('Error saving session to database:', error);
          localStorage.setItem('quizSession', JSON.stringify({
            sessionId: this.sessionId,
            userId: this.userId,
            username: this.username
          }));
        }
      } else {
        localStorage.setItem('quizSession', JSON.stringify({
          sessionId: this.sessionId,
          userId: this.userId,
          username: this.username
        }));
      }
    }
  }

  setupEventListeners() {
    this.elements.loginForm.addEventListener('submit', (e) => {
      e.preventDefault();
      this.handleLogin();
    });
  }

  connectSocket() {
    this.socket = io({
      reconnection: true,
      reconnectionDelay: 1000,
      reconnectionAttempts: this.maxReconnectAttempts
    });

    this.socket.on('connect', () => {
      console.log('Connected to server');
      this.hideDisconnectedOverlay();
      this.reconnectAttempts = 0;

      if (this.sessionId && this.userId) {
        this.attemptReconnect();
      }
    });

    this.socket.on('disconnect', (reason) => {
      console.log('Disconnected from server:', reason);
      this.showDisconnectedOverlay();
    });

    this.socket.on('connect_error', (error) => {
      console.error('Connection error:', error);
      this.reconnectAttempts++;
      
      if (this.reconnectAttempts >= this.maxReconnectAttempts) {
        this.showError('Unable to connect to server. Please refresh the page.');
      }
    });

    this.socket.on(SERVER_EVENTS.LOGIN_SUCCESS, (data) => {
      this.handleLoginSuccess(data);
    });

    this.socket.on(SERVER_EVENTS.LOGIN_ERROR, (data) => {
      this.showError(data.error);
    });

    this.socket.on(SERVER_EVENTS.RECONNECTED, (data) => {
      this.handleReconnected(data);
    });

    this.socket.on(SERVER_EVENTS.STATE_UPDATE, (data) => {
      this.handleStateUpdate(data);
    });

    this.socket.on(SERVER_EVENTS.SESSION_STATE_CHANGE, (data) => {
      this.handleSessionStateChange(data);
    });

    this.socket.on(SERVER_EVENTS.QUESTION_START, (data) => {
      this.handleQuestionStart(data);
    });

    this.socket.on(SERVER_EVENTS.ANSWER_SUBMITTED, (data) => {
      this.handleAnswerSubmitted(data);
    });

    this.socket.on(SERVER_EVENTS.QUESTION_RESULTS, (data) => {
      this.handleQuestionResults(data);
    });

    this.socket.on(SERVER_EVENTS.FINAL_LEADERBOARD, (data) => {
      this.handleFinalLeaderboard(data);
    });

    this.socket.on('error', (data) => {
      console.error('Server error:', data.message);
    });
  }

  handleLogin() {
    const sessionId = this.elements.sessionIdInput.value.trim();
    const username = this.elements.usernameInput.value.trim();

    if (!sessionId || !username) {
      this.showError('Please fill in all fields');
      return;
    }

    this.sessionId = sessionId;
    this.username = username;

    if (!this.socket) {
      this.connectSocket();
    }

    this.socket.emit(CLIENT_EVENTS.LOGIN, {
      sessionId,
      username,
      userId: this.userId
    });
  }

  attemptReconnect() {
    this.socket.emit(CLIENT_EVENTS.LOGIN, {
      sessionId: this.sessionId,
      username: this.username,
      userId: this.userId
    });
  }

  handleLoginSuccess(data) {
    this.userId = data.participant.id;
    this.username = data.participant.username;
    this.score = data.participant.score;
    this.stars = data.participant.stars;

    this.saveSession();

    this.elements.displayUsername.textContent = this.username;
    this.updateScoreDisplay();

    if (data.state) {
      this.currentState = data.state.state;
      this.navigateToStateScreen(data.state);
    } else {
      this.showScreen('waiting');
    }
  }

  handleReconnected(data) {
    console.log('Reconnected successfully');
    
    if (data.participant) {
      this.score = data.participant.score;
      this.stars = data.participant.stars;
      this.updateScoreDisplay();
    }

    if (data.state) {
      this.currentState = data.state.state;
      this.navigateToStateScreen(data.state);
    }

    this.hideDisconnectedOverlay();
  }

  navigateToStateScreen(state) {
    switch (state.state) {
      case SESSION_STATES.LOBBY:
      case SESSION_STATES.WAITING:
        this.showScreen('waiting');
        if (state.participantCount !== undefined) {
          this.elements.participantCount.textContent = state.participantCount;
        }
        break;

      case SESSION_STATES.QUESTION:
        if (state.currentQuestion) {
          this.handleQuestionStart({ question: state.currentQuestion });
          if (state.participant && state.participant.hasAnswered) {
            this.hasAnswered = true;
            this.disableAnswerOptions();
            this.showAnswerStatus('Answer submitted! Waiting for results...');
          }
        }
        break;

      case SESSION_STATES.QUESTION_RESULTS:
        this.showScreen('results');
        break;

      case SESSION_STATES.FINAL_RESULTS:
        this.showScreen('leaderboard');
        break;

      default:
        this.showScreen('waiting');
    }
  }

  handleStateUpdate(data) {
    if (data.participantCount !== undefined) {
      this.elements.participantCount.textContent = data.participantCount;
    }

    if (data.answeredCount !== undefined && data.totalParticipants !== undefined) {
      this.elements.connectionStatus.textContent = 
        `${data.answeredCount} of ${data.totalParticipants} participants have answered`;
    }
  }

  handleSessionStateChange(data) {
    this.currentState = data.state;

    if (data.state === SESSION_STATES.WAITING) {
      this.showScreen('waiting');
      if (data.participantCount !== undefined) {
        this.elements.participantCount.textContent = data.participantCount;
      }
    }
  }

  handleQuestionStart(data) {
    const question = data.question;
    this.hasAnswered = false;
    this.selectedAnswer = null;
    this.currentState = SESSION_STATES.QUESTION;
    this.currentQuestionId = question.id;

    this.elements.questionNumber.textContent = question.questionNumber || 1;
    this.elements.totalQuestions.textContent = question.totalQuestions || 1;
    this.elements.questionText.textContent = question.text;

    if (this.db && this.sessionId) {
      try {
        this.db.updateSessionState(this.sessionId, SESSION_STATES.QUESTION);
        this.db.updateSessionQuestionIndex(this.sessionId, (question.questionNumber || 1) - 1);

        this.db.saveQuestion({
          id: question.id,
          sessionId: this.sessionId,
          questionIndex: (question.questionNumber || 1) - 1,
          text: question.text,
          options: question.options,
          correctAnswer: '',
          createdAt: Date.now()
        });
      } catch (error) {
        console.error('Error saving question to database:', error);
      }
    }

    this.elements.answerOptions.innerHTML = '';
    this.elements.answerStatus.classList.remove('show');

    question.options.forEach((option) => {
      const button = document.createElement('button');
      button.className = 'answer-option';
      button.textContent = option.text;
      button.dataset.answerId = option.id;
      
      button.addEventListener('click', () => {
        if (!this.hasAnswered) {
          this.submitAnswer(option.id);
        }
      });

      this.elements.answerOptions.appendChild(button);
    });

    this.showScreen('question');
  }

  submitAnswer(answerId) {
    if (this.hasAnswered) return;

    this.hasAnswered = true;
    this.selectedAnswer = answerId;

    this.socket.emit(CLIENT_EVENTS.SUBMIT_ANSWER, { answerId });

    const buttons = this.elements.answerOptions.querySelectorAll('.answer-option');
    buttons.forEach(btn => {
      if (btn.dataset.answerId === answerId) {
        btn.classList.add('selected');
      }
    });

    this.disableAnswerOptions();
    this.showAnswerStatus('Answer submitted! Waiting for results...');
  }

  disableAnswerOptions() {
    const buttons = this.elements.answerOptions.querySelectorAll('.answer-option');
    buttons.forEach(btn => {
      btn.disabled = true;
    });
  }

  handleAnswerSubmitted(data) {
    console.log('Answer submitted successfully');
  }

  handleQuestionResults(data) {
    const correctAnswerId = data.correctAnswerId;
    const userAnswer = data.answers.find(a => a.userId === this.userId);

    if (userAnswer) {
      this.score = userAnswer.score;
      if (userAnswer.correct) {
        this.stars++;
      }

      if (this.db && this.userId && this.currentQuestionId) {
        try {
          const pointsEarned = userAnswer.correct ? 100 : 0;
          this.db.saveSubmission({
            clientId: this.userId,
            questionId: this.currentQuestionId,
            answerId: userAnswer.answerId || this.selectedAnswer,
            isCorrect: userAnswer.correct,
            submittedAt: Date.now(),
            pointsEarned: pointsEarned
          });

          this.db.updateClientScore(this.userId, this.score, this.stars);
        } catch (error) {
          console.error('Error saving submission to database:', error);
        }
      }
    }

    this.updateScoreDisplay();

    const buttons = this.elements.answerOptions.querySelectorAll('.answer-option');
    buttons.forEach(btn => {
      const answerId = btn.dataset.answerId;
      
      if (answerId === correctAnswerId) {
        btn.classList.add('correct');
        btn.classList.remove('selected');
      } else if (answerId === this.selectedAnswer) {
        btn.classList.add('incorrect');
        btn.classList.remove('selected');
      }
    });

    setTimeout(() => {
      this.showResultsFeedback(userAnswer && userAnswer.correct);
    }, 2000);
  }

  showResultsFeedback(isCorrect) {
    this.elements.answerFeedback.className = 'answer-feedback ' + (isCorrect ? 'correct' : 'incorrect');
    this.elements.answerFeedback.innerHTML = isCorrect 
      ? '✅ Correct! Well done!' 
      : '❌ Incorrect. Better luck next time!';

    this.elements.resultsScore.textContent = this.score;
    this.elements.resultsStars.textContent = '⭐ ' + this.stars;

    this.showScreen('results');
  }

  handleFinalLeaderboard(data) {
    const leaderboard = data.leaderboard;

    const userEntry = leaderboard.find(entry => entry.userId === this.userId);

    if (userEntry) {
      this.elements.personalRanking.innerHTML = `
        <h3>Your Final Ranking</h3>
        <div class="rank">#${userEntry.rank}</div>
        <div class="details">
          <div>Score: ${userEntry.score}</div>
          <div>Stars: ⭐ ${userEntry.stars}</div>
        </div>
      `;
    }

    this.elements.leaderboardList.innerHTML = '';

    leaderboard.forEach((entry, index) => {
      const item = document.createElement('div');
      item.className = 'leaderboard-item';
      
      if (index === 0) item.classList.add('top-1');
      else if (index === 1) item.classList.add('top-2');
      else if (index === 2) item.classList.add('top-3');
      
      if (entry.userId === this.userId) {
        item.classList.add('current-user');
      }

      item.innerHTML = `
        <div class="leaderboard-left">
          <div class="rank-badge">#${entry.rank}</div>
          <div class="leaderboard-username">${this.escapeHtml(entry.username)}</div>
        </div>
        <div class="leaderboard-right">
          <div class="leaderboard-stars">⭐ ${entry.stars}</div>
          <div class="leaderboard-score">${entry.score}</div>
        </div>
      `;

      this.elements.leaderboardList.appendChild(item);
    });

    this.showScreen('leaderboard');
  }

  updateScoreDisplay() {
    this.elements.userStars.textContent = '⭐ ' + this.stars;
    this.elements.userScore.textContent = 'Score: ' + this.score;
  }

  showScreen(screenName) {
    Object.keys(this.screens).forEach(key => {
      this.screens[key].classList.remove('active');
    });

    if (this.screens[screenName]) {
      this.screens[screenName].classList.add('active');
    }
  }

  showError(message) {
    this.elements.loginError.textContent = message;
    this.elements.loginError.classList.add('show');

    setTimeout(() => {
      this.elements.loginError.classList.remove('show');
    }, 5000);
  }

  showAnswerStatus(message) {
    this.elements.answerStatus.textContent = message;
    this.elements.answerStatus.classList.add('show', 'success');
  }

  showDisconnectedOverlay() {
    this.elements.disconnectedOverlay.classList.add('show');
  }

  hideDisconnectedOverlay() {
    this.elements.disconnectedOverlay.classList.remove('show');
  }

  escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
  }
}

document.addEventListener('DOMContentLoaded', () => {
  const client = new QuizClient();
  window.quizClient = client;
});
