# Bingo Game - Setup Guide

## Quick Start for Bingo Multiplayer Code Joining

The Bingo game now supports joining via 6-character lobby codes (just like Tic-Tac-Toe).

### Step 1: Run the Bingo Setup SQL

You need to create the `join_game_bingo` RPC function in your Supabase database:

1. **Go to Supabase Dashboard**
   - Open: https://supabase.com/dashboard/project/YOUR_PROJECT_ID/sql/new
   - Replace `YOUR_PROJECT_ID` with your actual project ID

2. **Copy the SQL Code**
   - Open: `supabase/BINGO_SETUP.sql` in this project
   - Copy ALL the code

3. **Paste and Run**
   - Paste the code into the Supabase SQL editor
   - Click the green "RUN" button
   - Wait for it to complete (you should see a success message)

### Step 2: Test the Feature

1. **Player 1 - Create a Game**
   - Go to Bingo Lobby
   - Click "CREATE NEW GAME"
   - A dialog will appear showing a 6-character code (e.g., `AF1375`)
   - Click "COPY CODE" to copy it
   - Click "ENTER GAME" to go to the game screen

2. **Player 2 - Join with Code**
   - Open Bingo Lobby (in a different browser or incognito window)
   - Click "JOIN BY ID"
   - Paste or type the 6-character code
   - Click "JOIN"
   - Game will start automatically!

### What Happens Behind the Scenes

- **Player 1 creates a game**: A random bingo card is generated for Player 1
- **Player 2 joins with code**: A random bingo card is generated for Player 2
- **Game starts**: Both players are assigned and can play
- **Code lookup**: The RPC function finds games by matching the first 6 characters of the game UUID

### Troubleshooting

**"Database Setup Required" Error**
- This means the `join_game_bingo` function hasn't been created yet
- Follow Step 1 above to run the SQL

**"Game not found with that code" Error**
- The code doesn't match any pending games
- Make sure the code is correct
- Make sure the game creator hasn't already started the game with another player

**"Failed to join game. It may have been taken by another player"**
- Two players tried to join the same game at the same time
- The first one got in, try creating a new game

## Files Modified

- `src/pages/BingoLobby.tsx` - Added code generation and join logic
- `supabase/BINGO_SETUP.sql` - SQL function to handle joining by code
