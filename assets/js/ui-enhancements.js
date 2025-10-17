/**
 * UI Enhancements for Educational Telegram Bot
 * Provides timer, loading states, animations, and vote feedback
 */

class UIEnhancer {
  constructor() {
    this.timers = new Map();
    this.loadingStates = new Map();
    this.init();
  }

  init() {
    this.detectViewMode();
    this.initializeTimers();
    this.initializeLeaderboards();
    this.attachVoteListeners();
    this.attachResetHandlers();
    this.attachAdminControls();
    this.attachLoadingStates();
    this.initializeAccessibility();
  }

  /**
   * Detect and apply theme based on page context
   */
  detectViewMode() {
    const isAdmin = document.body.dataset.viewMode === 'admin' || 
                    window.location.pathname.includes('admin');
    const theme = isAdmin ? 'theme-admin' : 'theme-client';
    document.body.classList.add(theme);
  }

  /**
   * Initialize countdown timers
   */
  initializeTimers() {
    const timerElements = document.querySelectorAll('[data-timer]');
    
    timerElements.forEach((timerEl) => {
      const endTime = timerEl.dataset.endTime || timerEl.dataset.timer;
      const duration = parseInt(timerEl.dataset.duration, 10);
      
      if (endTime || duration) {
        this.startTimer(timerEl, endTime, duration);
      }
    });
  }

  /**
   * Start a countdown timer
   * @param {HTMLElement} element - Timer element
   * @param {string|number} endTime - End timestamp
   * @param {number} duration - Duration in seconds
   */
  startTimer(element, endTime, duration) {
    const timerId = element.id || `timer-${Date.now()}`;
    const valueEl = element.querySelector('.timer__value');
    const progressEl = element.querySelector('.timer__progress-bar');
    
    if (!valueEl) return;

    let targetTime;
    let totalDuration;

    if (endTime) {
      targetTime = new Date(endTime).getTime();
      totalDuration = targetTime - Date.now();
    } else if (duration) {
      totalDuration = duration * 1000;
      targetTime = Date.now() + totalDuration;
    }

    const updateTimer = () => {
      const now = Date.now();
      const remaining = Math.max(0, targetTime - now);
      const seconds = Math.ceil(remaining / 1000);
      
      // Update value
      const minutes = Math.floor(seconds / 60);
      const secs = seconds % 60;
      valueEl.textContent = `${minutes}:${String(secs).padStart(2, '0')}`;
      
      // Update progress bar
      if (progressEl) {
        const progress = totalDuration > 0 ? remaining / totalDuration : 0;
        progressEl.style.transform = `scaleX(${progress})`;
      }
      
      // Handle timeout
      if (remaining <= 0) {
        this.handleTimerTimeout(element);
        this.stopTimer(timerId);
      }
    };

    updateTimer();
    const intervalId = setInterval(updateTimer, 1000);
    this.timers.set(timerId, intervalId);
  }

  /**
   * Stop a timer
   * @param {string} timerId
   */
  stopTimer(timerId) {
    const intervalId = this.timers.get(timerId);
    if (intervalId) {
      clearInterval(intervalId);
      this.timers.delete(timerId);
    }
  }

  /**
   * Handle timer timeout
   * @param {HTMLElement} timerEl
   */
  handleTimerTimeout(timerEl) {
    const container = timerEl.closest('.card');
    if (container) {
      this.showTimeoutMessage(container);
    }
    
    // Disable any vote buttons in the container
    const buttons = container?.querySelectorAll('.vote-option__button');
    buttons?.forEach(btn => {
      btn.disabled = true;
      btn.textContent = 'Time Expired';
    });

    // Trigger custom event
    timerEl.dispatchEvent(new CustomEvent('timer:timeout', {
      bubbles: true,
      detail: { timerId: timerEl.id }
    }));
  }

  /**
   * Show timeout message
   * @param {HTMLElement} container
   */
  showTimeoutMessage(container) {
    const existingBanner = container.querySelector('.status-banner--warning');
    if (existingBanner) return;

    const banner = document.createElement('div');
    banner.className = 'status-banner status-banner--warning fade-in';
    banner.innerHTML = `
      <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
      </svg>
      <span class="timeout-message">Voting period has ended</span>
    `;
    
    const cardBody = container.querySelector('.vote-grid') || container;
    cardBody.insertAdjacentElement('beforebegin', banner);
  }

  /**
   * Attach vote button listeners
   */
  attachVoteListeners() {
    document.addEventListener('click', (e) => {
      const voteBtn = e.target.closest('.vote-option__button');
      if (!voteBtn || voteBtn.disabled) return;

      e.preventDefault();
      this.handleVoteSubmission(voteBtn);
    });
  }

  /**
   * Handle vote submission with visual feedback
   * @param {HTMLElement} button
   */
  async handleVoteSubmission(button) {
    const option = button.closest('.vote-option');
    const optionId = option.dataset.optionId || button.dataset.voteId;
    
    // Add loading state
    this.showLoadingState(button);
    
    try {
      // Simulate API call (replace with actual endpoint)
      await this.submitVote(optionId);
      
      // Show success feedback
      this.showVoteFeedback(option, 'success', 'Vote submitted!');
      this.animateVoteSuccess(option);
      
      // Disable all vote buttons
      const allButtons = document.querySelectorAll('.vote-option__button');
      allButtons.forEach(btn => {
        btn.disabled = true;
        if (btn === button) {
          btn.textContent = 'Voted';
        } else {
          btn.textContent = 'Already Voted';
        }
      });
      
    } catch (error) {
      console.error('Vote submission error:', error);
      this.showVoteFeedback(option, 'error', error.message || 'Submission failed');
    } finally {
      this.hideLoadingState(button);
    }
  }

  /**
   * Submit vote to backend
   * @param {string} optionId
   * @returns {Promise}
   */
  async submitVote(optionId) {
    // This should be replaced with actual API endpoint
    // For now, simulate network delay
    return new Promise((resolve, reject) => {
      setTimeout(() => {
        // Simulate success or failure
        const success = Math.random() > 0.1;
        if (success) {
          resolve({ success: true, optionId });
        } else {
          reject(new Error('Network error occurred'));
        }
      }, 1200);
    });
  }

  /**
   * Show loading state on button
   * @param {HTMLElement} button
   */
  showLoadingState(button) {
    const originalText = button.textContent;
    button.dataset.originalText = originalText;
    button.disabled = true;
    
    button.innerHTML = `
      <span class="vote-option__loading">
        <svg class="loading-overlay__spinner" style="width: 1rem; height: 1rem; border-width: 2px;" viewBox="0 0 24 24">
          <circle cx="12" cy="12" r="10" fill="none" stroke="currentColor" stroke-width="2"></circle>
        </svg>
        Submitting...
      </span>
    `;
  }

  /**
   * Hide loading state
   * @param {HTMLElement} button
   */
  hideLoadingState(button) {
    const originalText = button.dataset.originalText || 'Vote';
    button.textContent = originalText;
    delete button.dataset.originalText;
  }

  /**
   * Show vote feedback message
   * @param {HTMLElement} container
   * @param {string} type - 'success' or 'error'
   * @param {string} message
   */
  showVoteFeedback(container, type, message) {
    const feedbackEl = document.createElement('div');
    feedbackEl.className = `vote-feedback ${type === 'error' ? 'vote-feedback--error' : ''}`;
    
    const icon = type === 'success' 
      ? '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor"><path d="M9 16.17L4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41z"/></svg>'
      : '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor"><path d="M19 6.41L17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12z"/></svg>';
    
    feedbackEl.innerHTML = `
      <span class="vote-feedback__indicator">${icon}</span>
      <span>${message}</span>
    `;
    
    container.querySelector('.vote-option__action')?.appendChild(feedbackEl);
    
    setTimeout(() => feedbackEl.classList.add('is-visible'), 50);
  }

  /**
   * Animate vote success
   * @param {HTMLElement} option
   */
  animateVoteSuccess(option) {
    option.classList.add('vote-pulse');
    setTimeout(() => option.classList.remove('vote-pulse'), 640);
  }

  /**
   * Attach loading overlay management
   */
  attachLoadingStates() {
    document.addEventListener('loading:show', (e) => {
      const target = e.detail?.target || document.body;
      this.showLoadingOverlay(target);
    });

    document.addEventListener('loading:hide', (e) => {
      const target = e.detail?.target || document.body;
      this.hideLoadingOverlay(target);
    });
  }

  /**
   * Show loading overlay
   * @param {HTMLElement} container
   */
  showLoadingOverlay(container) {
    let overlay = container.querySelector('.loading-overlay');
    
    if (!overlay) {
      overlay = document.createElement('div');
      overlay.className = 'loading-overlay';
      overlay.innerHTML = '<div class="loading-overlay__spinner"></div>';
      container.style.position = 'relative';
      container.appendChild(overlay);
    }
    
    requestAnimationFrame(() => overlay.classList.add('is-visible'));
  }

  /**
   * Hide loading overlay
   * @param {HTMLElement} container
   */
  hideLoadingOverlay(container) {
    const overlay = container.querySelector('.loading-overlay');
    if (overlay) {
      overlay.classList.remove('is-visible');
      setTimeout(() => overlay.remove(), 160);
    }
  }

  /**
   * Initialize leaderboards with winner highlighting
   */
  initializeLeaderboards() {
    const leaderboards = document.querySelectorAll('[data-leaderboard]');
    leaderboards.forEach(table => {
      UIEnhancer.highlightLeaderboardWinners(table, 1);
    });
  }

  /**
   * Attach reset button handlers
   */
  attachResetHandlers() {
    const resetButtons = document.querySelectorAll('[data-reset-votes], [data-reset-all]');
    resetButtons.forEach(btn => {
      btn.addEventListener('click', () => {
        if (btn.dataset.resetAll) {
          UIEnhancer.showResetConfirmation(() => {
            this.performReset();
          });
        } else {
          this.performReset();
        }
      });
    });
  }

  /**
   * Perform reset operation
   */
  performReset() {
    // Re-enable vote buttons
    const voteButtons = document.querySelectorAll('.vote-option__button');
    voteButtons.forEach(btn => {
      btn.disabled = false;
      btn.textContent = 'Submit vote';
    });

    // Remove feedback messages
    document.querySelectorAll('.vote-feedback').forEach(el => el.remove());

    // Remove timeout banners
    document.querySelectorAll('.status-banner--warning').forEach(el => el.remove());

    this.announce('Voting interface has been reset');
  }

  /**
   * Attach admin control handlers
   */
  attachAdminControls() {
    const startBtn = document.querySelector('[data-start-round]');
    const stopBtn = document.querySelector('[data-stop-round]');

    if (startBtn) {
      startBtn.addEventListener('click', () => {
        this.announce('Round started');
        console.log('Start round requested');
      });
    }

    if (stopBtn) {
      stopBtn.addEventListener('click', () => {
        this.announce('Round stopped');
        console.log('Stop round requested');
      });
    }
  }

  /**
   * Initialize accessibility features
   */
  initializeAccessibility() {
    // Add aria-live regions for dynamic content
    const announcer = document.createElement('div');
    announcer.className = 'sr-only';
    announcer.setAttribute('aria-live', 'polite');
    announcer.setAttribute('aria-atomic', 'true');
    announcer.id = 'accessibility-announcer';
    document.body.appendChild(announcer);

    // Announce timer updates
    document.addEventListener('timer:timeout', (e) => {
      this.announce('Voting time has expired');
    });
  }

  /**
   * Announce message to screen readers
   * @param {string} message
   */
  announce(message) {
    const announcer = document.getElementById('accessibility-announcer');
    if (announcer) {
      announcer.textContent = message;
      setTimeout(() => announcer.textContent = '', 1000);
    }
  }

  /**
   * Render star rating
   * @param {number} score - Rating out of 5
   * @returns {string} HTML string
   */
  static renderStarRating(score) {
    const fullStars = Math.floor(score);
    const hasHalfStar = score % 1 >= 0.5;
    const emptyStars = 5 - fullStars - (hasHalfStar ? 1 : 0);
    
    const stars = [];
    
    for (let i = 0; i < fullStars; i++) {
      stars.push('<span class="star-rating__icon" aria-hidden="true">★</span>');
    }
    
    if (hasHalfStar) {
      stars.push('<span class="star-rating__icon" aria-hidden="true">⯨</span>');
    }
    
    for (let i = 0; i < emptyStars; i++) {
      stars.push('<span class="star-rating__icon" aria-hidden="true" style="opacity: 0.3;">☆</span>');
    }
    
    return `
      <span class="star-rating" role="img" aria-label="${score} out of 5 stars">
        <span class="star-rating__icons">${stars.join('')}</span>
      </span>
    `;
  }

  /**
   * Highlight leaderboard winners
   * @param {HTMLElement} table - Leaderboard table
   * @param {number} topN - Number of top positions to highlight
   */
  static highlightLeaderboardWinners(table, topN = 1) {
    if (!table) return;
    
    const rows = table.querySelectorAll('tbody tr');
    rows.forEach((row, index) => {
      if (index < topN) {
        row.classList.add('leaderboard__row--winner');
        
        const positionCell = row.querySelector('.leaderboard__position');
        if (positionCell && !positionCell.querySelector('.star-rating__icon')) {
          positionCell.innerHTML = `
            <span class="star-rating__icon" aria-hidden="true">🏆</span>
            ${positionCell.textContent}
          `;
        }
      }
    });
  }

  /**
   * Format error message for display
   * @param {Error|string} error
   * @returns {string}
   */
  static formatError(error) {
    if (typeof error === 'string') return error;
    
    const errorMessages = {
      'NetworkError': 'Connection failed. Please check your internet.',
      'TimeoutError': 'Request timed out. Please try again.',
      'AuthError': 'Authentication failed. Please log in again.',
      'ValidationError': 'Invalid input. Please check your data.',
    };
    
    return errorMessages[error.name] || error.message || 'An unexpected error occurred';
  }

  /**
   * Show error banner
   * @param {HTMLElement} container
   * @param {string} message
   */
  static showErrorBanner(container, message) {
    const banner = document.createElement('div');
    banner.className = 'status-banner status-banner--danger fade-in';
    banner.innerHTML = `
      <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
      </svg>
      <span class="error-message">${message}</span>
    `;
    
    container.insertAdjacentElement('afterbegin', banner);
    
    // Auto-dismiss after 5 seconds
    setTimeout(() => {
      banner.style.opacity = '0';
      setTimeout(() => banner.remove(), 300);
    }, 5000);
  }

  /**
   * Show reset confirmation
   * @param {Function} onConfirm - Callback on confirmation
   */
  static showResetConfirmation(onConfirm) {
    const confirmed = confirm(
      'Are you sure you want to reset? This will clear all data and cannot be undone.'
    );
    
    if (confirmed) {
      onConfirm();
    }
  }
}

// Initialize when DOM is ready
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', () => {
    window.uiEnhancer = new UIEnhancer();
  });
} else {
  window.uiEnhancer = new UIEnhancer();
}

// Export for module usage
if (typeof module !== 'undefined' && module.exports) {
  module.exports = UIEnhancer;
}
