/**
 * Authentication Module
 * Handles admin login with predefined credentials
 */

const AUTH_CONFIG = {
  username: 'admin',
  password: 'admin123',
  sessionKey: 'admin_session'
};

class AuthManager {
  constructor() {
    this.isAuthenticated = false;
    this.init();
  }

  init() {
    // Check if already authenticated
    const session = this.getSession();
    if (session && this.validateSession(session)) {
      this.isAuthenticated = true;
      this.redirectToDashboard();
      return;
    }

    // Attach login form handler
    const loginForm = document.getElementById('loginForm');
    if (loginForm) {
      loginForm.addEventListener('submit', (e) => this.handleLogin(e));
    }
  }

  async handleLogin(event) {
    event.preventDefault();

    const username = document.getElementById('username').value.trim();
    const password = document.getElementById('password').value;
    const errorEl = document.getElementById('loginError');
    const submitBtn = event.target.querySelector('button[type="submit"]');
    const btnText = submitBtn.querySelector('.btn-text');
    const btnLoader = submitBtn.querySelector('.btn-loader');

    // Clear previous errors
    errorEl.style.display = 'none';
    errorEl.textContent = '';

    // Validate input
    if (!username || !password) {
      this.showError('Please enter both username and password');
      return;
    }

    // Show loading state
    submitBtn.disabled = true;
    btnText.style.display = 'none';
    btnLoader.style.display = 'inline-flex';

    // Simulate network delay for better UX
    await new Promise(resolve => setTimeout(resolve, 800));

    // Validate credentials
    if (username === AUTH_CONFIG.username && password === AUTH_CONFIG.password) {
      // Create session
      const session = {
        username,
        timestamp: Date.now(),
        expiresAt: Date.now() + (24 * 60 * 60 * 1000) // 24 hours
      };

      this.saveSession(session);
      this.isAuthenticated = true;

      // Redirect to dashboard
      window.location.href = 'admin.html';
    } else {
      // Show error
      this.showError('Invalid username or password');
      
      // Reset button state
      submitBtn.disabled = false;
      btnText.style.display = 'inline';
      btnLoader.style.display = 'none';
    }
  }

  showError(message) {
    const errorEl = document.getElementById('loginError');
    if (errorEl) {
      errorEl.textContent = message;
      errorEl.style.display = 'block';
    }
  }

  saveSession(session) {
    localStorage.setItem(AUTH_CONFIG.sessionKey, JSON.stringify(session));
  }

  getSession() {
    const sessionData = localStorage.getItem(AUTH_CONFIG.sessionKey);
    return sessionData ? JSON.parse(sessionData) : null;
  }

  validateSession(session) {
    if (!session || !session.expiresAt) {
      return false;
    }

    // Check if session has expired
    if (Date.now() > session.expiresAt) {
      this.clearSession();
      return false;
    }

    return true;
  }

  clearSession() {
    localStorage.removeItem(AUTH_CONFIG.sessionKey);
    this.isAuthenticated = false;
  }

  logout() {
    this.clearSession();
    window.location.href = 'index.html';
  }

  redirectToDashboard() {
    if (window.location.pathname.includes('index.html') || window.location.pathname === '/') {
      window.location.href = 'admin.html';
    }
  }

  requireAuth() {
    const session = this.getSession();
    if (!session || !this.validateSession(session)) {
      window.location.href = 'index.html';
      return false;
    }
    return true;
  }
}

// Initialize auth manager
const authManager = new AuthManager();
window.authManager = authManager;
