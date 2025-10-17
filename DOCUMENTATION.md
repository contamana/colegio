# Learning Playoffs Documentation

## Overview

Learning Playoffs is an educational platform featuring a Telegram bot with interactive web interfaces for both clients and administrators. The system supports real-time voting, leaderboards, timer management, and comprehensive UX enhancements with full accessibility support.

## Table of Contents

1. [Architecture](#architecture)
2. [Getting Started](#getting-started)
3. [Usage Instructions](#usage-instructions)
4. [UI Features](#ui-features)
5. [Accessibility](#accessibility)
6. [Development](#development)
7. [Known Limitations](#known-limitations)
8. [Running Multiple Clients Locally](#running-multiple-clients-locally)
9. [Troubleshooting](#troubleshooting)

---

## Architecture

### Project Structure

```
project/
├── assets/
│   ├── css/
│   │   └── theme.css          # Complete styling system with themes
│   └── js/
│       └── ui-enhancements.js # Client-side logic for timers, voting, feedback
├── index.html                  # Client view interface
├── admin.html                  # Admin dashboard
└── DOCUMENTATION.md            # This file
```

### Technology Stack

- **Frontend**: Pure HTML5, CSS3, vanilla JavaScript (ES6+)
- **Styling**: CSS Custom Properties (CSS Variables) for theming
- **Fonts**: Inter (Google Fonts) for optimal readability
- **Accessibility**: WCAG 2.1 AA compliant

---

## Getting Started

### Prerequisites

- Modern web browser (Chrome 90+, Firefox 88+, Safari 14+, Edge 90+)
- Local web server (for development)
- Optional: Node.js for advanced development workflows

### Quick Start

1. **Clone or download the repository**

```bash
git clone <repository-url>
cd project
```

2. **Start a local web server**

Using Python:
```bash
python3 -m http.server 8000
```

Using Node.js (with `http-server`):
```bash
npx http-server -p 8000
```

3. **Open in browser**

- Client view: `http://localhost:8000/index.html`
- Admin view: `http://localhost:8000/admin.html`

---

## Usage Instructions

### Client View (`index.html`)

**Purpose**: Allows participants to view active rounds, cast votes, and track leaderboards.

#### Key Features:

1. **Round Timer**
   - Displays countdown in MM:SS format
   - Visual progress bar shows remaining time
   - Automatically disables voting when time expires

2. **Voting Panel**
   - Three voting options with descriptive metadata
   - One vote per round (buttons disable after submission)
   - Loading states during submission
   - Success/error feedback with animations

3. **Leaderboard**
   - Real-time team standings
   - Momentum indicators (▲/▼ trends)
   - Top performer highlighted with trophy icon
   - Responsive table/card layout

#### User Workflow:

1. Open client view
2. Wait for round to start (timer will appear)
3. Read voting options carefully
4. Click "Submit vote" on preferred option
5. View confirmation message
6. Monitor leaderboard for results

### Admin View (`admin.html`)

**Purpose**: Allows instructors/administrators to control rounds, monitor stats, and reset data.

#### Key Features:

1. **Session Manager**
   - Configure round duration (1-30 minutes)
   - Start/Stop round controls
   - Reset all data functionality
   - Clear guidance for destructive actions

2. **Live Stats**
   - Active round timer
   - Participant engagement metrics
   - Vote submission tracking

3. **Master Leaderboard**
   - Full team rankings with star ratings
   - Winner highlighting
   - Performance momentum tracking

#### Admin Workflow:

1. Open admin view
2. Set round duration
3. Click "Start round" to begin
4. Monitor stats in real-time
5. Click "Stop round" to end early (if needed)
6. Use "Reset all data" to clear everything for new session

---

## UI Features

### Theming System

Two distinct themes differentiate user roles:

#### Client Theme (Cyan/Blue)
- **Primary accent**: `#38bdf8` (sky blue)
- **Background**: Dark navy with subtle gradients
- **Use case**: Public-facing voting interface

#### Admin Theme (Purple/Indigo)
- **Primary accent**: `#818cf8` (indigo)
- **Background**: Deep black with purple undertones
- **Use case**: Privileged control panel

### Responsive Design

The interface adapts across all screen sizes:

**Desktop (> 928px)**
- Two-column grid layout
- Full table view for leaderboards
- Side-by-side panels

**Tablet (480px - 928px)**
- Single column layout
- Stacked cards
- Responsive table headers

**Mobile (< 480px)**
- Card-based leaderboard layout
- Full-width buttons
- Compact timer display
- Table transforms to definition list format

### Visual Feedback

#### Loading States
- Button spinners during submission
- Overlay spinners for full-page loading
- "Submitting..." text indication

#### Animations
- **Vote pulse**: Card scales slightly on successful vote
- **Fade-in**: Smooth entry for banners and messages
- **Progress bars**: Linear countdown animation
- **Hover effects**: Subtle transforms and shadows

#### Status Banners
- **Info** (blue): General information
- **Warning** (yellow): Timeouts and cautions
- **Danger** (red): Errors and critical actions
- **Success** (green): Confirmations (in vote feedback)

### Star Rating System

Visualizes team performance with 1-5 star scale:
- ★ Full star
- ⯨ Half star  
- ☆ Empty star (30% opacity)

Includes proper ARIA labels for screen readers.

---

## Accessibility

### WCAG 2.1 AA Compliance

All interactive elements meet or exceed accessibility standards:

#### Color Contrast
- Text contrast ratios: **4.5:1** minimum
- Large text: **3:1** minimum
- Interactive elements: **3:1** minimum
- Tested with Chrome DevTools Accessibility Inspector

#### Keyboard Navigation
- All buttons and links are keyboard accessible
- Focus indicators visible with `outline` styles
- Tab order follows logical flow
- Skip links available for screen readers

#### Screen Reader Support
- Semantic HTML (`<main>`, `<section>`, `<header>`, `<footer>`)
- ARIA labels for complex widgets
- Live regions (`aria-live="polite"`) for dynamic updates
- Hidden labels (`.sr-only`) for icon-only buttons
- Proper table headers with `scope` attributes

#### Motion Preferences
```css
@media (prefers-reduced-motion: reduce) {
  /* Disables animations for users with motion sensitivity */
}
```

#### Form Accessibility
- Labels properly associated with inputs
- Help text connected via `aria-describedby`
- Error messages announced to screen readers
- Required fields clearly marked

---

## Development

### CSS Architecture

The stylesheet uses a **design token** system:

```css
:root {
  /* Spacing scale */
  --space-2xs: 0.25rem;  /* 4px */
  --space-xs: 0.5rem;    /* 8px */
  --space-sm: 0.75rem;   /* 12px */
  --space-md: 1rem;      /* 16px */
  --space-lg: 1.5rem;    /* 24px */
  --space-xl: 2rem;      /* 32px */
  
  /* Color system */
  --color-bg: /* theme-specific */
  --color-accent: /* theme-specific */
  /* ... */
}
```

**Benefits:**
- Consistent spacing and sizing
- Easy theme switching
- Maintainable color palette
- Responsive type scale

### JavaScript API

The `UIEnhancer` class provides core functionality:

#### Instance Methods

```javascript
const enhancer = new UIEnhancer();

// Start a timer
enhancer.startTimer(element, endTime, duration);

// Show loading overlay
enhancer.showLoadingOverlay(container);

// Hide loading overlay
enhancer.hideLoadingOverlay(container);

// Announce to screen readers
enhancer.announce('Important update');
```

#### Static Methods

```javascript
// Render star rating HTML
UIEnhancer.renderStarRating(4.5);

// Highlight leaderboard winners
UIEnhancer.highlightLeaderboardWinners(tableElement, 1);

// Show error banner
UIEnhancer.showErrorBanner(container, 'An error occurred');

// Show reset confirmation
UIEnhancer.showResetConfirmation(() => {
  // Handle reset
});
```

#### Custom Events

```javascript
// Trigger loading overlay
document.dispatchEvent(new CustomEvent('loading:show', {
  detail: { target: containerElement }
}));

// Timer timeout event
document.addEventListener('timer:timeout', (e) => {
  console.log('Timer expired:', e.detail.timerId);
});
```

### Extending Functionality

#### Adding New Vote Options

In `index.html`, duplicate a `.vote-option` block:

```html
<article class="vote-option" data-option-id="delta">
  <h3 class="vote-option__title">Option Delta</h3>
  <p class="vote-option__meta">Your description here</p>
  <div class="vote-option__action">
    <button class="button vote-option__button" type="button">
      Submit vote
    </button>
  </div>
</article>
```

#### Customizing Timer Duration

Set the `data-duration` attribute (in seconds):

```html
<div class="timer" data-timer data-duration="180">
  <!-- 3 minutes = 180 seconds -->
</div>
```

Or use an end timestamp:

```html
<div class="timer" data-timer data-end-time="2024-12-31T23:59:59Z">
  <!-- Countdown to specific time -->
</div>
```

---

## Known Limitations

### Current Constraints

1. **No Backend Integration**
   - Vote submissions are simulated (see `submitVote()` method)
   - Leaderboard data is static HTML
   - Timer synchronization is client-side only
   - **Impact**: Multi-user coordination requires manual refresh

2. **Local Storage Persistence**
   - No state persistence between page reloads
   - User votes not saved
   - **Workaround**: Implement localStorage or connect to backend API

3. **Real-time Updates**
   - No WebSocket or Server-Sent Events
   - Leaderboard doesn't auto-update
   - **Workaround**: Use polling or WebSocket library

4. **Authentication**
   - No user login system
   - No role-based access control
   - **Impact**: Anyone can access admin panel

5. **Mobile Safari Quirks**
   - CSS `backdrop-filter` may have reduced performance
   - Some emoji (half-star) may render differently
   - **Workaround**: Use fallback styles or SVG icons

6. **Browser Compatibility**
   - Requires ES6+ support (no IE11)
   - CSS Grid and Custom Properties required
   - **Minimum versions**: Chrome 90+, Firefox 88+, Safari 14+

### Security Considerations

⚠️ **Important**: This is a demonstration/prototype. Before production use:

- Implement authentication/authorization
- Add CSRF protection
- Sanitize all user inputs
- Use HTTPS
- Add rate limiting
- Validate all data server-side

---

## Running Multiple Clients Locally

### Scenario: Testing Multi-User Interactions

**Goal**: Simulate multiple participants voting simultaneously.

### Method 1: Multiple Browser Windows

1. Open first window (Client A):
   ```
   http://localhost:8000/index.html
   ```

2. Open second window (Client B):
   - **Same browser**: Open new window (Cmd/Ctrl + N)
   - Right-click first link → "Open in new window"

3. Repeat for additional clients

**Limitation**: All windows share same session storage, so votes may conflict.

### Method 2: Different Browsers

Run the same URL in different browsers:

- Chrome: `http://localhost:8000/index.html`
- Firefox: `http://localhost:8000/index.html`
- Safari: `http://localhost:8000/index.html`
- Edge: `http://localhost:8000/index.html`

**Benefit**: Complete session isolation.

### Method 3: Incognito/Private Windows

Open multiple incognito windows in the same browser:

1. Chrome: Cmd/Ctrl + Shift + N
2. Navigate to `http://localhost:8000/index.html`
3. Repeat for more clients

**Benefit**: Session isolation without installing multiple browsers.

### Method 4: Browser Profiles

Create separate Chrome/Firefox profiles:

**Chrome:**
```bash
# Profile 1
/Applications/Google\ Chrome.app/Contents/MacOS/Google\ Chrome --user-data-dir=/tmp/chrome-profile-1

# Profile 2
/Applications/Google\ Chrome.app/Contents/MacOS/Google\ Chrome --user-data-dir=/tmp/chrome-profile-2
```

**Firefox:**
```bash
firefox -P profile1 -no-remote
firefox -P profile2 -no-remote
```

### Method 5: Network Testing (Multiple Devices)

Share your local server across your network:

1. Find your local IP:
   ```bash
   # macOS/Linux
   ifconfig | grep "inet "
   
   # Windows
   ipconfig
   ```

2. Start server with network binding:
   ```bash
   python3 -m http.server 8000 --bind 0.0.0.0
   ```

3. Access from other devices:
   ```
   http://YOUR_LOCAL_IP:8000/index.html
   ```

**Example**: `http://192.168.1.100:8000/index.html`

### Testing Admin + Clients Simultaneously

1. **Admin window**: `http://localhost:8000/admin.html`
2. **Client 1**: `http://localhost:8000/index.html` (Incognito)
3. **Client 2**: `http://localhost:8000/index.html` (Firefox)
4. **Client 3**: `http://localhost:8000/index.html` (Safari)

**Workflow:**
- Admin starts a round
- All clients manually refresh to sync
- Clients cast votes
- Admin monitors (simulated) stats
- Admin resets for next round

---

## Troubleshooting

### Timer Not Starting

**Symptoms**: Timer shows 0:00 or doesn't countdown

**Solutions:**
1. Check `data-duration` attribute is present
2. Verify JavaScript loaded (`ui-enhancements.js`)
3. Open browser console for errors
4. Ensure timer element has correct class names

```html
<div class="timer" data-timer data-duration="60">
  <span class="timer__value">1:00</span>
  <div class="timer__progress">
    <div class="timer__progress-bar"></div>
  </div>
</div>
```

### Vote Button Not Working

**Symptoms**: Clicking vote button does nothing

**Solutions:**
1. Check browser console for JavaScript errors
2. Verify button has class `vote-option__button`
3. Ensure parent has `data-option-id` attribute
4. Check if button is already disabled

### Styles Not Loading

**Symptoms**: Unstyled HTML, no colors/layout

**Solutions:**
1. Verify `theme.css` path is correct
2. Check browser developer tools → Network tab
3. Ensure web server is serving CSS with correct MIME type
4. Clear browser cache (Cmd/Ctrl + Shift + R)

### Accessibility Issues

**Testing tools:**
- Chrome: Lighthouse (DevTools → Lighthouse tab)
- Firefox: Accessibility Inspector (DevTools → Accessibility)
- NVDA/JAWS: Screen reader testing
- aXe DevTools: Browser extension

### Mobile Layout Broken

**Solutions:**
1. Check viewport meta tag is present:
   ```html
   <meta name="viewport" content="width=device-width, initial-scale=1" />
   ```
2. Test in browser device emulation mode
3. Verify no `min-width` values override responsive styles

### Custom Events Not Firing

**Debug:**
```javascript
// Add listeners to verify events
document.addEventListener('timer:timeout', (e) => {
  console.log('Timer timeout:', e.detail);
});

document.addEventListener('loading:show', (e) => {
  console.log('Loading shown');
});
```

---

## Contributing

### Code Style Guidelines

- **CSS**: Use BEM-inspired class names (`.block__element--modifier`)
- **JavaScript**: Use JSDoc comments for all functions
- **HTML**: Semantic elements, ARIA attributes for accessibility
- **Indentation**: 2 spaces

### Pull Request Process

1. Fork the repository
2. Create feature branch (`feat/your-feature`)
3. Write descriptive commit messages
4. Test across multiple browsers
5. Run accessibility audit
6. Submit PR with clear description

---

## License

See LICENSE file for details.

---

## Support

For issues, questions, or contributions:
- Open an issue on GitHub
- Check existing documentation
- Review browser console for errors

---

**Last Updated**: 2024
**Version**: 1.0.0
**Maintained by**: Educational Projects Team
