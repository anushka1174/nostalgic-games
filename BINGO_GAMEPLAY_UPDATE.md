# Bingo Game - Turn-Based Gameplay Update

## Features Added

### 1. Turn-Based Gameplay
- **Player 1 starts first**: When a game is created, Player 1 automatically gets the first turn
- **Turn indicator**: Shows whose turn it is with a visual badge:
  - 🎮 YOUR TURN (Blue badge)
  - ⏳ OPPONENT'S TURN (Red badge, cannot click)
- **Automatic turn switching**: After each move, the turn automatically switches to the opponent

### 2. Line Completion & Visual Striking
- **Completed lines detection**: When 5 numbers are marked in a line (horizontal, vertical, or diagonal), the line is automatically detected
- **Visual highlighting**: Completed line numbers change color:
  - Blue: Regular marked number
  - Green: Part of a completed line
- **Strike effect**: Numbers in completed lines show a diagonal line through them
- **Line counter**: Shows "Lines: X/5" - when a player reaches 5 lines, they win!

### 3. Game State Updates
The game state now tracks:
```typescript
{
  player1Card: number[],
  player2Card: number[],
  player1Marked: boolean[],
  player2Marked: boolean[],
  player1Lines: number,
  player2Lines: number,
  currentTurn: string, // Which player's turn (player_1_id or player_2_id)
  player1CompletedLines: number[][], // Array of completed line indices
  player2CompletedLines: number[][], // Array of completed line indices
}
```

## How to Apply

### 1. Update SQL Function (BINGO_SETUP.sql)
If you already ran the old SQL, you need to run the updated version:

1. Go to Supabase Dashboard
2. Click SQL Editor → New Query
3. Copy the code from `supabase/BINGO_SETUP.sql`
4. Run it

The updated SQL will:
- Initialize `player1CompletedLines` and `player2CompletedLines` as empty arrays
- Initialize `player2Marked` array when Player 2 joins

### 2. Game Flow

**Creating a Game:**
- Player 1 gets first turn
- Dialog shows 6-character code
- Player 1 can copy and share code

**Joining a Game:**
- Player 2 enters the code
- Player 2 joins and game starts
- Player 1 has first turn

**Playing:**
1. Current player clicks numbers on their card
2. Same number marked on both players' cards
3. System checks for completed lines
4. Completed lines highlighted in green with strike-through
5. Turn switches to opponent
6. First player to complete 5 lines wins!

## Winning Line Patterns

A player wins by completing any 5 of these patterns:
- **Rows**: 5 horizontal lines
- **Columns**: 5 vertical lines  
- **Diagonals**: 2 diagonal lines (top-left to bottom-right, top-right to bottom-left)

## Visual Changes

- **Turn indicator badge**: Shows clearly whose turn it is
- **Disabled cards**: Opponent can't click when it's not their turn
- **Green highlighting**: Completed line numbers appear in green
- **Strike effect**: Diagonal line through completed numbers
- **Line counter**: "Lines: 3/5" shows progress toward winning

## Testing

To test locally:
1. Open Bingo Lobby in two browsers
2. Player 1: Click "CREATE NEW GAME"
3. Copy the code shown
4. Player 2: Click "JOIN BY ID" and paste the code
5. Game starts - Player 1 should see "🎮 YOUR TURN"
6. Click numbers to mark them
7. Watch completed lines highlight in green
8. First to 5 lines wins!
