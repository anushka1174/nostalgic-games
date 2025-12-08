# 🔧 FIX: Apply Database Migration

## The Problem
You're seeing "Failed to join game" because the `join_game()` function doesn't exist in your Supabase database yet.

## The Solution (Follow these steps):

### Step 1: Open Supabase Dashboard
1. Go to https://supabase.com/dashboard
2. Select your project
3. Click on "SQL Editor" in the left sidebar
4. Click "New Query"

### Step 2: Copy & Run the SQL
1. Open the file: `supabase/APPLY_THIS_SQL.sql`
2. Copy ALL the content (entire file)
3. Paste it into the Supabase SQL Editor
4. Click the "RUN" button (or press Ctrl+Enter)

### Step 3: Verify Success
You should see a success message saying:
- ✅ Policy dropped
- ✅ Policies created
- ✅ Function created

### Step 4: Test Your App
1. Refresh your app in the browser
2. Player 1: Click "Create Multiplayer Game"
3. Copy the 6-character code (e.g., "A3B5C7")
4. Player 2: Click "Join Game by Code"
5. Enter the code
6. It should work! 🎉

## What This Migration Does:
- ✅ Fixes database permissions (RLS policies)
- ✅ Creates the `join_game()` function
- ✅ Allows joining by 6-character lobby codes
- ✅ Allows joining by full UUID (backup)
- ✅ Prevents joining already-started games
- ✅ Handles edge cases and race conditions

## Troubleshooting:
If it still doesn't work:
1. Open browser console (F12)
2. Look for error messages when joining
3. Check if you see "function does not exist" - means migration not applied
4. Make sure you're logged in to both player accounts

## Need Help?
The console will now show detailed error messages to help debug!
