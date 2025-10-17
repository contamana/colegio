class QuizAdmin {
  constructor() {
    this.sessionId = null;
    this.questions = [];
    this.currentQuestionIndex = -1;
    this.pollInterval = null;
    this.db = null;

    this.initializeElements();
    this.setupEventListeners();
    this.initializeDatabase();
  }

  async initializeDatabase() {
    try {
      this.db = new DatabaseService();
      await this.db.initialize();
      this.loadSavedSession();
      console.log('Admin initialized with database support');
    } catch (error) {
      console.error('Failed to initialize database, using localStorage:', error);
      this.db = null;
      this.loadSavedSession();
    }
  }

  initializeElements() {
    this.elements = {
      createSessionBtn: document.getElementById('create-session-btn'),
      sessionInfo: document.getElementById('session-info'),
      questionsList: document.getElementById('questions-list'),
      addQuestionBtn: document.getElementById('add-question-btn'),
      startSessionBtn: document.getElementById('start-session-btn'),
      nextQuestionBtn: document.getElementById('next-question-btn'),
      revealResultsBtn: document.getElementById('reveal-results-btn'),
      endSessionBtn: document.getElementById('end-session-btn'),
      participantsList: document.getElementById('participants-list'),
      questionModal: document.getElementById('question-modal'),
      questionForm: document.getElementById('question-form'),
      cancelQuestionBtn: document.getElementById('cancel-question-btn')
    };
  }

  setupEventListeners() {
    this.elements.createSessionBtn.addEventListener('click', () => this.createSession());
    this.elements.addQuestionBtn.addEventListener('click', () => this.showQuestionModal());
    this.elements.cancelQuestionBtn.addEventListener('click', () => this.hideQuestionModal());
    this.elements.questionForm.addEventListener('submit', (e) => this.handleAddQuestion(e));
    this.elements.startSessionBtn.addEventListener('click', () => this.startSession());
    this.elements.nextQuestionBtn.addEventListener('click', () => this.showNextQuestion());
    this.elements.revealResultsBtn.addEventListener('click', () => this.revealResults());
    this.elements.endSessionBtn.addEventListener('click', () => this.endSession());
  }

  loadSavedSession() {
    const saved = localStorage.getItem('adminSession');
    if (saved) {
      try {
        const data = JSON.parse(saved);
        this.sessionId = data.sessionId;
        this.questions = data.questions || [];
        this.currentQuestionIndex = data.currentQuestionIndex || -1;
        this.updateSessionInfo();
        this.renderQuestions();
        this.enableControls();
      } catch (e) {
        localStorage.removeItem('adminSession');
      }
    }
  }

  saveSession() {
    if (this.sessionId) {
      localStorage.setItem('adminSession', JSON.stringify({
        sessionId: this.sessionId,
        questions: this.questions,
        currentQuestionIndex: this.currentQuestionIndex
      }));
    }
  }

  async createSession() {
    try {
      const response = await fetch('/api/sessions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' }
      });

      const data = await response.json();
      this.sessionId = data.sessionId;
      this.questions = [];
      this.currentQuestionIndex = -1;
      
      this.updateSessionInfo();
      this.enableControls();
      this.saveSession();

      this.startPolling();

      const sampleQuestions = [
        {
          id: '1',
          text: 'What is the capital of France?',
          options: [
            { id: 'a', text: 'London' },
            { id: 'b', text: 'Paris' },
            { id: 'c', text: 'Berlin' },
            { id: 'd', text: 'Madrid' }
          ],
          correctAnswer: 'b'
        },
        {
          id: '2',
          text: 'What is 2 + 2?',
          options: [
            { id: 'a', text: '3' },
            { id: 'b', text: '4' },
            { id: 'c', text: '5' },
            { id: 'd', text: '6' }
          ],
          correctAnswer: 'b'
        },
        {
          id: '3',
          text: 'Which planet is known as the Red Planet?',
          options: [
            { id: 'a', text: 'Venus' },
            { id: 'b', text: 'Jupiter' },
            { id: 'c', text: 'Mars' },
            { id: 'd', text: 'Saturn' }
          ],
          correctAnswer: 'c'
        }
      ];

      this.questions = sampleQuestions;
      this.renderQuestions();
      this.saveSession();

    } catch (error) {
      console.error('Failed to create session:', error);
      alert('Failed to create session');
    }
  }

  updateSessionInfo() {
    if (this.sessionId) {
      const clientUrl = `${window.location.origin}/?session=${this.sessionId}`;
      this.elements.sessionInfo.innerHTML = `
        <strong>Session ID:</strong> ${this.sessionId}<br>
        <strong>Client URL:</strong> <a href="${clientUrl}" target="_blank">${clientUrl}</a><br>
        <strong>Questions:</strong> ${this.questions.length}
      `;
      this.elements.sessionInfo.classList.remove('empty');
    }
  }

  enableControls() {
    if (this.sessionId) {
      this.elements.startSessionBtn.disabled = false;
      this.elements.addQuestionBtn.disabled = false;
    }
  }

  showQuestionModal() {
    this.elements.questionModal.classList.add('show');
  }

  hideQuestionModal() {
    this.elements.questionModal.classList.remove('show');
    this.elements.questionForm.reset();
  }

  handleAddQuestion(e) {
    e.preventDefault();

    const questionText = document.getElementById('question-text-input').value.trim();
    const options = [
      { id: 'a', text: document.getElementById('option-1').value.trim() },
      { id: 'b', text: document.getElementById('option-2').value.trim() },
      { id: 'c', text: document.getElementById('option-3').value.trim() },
      { id: 'd', text: document.getElementById('option-4').value.trim() }
    ];
    const correctAnswerNum = parseInt(document.getElementById('correct-answer').value);
    const correctAnswerId = ['a', 'b', 'c', 'd'][correctAnswerNum - 1];

    const question = {
      id: String(this.questions.length + 1),
      text: questionText,
      options,
      correctAnswer: correctAnswerId
    };

    this.questions.push(question);
    this.renderQuestions();
    this.updateSessionInfo();
    this.hideQuestionModal();
    this.saveSession();
  }

  renderQuestions() {
    if (this.questions.length === 0) {
      this.elements.questionsList.innerHTML = '<p>No questions added yet.</p>';
      return;
    }

    this.elements.questionsList.innerHTML = '';
    
    this.questions.forEach((question, index) => {
      const div = document.createElement('div');
      div.className = 'question-item';
      
      const optionsHtml = question.options.map(opt => {
        const isCorrect = opt.id === question.correctAnswer;
        return `<div class="option ${isCorrect ? 'correct' : ''}">${opt.text}${isCorrect ? ' ✓' : ''}</div>`;
      }).join('');

      div.innerHTML = `
        <h3>Question ${index + 1}</h3>
        <p>${question.text}</p>
        <div class="options">${optionsHtml}</div>
      `;

      this.elements.questionsList.appendChild(div);
    });
  }

  async startSession() {
    if (this.questions.length === 0) {
      alert('Please add at least one question');
      return;
    }

    try {
      await fetch(`/api/sessions/${this.sessionId}/start`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ questions: this.questions })
      });

      this.elements.startSessionBtn.disabled = true;
      this.elements.nextQuestionBtn.disabled = false;
      
      alert('Session started! Participants are now in the waiting room.');
    } catch (error) {
      console.error('Failed to start session:', error);
      alert('Failed to start session');
    }
  }

  async showNextQuestion() {
    this.currentQuestionIndex++;

    if (this.currentQuestionIndex >= this.questions.length) {
      alert('No more questions');
      return;
    }

    try {
      await fetch(`/api/sessions/${this.sessionId}/question/${this.currentQuestionIndex}`, {
        method: 'POST'
      });

      this.elements.nextQuestionBtn.disabled = true;
      this.elements.revealResultsBtn.disabled = false;
      this.saveSession();

      alert(`Question ${this.currentQuestionIndex + 1} shown to participants`);
    } catch (error) {
      console.error('Failed to show question:', error);
      alert('Failed to show question');
    }
  }

  async revealResults() {
    try {
      await fetch(`/api/sessions/${this.sessionId}/reveal`, {
        method: 'POST'
      });

      this.elements.revealResultsBtn.disabled = true;

      if (this.currentQuestionIndex < this.questions.length - 1) {
        this.elements.nextQuestionBtn.disabled = false;
      } else {
        this.elements.endSessionBtn.disabled = false;
      }

      alert('Results revealed to participants');
    } catch (error) {
      console.error('Failed to reveal results:', error);
      alert('Failed to reveal results');
    }
  }

  async endSession() {
    try {
      await fetch(`/api/sessions/${this.sessionId}/end`, {
        method: 'POST'
      });

      this.elements.endSessionBtn.disabled = true;
      
      alert('Session ended! Final leaderboard shown to participants.');
      
      this.stopPolling();
    } catch (error) {
      console.error('Failed to end session:', error);
      alert('Failed to end session');
    }
  }

  startPolling() {
    this.pollInterval = setInterval(() => this.updateParticipants(), 2000);
  }

  stopPolling() {
    if (this.pollInterval) {
      clearInterval(this.pollInterval);
      this.pollInterval = null;
    }
  }

  async updateParticipants() {
    if (!this.sessionId) return;

    try {
      const response = await fetch(`/api/sessions/${this.sessionId}`);
      const session = await response.json();

      this.renderParticipants(session.participants);
    } catch (error) {
      console.error('Failed to fetch participants:', error);
    }
  }

  renderParticipants(participantsMap) {
    if (!participantsMap || participantsMap.size === 0) {
      this.elements.participantsList.innerHTML = '<p>No participants yet</p>';
      return;
    }

    this.elements.participantsList.innerHTML = '';

    const participants = Array.from(Object.values(participantsMap));

    participants.forEach(participant => {
      const card = document.createElement('div');
      card.className = 'participant-card';
      card.innerHTML = `
        <div class="name">${this.escapeHtml(participant.username)}</div>
        <div class="score">Score: ${participant.score}</div>
        <div class="stars">⭐ ${participant.stars}</div>
      `;
      this.elements.participantsList.appendChild(card);
    });
  }

  escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
  }
}

document.addEventListener('DOMContentLoaded', () => {
  const admin = new QuizAdmin();
  window.quizAdmin = admin;
});
