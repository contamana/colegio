/**
 * Admin Dashboard Controller
 * Manages all admin functionality including session control, questions, and results
 */

class AdminController {
  constructor() {
    this.db = null;
    this.syncService = null;
    this.currentSession = null;
    this.currentQuestion = null;
    this.questionTimer = null;
    this.questionDuration = 60;
    this.init();
  }

  async init() {
    try {
      // Check authentication
      this.checkAuth();

      // Initialize database
      this.db = new Database();
      await this.db.initialize();

      // Initialize sync service
      this.syncService = new SyncService(this.db);

      // Setup event listeners
      this.setupEventListeners();
      this.setupSyncListeners();

      // Load initial data
      this.loadCurrentSession();
      this.loadQuestions();
      this.loadClients();

      console.log('Admin controller initialized');
    } catch (error) {
      console.error('Initialization error:', error);
      alert('Failed to initialize admin panel. Please refresh the page.');
    }
  }

  checkAuth() {
    const session = localStorage.getItem('admin_session');
    if (!session) {
      window.location.href = 'index.html';
      return;
    }

    const sessionData = JSON.parse(session);
    if (Date.now() > sessionData.expiresAt) {
      localStorage.removeItem('admin_session');
      window.location.href = 'index.html';
      return;
    }

    // Display username
    document.getElementById('adminUser').textContent = `Logged in as ${sessionData.username}`;
  }

  setupEventListeners() {
    // Logout
    document.getElementById('logoutBtn').addEventListener('click', () => {
      localStorage.removeItem('admin_session');
      window.location.href = 'index.html';
    });

    // Tab navigation
    document.querySelectorAll('.tab').forEach(tab => {
      tab.addEventListener('click', (e) => this.switchTab(e.target.dataset.tab));
    });

    // Session form
    document.getElementById('sessionForm').addEventListener('submit', (e) => {
      e.preventDefault();
      this.createSession();
    });

    // Question form
    document.getElementById('questionForm').addEventListener('submit', (e) => {
      e.preventDefault();
      this.addQuestion();
    });

    // Answer option highlighting
    document.querySelectorAll('input[name="correctAnswer"]').forEach(radio => {
      radio.addEventListener('change', (e) => {
        document.querySelectorAll('.answer-option').forEach(opt => {
          opt.classList.remove('correct');
        });
        e.target.closest('.answer-option').classList.add('correct');
      });
    });

    // Session controls
    document.getElementById('startSessionBtn').addEventListener('click', () => this.startSession());
    document.getElementById('endSessionBtn').addEventListener('click', () => this.endSession());
    document.getElementById('resetSessionBtn').addEventListener('click', () => this.confirmReset());

    // Mock clients
    document.getElementById('addMockClientsBtn').addEventListener('click', () => {
      this.syncService.generateMockClients(5);
    });
  }

  setupSyncListeners() {
    this.syncService.on('clients:updated', (clients) => {
      this.renderClientRoster(clients);
    });

    this.syncService.on('answer:submitted', (data) => {
      this.updateVotingStatus();
    });
  }

  switchTab(tabName) {
    // Update tab buttons
    document.querySelectorAll('.tab').forEach(tab => {
      tab.classList.remove('active');
    });
    document.querySelector(`[data-tab="${tabName}"]`).classList.add('active');

    // Update tab content
    document.querySelectorAll('.tab-content').forEach(content => {
      content.classList.remove('active');
    });
    document.getElementById(`tab-${tabName}`).classList.add('active');

    // Refresh data for specific tabs
    if (tabName === 'roster') {
      this.loadClients();
    } else if (tabName === 'leaderboard') {
      this.loadLeaderboard();
    } else if (tabName === 'results') {
      this.loadResults();
    }
  }

  // Session Management
  createSession() {
    const name = document.getElementById('sessionName').value.trim();
    const duration = parseInt(document.getElementById('questionDuration').value);

    if (!name) {
      alert('Please enter a session name');
      return;
    }

    const sessionId = this.db.createSession(name, duration);
    this.currentSession = { id: sessionId, name, duration, status: 'pending' };
    this.questionDuration = duration;

    this.loadCurrentSession();
    this.updateControlsState();

    // Clear form
    document.getElementById('sessionForm').reset();
    document.getElementById('questionDuration').value = duration;

    this.showAlert('Session created successfully!', 'success');
  }

  loadCurrentSession() {
    const session = this.db.getCurrentSession();
    const infoEl = document.getElementById('currentSessionInfo');

    if (session) {
      this.currentSession = session;
      this.questionDuration = session.duration;

      infoEl.innerHTML = `
        <div class="alert alert-info">
          <div>
            <strong>${session.name}</strong><br>
            <span class="text-secondary">
              Status: ${session.status} | 
              Duration: ${session.duration}s per question
            </span>
          </div>
        </div>
      `;

      this.updateControlsState();
    } else {
      infoEl.innerHTML = '<p class="text-secondary">No active session</p>';
    }
  }

  startSession() {
    if (!this.currentSession) {
      alert('Please create a session first');
      return;
    }

    const questions = this.db.getQuestions(this.currentSession.id);
    if (questions.length === 0) {
      alert('Please add at least one question before starting the session');
      return;
    }

    this.syncService.startSession(this.currentSession.id, this.questionDuration);
    this.currentSession.status = 'active';

    this.renderQuestionControls();
    this.updateControlsState();
    this.showAlert('Session started!', 'success');
  }

  endSession() {
    if (confirm('Are you sure you want to end the session?')) {
      this.syncService.endSession();
      if (this.currentSession) {
        this.currentSession.status = 'completed';
      }
      this.updateControlsState();
      this.showAlert('Session ended', 'info');
      this.switchTab('leaderboard');
    }
  }

  updateControlsState() {
    const startBtn = document.getElementById('startSessionBtn');
    const endBtn = document.getElementById('endSessionBtn');
    const controlAlert = document.getElementById('controlAlert');

    if (!this.currentSession) {
      startBtn.disabled = true;
      endBtn.disabled = true;
      controlAlert.innerHTML = `
        <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
        </svg>
        <span>Create a session and add questions to begin</span>
      `;
      return;
    }

    const questions = this.db.getQuestions(this.currentSession.id);
    
    if (this.currentSession.status === 'pending') {
      startBtn.disabled = questions.length === 0;
      endBtn.disabled = true;
      controlAlert.innerHTML = `
        <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
        </svg>
        <span>Session ready. ${questions.length} question(s) added. Click Start Session to begin.</span>
      `;
    } else if (this.currentSession.status === 'active') {
      startBtn.disabled = true;
      endBtn.disabled = false;
      controlAlert.className = 'alert alert-success mb-2';
      controlAlert.innerHTML = `
        <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
        </svg>
        <span>Session is active! Dispatch questions to clients below.</span>
      `;
    } else {
      startBtn.disabled = true;
      endBtn.disabled = true;
      controlAlert.className = 'alert alert-warning mb-2';
      controlAlert.innerHTML = `
        <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
        </svg>
        <span>Session has ended. View results in the Leaderboard tab.</span>
      `;
    }
  }

  // Question Management
  addQuestion() {
    if (!this.currentSession) {
      alert('Please create a session first');
      return;
    }

    const questionText = document.getElementById('questionText').value.trim();
    const answer1 = document.getElementById('answer1').value.trim();
    const answer2 = document.getElementById('answer2').value.trim();
    const answer3 = document.getElementById('answer3').value.trim();
    const correctAnswer = document.querySelector('input[name="correctAnswer"]:checked');

    if (!correctAnswer) {
      alert('Please select the correct answer');
      return;
    }

    const questionData = {
      question_text: questionText,
      answer_1: answer1,
      answer_2: answer2,
      answer_3: answer3,
      correct_answer: parseInt(correctAnswer.value),
      order_index: this.db.getQuestions(this.currentSession.id).length
    };

    this.db.addQuestion(this.currentSession.id, questionData);
    this.loadQuestions();
    this.updateControlsState();

    // Clear form
    document.getElementById('questionForm').reset();
    document.querySelectorAll('.answer-option').forEach(opt => {
      opt.classList.remove('correct');
    });

    this.showAlert('Question added successfully!', 'success');
  }

  loadQuestions() {
    if (!this.currentSession) {
      return;
    }

    const questions = this.db.getQuestions(this.currentSession.id);
    const listEl = document.getElementById('questionList');
    const countEl = document.getElementById('questionCount');

    countEl.textContent = `${questions.length} question${questions.length !== 1 ? 's' : ''}`;

    if (questions.length === 0) {
      listEl.innerHTML = '<p class="text-secondary">No questions yet. Add your first question above.</p>';
      return;
    }

    listEl.innerHTML = questions.map((q, index) => `
      <div class="question-item" data-question-id="${q.id}">
        <div class="question-header">
          <span class="text-secondary">#${index + 1}</span>
          <div class="question-actions">
            <button class="btn btn-danger btn-sm" onclick="adminController.deleteQuestion(${q.id})">
              Delete
            </button>
          </div>
        </div>
        <div class="question-text">${q.question_text}</div>
        <div class="question-answers">
          <div class="answer-preview ${q.correct_answer === 1 ? 'correct' : ''}">
            ${q.correct_answer === 1 ? '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor"><path d="M9 16.17L4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41z"/></svg>' : ''}
            <span>1. ${q.answer_1}</span>
          </div>
          <div class="answer-preview ${q.correct_answer === 2 ? 'correct' : ''}">
            ${q.correct_answer === 2 ? '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor"><path d="M9 16.17L4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41z"/></svg>' : ''}
            <span>2. ${q.answer_2}</span>
          </div>
          <div class="answer-preview ${q.correct_answer === 3 ? 'correct' : ''}">
            ${q.correct_answer === 3 ? '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor"><path d="M9 16.17L4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41z"/></svg>' : ''}
            <span>3. ${q.answer_3}</span>
          </div>
        </div>
      </div>
    `).join('');
  }

  deleteQuestion(questionId) {
    if (confirm('Are you sure you want to delete this question?')) {
      this.db.deleteQuestion(questionId);
      this.loadQuestions();
      this.updateControlsState();
    }
  }

  renderQuestionControls() {
    if (!this.currentSession || this.currentSession.status !== 'active') {
      return;
    }

    const questions = this.db.getQuestions(this.currentSession.id);
    const controlsEl = document.getElementById('questionControls');

    controlsEl.innerHTML = `
      <div class="card-header">
        <h3 class="card-title">Dispatch Questions</h3>
      </div>
      <div class="question-list">
        ${questions.map((q, index) => `
          <div class="question-item">
            <div class="question-header">
              <span class="text-secondary">#${index + 1}</span>
              <div class="question-actions">
                <button 
                  class="btn btn-primary btn-sm" 
                  onclick="adminController.dispatchQuestion(${q.id})"
                >
                  Dispatch
                </button>
                <button 
                  class="btn btn-secondary btn-sm" 
                  onclick="adminController.showQuestionResults(${q.id})"
                >
                  View Results
                </button>
              </div>
            </div>
            <div class="question-text">${q.question_text}</div>
          </div>
        `).join('')}
      </div>
    `;
  }

  dispatchQuestion(questionId) {
    const question = this.db.getQuestion(questionId);
    this.currentQuestion = question;

    this.syncService.dispatchQuestion(questionId, this.questionDuration);

    // Display current question
    const displayEl = document.getElementById('currentQuestionDisplay');
    displayEl.innerHTML = `
      <div class="alert alert-info">
        <div>
          <strong>${question.question_text}</strong><br>
          <span class="text-secondary">
            1. ${question.answer_1}<br>
            2. ${question.answer_2}<br>
            3. ${question.answer_3}
          </span>
        </div>
      </div>
    `;

    // Start timer
    this.startQuestionTimer(this.questionDuration);
    this.updateVotingStatus();
  }

  startQuestionTimer(duration) {
    const timerEl = document.getElementById('questionTimer');
    timerEl.classList.remove('hidden', 'expired');

    let remaining = duration;
    const updateTimer = () => {
      const minutes = Math.floor(remaining / 60);
      const seconds = remaining % 60;
      timerEl.textContent = `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;

      if (remaining <= 10) {
        timerEl.classList.add('expired');
      }

      if (remaining <= 0) {
        clearInterval(this.questionTimer);
        this.lockQuestion();
        return;
      }

      remaining--;
    };

    updateTimer();
    this.questionTimer = setInterval(updateTimer, 1000);
  }

  lockQuestion() {
    if (this.currentQuestion) {
      this.syncService.lockQuestion();
      this.showAlert('Voting period has ended', 'warning');
      this.updateVotingStatus();
    }
  }

  updateVotingStatus() {
    if (!this.currentQuestion) {
      return;
    }

    const clients = this.db.getClients();
    const answers = this.db.getAnswersForQuestion(this.currentQuestion.id);
    
    const totalClients = clients.length;
    const totalAnswered = answers.length;
    const pending = totalClients - totalAnswered;

    const statusEl = document.getElementById('votingStatus');
    statusEl.innerHTML = `
      <div class="grid grid-3">
        <div class="card" style="background: rgba(59, 130, 246, 0.1);">
          <h3 style="font-size: 2rem; color: var(--info-color); margin-bottom: 0.5rem;">${totalClients}</h3>
          <p class="text-secondary">Total Clients</p>
        </div>
        <div class="card" style="background: rgba(16, 185, 129, 0.1);">
          <h3 style="font-size: 2rem; color: var(--success-color); margin-bottom: 0.5rem;">${totalAnswered}</h3>
          <p class="text-secondary">Answered</p>
        </div>
        <div class="card" style="background: rgba(245, 158, 11, 0.1);">
          <h3 style="font-size: 2rem; color: var(--warning-color); margin-bottom: 0.5rem;">${pending}</h3>
          <p class="text-secondary">Pending</p>
        </div>
      </div>
    `;
  }

  // Client Roster
  loadClients() {
    const clients = this.db.getClients();
    this.renderClientRoster(clients);
  }

  renderClientRoster(clients) {
    const rosterEl = document.getElementById('clientRoster');

    if (clients.length === 0) {
      rosterEl.innerHTML = '<p class="text-secondary">No clients connected</p>';
      return;
    }

    rosterEl.innerHTML = clients.map(client => {
      const initials = client.nickname.split(' ').map(n => n[0]).join('').toUpperCase();
      const statusClass = client.status === 'answered' ? 'answered' : 
                         client.status === 'answering' ? 'waiting' : 'online';
      const statusText = client.status.charAt(0).toUpperCase() + client.status.slice(1);

      return `
        <div class="client-item">
          <div class="client-info">
            <div class="client-avatar">${initials}</div>
            <div>
              <div class="client-name">${client.nickname}</div>
              <div class="client-status">Connected ${this.formatRelativeTime(client.connected_at)}</div>
            </div>
          </div>
          <div class="status-badge ${statusClass}">
            <span class="status-dot"></span>
            ${statusText}
          </div>
        </div>
      `;
    }).join('');
  }

  // Results
  showQuestionResults(questionId) {
    this.currentQuestion = this.db.getQuestion(questionId);
    this.switchTab('results');
    this.loadResults();
  }

  loadResults() {
    if (!this.currentQuestion) {
      document.getElementById('resultsContent').innerHTML = '<p class="text-secondary">No question selected</p>';
      return;
    }

    const answers = this.db.getAnswersForQuestion(this.currentQuestion.id);
    const resultsEl = document.getElementById('resultsContent');

    if (answers.length === 0) {
      resultsEl.innerHTML = '<p class="text-secondary">No answers submitted yet</p>';
      return;
    }

    const answerCounts = [0, 0, 0, 0]; // Index 0 unused, 1-3 for answers
    answers.forEach(a => answerCounts[a.answer_index]++);

    resultsEl.innerHTML = `
      <div class="mb-2">
        <h3 class="card-title">${this.currentQuestion.question_text}</h3>
        <p class="text-secondary mb-2">Correct answer: ${this.currentQuestion['answer_' + this.currentQuestion.correct_answer]}</p>
      </div>

      <div class="grid grid-3 mb-2">
        ${[1, 2, 3].map(i => `
          <div class="card ${this.currentQuestion.correct_answer === i ? 'correct' : ''}" 
               style="border: 2px solid ${this.currentQuestion.correct_answer === i ? 'var(--success-color)' : 'var(--border-color)'}">
            <h4 style="margin-bottom: 0.5rem;">Option ${i}</h4>
            <p style="margin-bottom: 0.5rem;">${this.currentQuestion['answer_' + i]}</p>
            <div style="font-size: 1.5rem; font-weight: bold; color: var(--primary-color);">
              ${answerCounts[i]} vote${answerCounts[i] !== 1 ? 's' : ''}
            </div>
          </div>
        `).join('')}
      </div>

      <table class="results-table">
        <thead>
          <tr>
            <th>Client</th>
            <th>Answer</th>
            <th>Result</th>
            <th>Stars</th>
            <th>Time</th>
          </tr>
        </thead>
        <tbody>
          ${answers.map(a => {
            const stars = a.is_correct ? '⭐⭐⭐' : '';
            const resultClass = a.is_correct ? 'result-correct' : 'result-incorrect';
            const resultText = a.is_correct ? '✓ Correct' : '✗ Incorrect';
            
            return `
              <tr>
                <td>${a.nickname}</td>
                <td>${this.currentQuestion['answer_' + a.answer_index]}</td>
                <td class="${resultClass}">${resultText}</td>
                <td class="stars">${stars}</td>
                <td>${this.formatTime(a.answered_at)}</td>
              </tr>
            `;
          }).join('')}
        </tbody>
      </table>
    `;

    // Update scores for all clients
    if (this.currentSession) {
      answers.forEach(answer => {
        const clientAnswers = this.db.getAnswersForQuestion(this.currentQuestion.id)
          .filter(a => a.client_id === answer.client_id);
        const correct = clientAnswers.filter(a => a.is_correct).length;
        this.db.updateScore(answer.client_id, this.currentSession.id, correct, clientAnswers.length);
      });
    }
  }

  // Leaderboard
  loadLeaderboard() {
    if (!this.currentSession) {
      document.getElementById('leaderboardContent').innerHTML = '<p class="text-secondary">No active session</p>';
      return;
    }

    const leaderboard = this.db.getLeaderboard(this.currentSession.id);
    const contentEl = document.getElementById('leaderboardContent');

    if (leaderboard.length === 0) {
      contentEl.innerHTML = '<p class="text-secondary">No leaderboard data available yet</p>';
      return;
    }

    contentEl.innerHTML = leaderboard.map((entry, index) => {
      const rank = index + 1;
      const rankClass = rank === 1 ? 'rank-1' : '';
      const stars = '⭐'.repeat(entry.stars);
      const accuracy = entry.total_answers > 0 
        ? Math.round((entry.correct_answers / entry.total_answers) * 100) 
        : 0;

      return `
        <div class="leaderboard-item ${rankClass}">
          <div class="leaderboard-rank">${rank}</div>
          <div class="leaderboard-client">
            <div class="leaderboard-name">${entry.nickname}</div>
            <div class="leaderboard-stats">
              ${entry.correct_answers}/${entry.total_answers} correct (${accuracy}% accuracy)
            </div>
          </div>
          <div class="leaderboard-stars">${stars}</div>
          <div class="leaderboard-score">${entry.total_score}</div>
        </div>
      `;
    }).join('');
  }

  // Reset
  confirmReset() {
    this.showConfirmModal(
      'Reset Session',
      'Are you sure you want to reset the session? This will clear all answers and scores but keep questions.',
      () => this.resetSession()
    );
  }

  resetSession() {
    this.syncService.resetSession();
    this.currentQuestion = null;
    
    if (this.questionTimer) {
      clearInterval(this.questionTimer);
      this.questionTimer = null;
    }

    document.getElementById('questionTimer').classList.add('hidden');
    document.getElementById('currentQuestionDisplay').innerHTML = '<p class="text-secondary">No question active</p>';
    document.getElementById('votingStatus').innerHTML = '<p class="text-secondary">No active voting</p>';

    this.loadLeaderboard();
    this.loadClients();
    this.showAlert('Session reset successfully', 'success');
  }

  // UI Helpers
  showAlert(message, type = 'info') {
    // Create temporary alert
    const alert = document.createElement('div');
    alert.className = `alert alert-${type} fade-in`;
    alert.style.position = 'fixed';
    alert.style.top = '20px';
    alert.style.right = '20px';
    alert.style.zIndex = '9999';
    alert.style.minWidth = '300px';
    alert.textContent = message;

    document.body.appendChild(alert);

    setTimeout(() => {
      alert.remove();
    }, 3000);
  }

  showConfirmModal(title, message, onConfirm) {
    const modal = document.getElementById('confirmModal');
    const titleEl = document.getElementById('confirmModalTitle');
    const messageEl = document.getElementById('confirmModalMessage');
    const confirmBtn = document.getElementById('confirmModalConfirm');
    const cancelBtn = document.getElementById('confirmModalCancel');

    titleEl.textContent = title;
    messageEl.textContent = message;

    modal.classList.remove('hidden');

    const handleConfirm = () => {
      modal.classList.add('hidden');
      onConfirm();
      cleanup();
    };

    const handleCancel = () => {
      modal.classList.add('hidden');
      cleanup();
    };

    const cleanup = () => {
      confirmBtn.removeEventListener('click', handleConfirm);
      cancelBtn.removeEventListener('click', handleCancel);
    };

    confirmBtn.addEventListener('click', handleConfirm);
    cancelBtn.addEventListener('click', handleCancel);
  }

  formatTime(timestamp) {
    if (!timestamp) return '-';
    const date = new Date(timestamp);
    return date.toLocaleTimeString();
  }

  formatRelativeTime(timestamp) {
    if (!timestamp) return 'recently';
    const now = Date.now();
    const then = new Date(timestamp).getTime();
    const diff = Math.floor((now - then) / 1000);

    if (diff < 60) return 'just now';
    if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
    if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
    return `${Math.floor(diff / 86400)}d ago`;
  }
}

// Initialize when DOM is ready
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', () => {
    window.adminController = new AdminController();
  });
} else {
  window.adminController = new AdminController();
}
