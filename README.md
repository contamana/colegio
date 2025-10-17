# Learning Playoffs – Telegram Bot Companion UI

This project delivers polished, accessible, and responsive web interfaces for the Learning Playoffs Telegram bot. It includes dedicated views for participants (client view) and facilitators (admin view), complete with animated loading states, countdown timers, interactive leaderboards, and clear guidance for every step of the session.

## Features

- 🎨 **Distinct themes** for client and admin experiences
- 📱 **Responsive layout** that adapts to phones, tablets, and desktops
- ♿ **Accessibility first** design meeting WCAG 2.1 AA contrast and keyboard support
- ⚡ **Visual feedback**: loading indicators, animated vote confirmation, timeout banners
- ⭐ **Leaderboard polish** with trophy highlights and star ratings
- 🧭 **Clear messaging** for errors, timeouts, and reset flows

## Getting Started

1. Clone the repository and navigate to the project folder:

   ```bash
   git clone <repository-url>
   cd project
   ```

2. Start a lightweight local server (example using Python):

   ```bash
   python3 -m http.server 8000
   ```

3. Open the interfaces in your browser:
   - **Client view**: [http://localhost:8000/index.html](http://localhost:8000/index.html)
   - **Admin view**: [http://localhost:8000/admin.html](http://localhost:8000/admin.html)

## Usage Highlights

- **Clients** can cast a single vote per round, watch the animated timer, and follow the real-time leaderboard cards that scale beautifully on small screens.
- **Admins** can launch or stop rounds, reset data with confirmation dialogs, and monitor engagement statistics with high-contrast status banners.
- Both views include accessible color palettes, live-region announcements, and fallback behavior for reduced-motion users.

## Known Limitations

- Vote submissions and leaderboard updates are simulated on the front end—connect your backend or Telegram bot API for real persistence.
- State does not persist after refresh. Local storage or server calls can be added if required.
- Authentication/authorization is not included. Ensure you gate access to `admin.html` in production environments.

## Running Multiple Clients Locally

To simulate multiple participants:

- Open `index.html` in different browsers (Chromium, Firefox, Safari) or in multiple private/incognito windows.
- Use separate browser profiles for isolated sessions.
- Bind your development server to `0.0.0.0` and connect from other devices on the same network: `python3 -m http.server 8000 --bind 0.0.0.0`.

For more detailed instructions, accessibility notes, and troubleshooting tips, see [DOCUMENTATION.md](./DOCUMENTATION.md).

---

**License**: MIT (see [LICENSE](./LICENSE))
