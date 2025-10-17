# Quick Start Guide

Get the quiz application running in less than 5 minutes!

## Prerequisites

- Node.js (v14 or higher)
- npm (comes with Node.js)
- Modern web browser

## Installation & Setup

```bash
# Install dependencies
npm install

# Start the server
npm start
```

The server will start on http://localhost:3000

## Running Your First Quiz

### Step 1: Open Admin Panel

Open http://localhost:3000/admin in your browser

### Step 2: Create a Session

Click **"Create New Session"** button

You'll see:
- Session ID
- Client URL (share this with participants)
- Sample questions (automatically loaded)

### Step 3: Open Client Windows

Open the Client URL in 2-3 different browser windows/tabs to simulate multiple participants.

For example: http://localhost:3000/?session=YOUR_SESSION_ID

### Step 4: Join as Participants

In each client window:
1. Enter the Session ID (or it's already filled from the URL)
2. Enter a different username (e.g., "Alice", "Bob", "Charlie")
3. Click **"Join Session"**

You should see each participant in the waiting room with a count updating in real-time.

### Step 5: Start the Quiz

Back in the admin panel:
1. Click **"Start Session"** - Participants move to waiting room
2. Click **"Show Next Question"** - Question 1 appears for all participants

### Step 6: Answer Questions

In each client window:
1. Read the question
2. Click an answer button
3. Notice the button is disabled after clicking (single submission)
4. See "Answer submitted!" message

### Step 7: Reveal Results

In admin panel:
1. Click **"Reveal Results"**

In client windows:
- Correct answer shown in green
- Your answer (if wrong) shown in red
- Score and stars update
- Feedback screen appears

### Step 8: Continue with More Questions

Repeat steps 5-7 for remaining questions (the sample quiz has 3 questions)

### Step 9: View Final Leaderboard

After the last question's results:
1. In admin panel, click **"End Session & Show Leaderboard"**

In client windows:
- Personal ranking card appears (your position, score, stars)
- Full leaderboard displays all participants
- Top 3 have special gold/silver/bronze styling
- Your entry is highlighted with a blue border

## Testing Reconnection

1. During a quiz, close one of the client windows
2. Reopen it at the same Client URL
3. The client automatically reconnects and resumes at the correct state
4. Previously submitted answers are preserved

## Tips

- **Multiple devices**: Share the Client URL via QR code or link for testing on phones/tablets
- **Session persistence**: Refresh the admin page to see your session is saved
- **Custom questions**: Click "Add Question" in admin to create your own quiz
- **Query parameter**: Use `?session=SESSION_ID` in URL to pre-fill session ID

## Troubleshooting

### Port already in use
```bash
# Use a different port
PORT=8080 npm start
```

### Can't connect to server
- Check firewall settings
- Verify the server is running (you should see "Server running on port 3000")
- Try http://localhost:3000 instead of 127.0.0.1

### Participants not showing up
- Ensure all clients are using the same Session ID
- Check browser console for errors (F12)
- Refresh the admin page to see updated participant list

### Reconnection not working
- Check that browser allows localStorage
- Try in a non-incognito/private window
- Clear browser cache and localStorage if issues persist

## Next Steps

1. Read [README.md](README.md) for complete documentation
2. Read [IMPLEMENTATION.md](IMPLEMENTATION.md) for technical details
3. Customize questions via admin panel
4. Integrate with your own backend/database
5. Deploy to a server for real-world use

## Example Session Flow

```
[Admin Panel]
├── Create Session → Session ID: abc-123
├── Add/Edit Questions (or use samples)
├── Start Session
├── Show Question 1
│   └── Wait for answers
├── Reveal Results
├── Show Question 2
│   └── Wait for answers
├── Reveal Results
├── Show Question 3
│   └── Wait for answers
├── Reveal Results
└── End Session (Show Leaderboard)

[Client Windows]
├── Join with username
├── Wait in waiting room
├── Answer Question 1
├── See results and score
├── Answer Question 2
├── See results and score
├── Answer Question 3
├── See results and score
└── View final ranking and leaderboard
```

Enjoy your quiz! 🎉
