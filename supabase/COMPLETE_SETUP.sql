-- =====================================================
-- COMPLETE DATABASE SETUP FOR NOSTALGIC GAMES
-- =====================================================
-- RUN THIS ENTIRE FILE IN SUPABASE SQL EDITOR
-- Go to: https://supabase.com/dashboard/project/YOUR_PROJECT/sql/new
-- Copy and paste this ENTIRE file and click RUN
-- =====================================================

-- Step 1: Create profiles table for user stats
CREATE TABLE public.profiles (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL UNIQUE,
    username TEXT,
    tictactoe_wins INTEGER DEFAULT 0 NOT NULL,
    tictactoe_losses INTEGER DEFAULT 0 NOT NULL,
    bingo_wins INTEGER DEFAULT 0 NOT NULL,
    bingo_losses INTEGER DEFAULT 0 NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT now() NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT now() NOT NULL
);

-- Enable RLS on profiles
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

-- Profiles RLS policies
CREATE POLICY "Users can view all profiles" 
ON public.profiles FOR SELECT 
TO authenticated 
USING (true);

CREATE POLICY "Users can update own profile" 
ON public.profiles FOR UPDATE 
TO authenticated 
USING (auth.uid() = user_id);

CREATE POLICY "Users can insert own profile" 
ON public.profiles FOR INSERT 
TO authenticated 
WITH CHECK (auth.uid() = user_id);

-- Function to create profile on signup
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER SET search_path = public
AS $$
BEGIN
    INSERT INTO public.profiles (user_id, username)
    VALUES (new.id, new.raw_user_meta_data ->> 'username');
    RETURN new;
END;
$$;

-- Trigger for auto profile creation
CREATE TRIGGER on_auth_user_created
    AFTER INSERT ON auth.users
    FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- Step 2: Create games table for all game states
CREATE TABLE public.games (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    game_type TEXT NOT NULL CHECK (game_type IN ('tictactoe', 'bingo')),
    status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'started', 'complete')),
    player_1_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
    player_2_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
    winner_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    state JSONB NOT NULL DEFAULT '{}',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT now() NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT now() NOT NULL
);

-- Enable RLS on games
ALTER TABLE public.games ENABLE ROW LEVEL SECURITY;

-- Games RLS policies
CREATE POLICY "Anyone can view games" 
ON public.games FOR SELECT 
TO authenticated 
USING (true);

CREATE POLICY "Authenticated users can create games" 
ON public.games FOR INSERT 
TO authenticated 
WITH CHECK (auth.uid() = player_1_id);

CREATE POLICY "Players can update their own games" 
ON public.games FOR UPDATE 
TO authenticated 
USING (auth.uid() = player_1_id OR auth.uid() = player_2_id);

CREATE POLICY "Anyone can join pending games" 
ON public.games FOR UPDATE 
TO authenticated 
USING (status = 'pending' AND player_2_id IS NULL);

CREATE POLICY "Host can delete pending games" 
ON public.games FOR DELETE 
TO authenticated 
USING (auth.uid() = player_1_id AND status = 'pending');

-- Enable realtime for games table
ALTER PUBLICATION supabase_realtime ADD TABLE public.games;

-- Step 3: Function to update updated_at timestamp
CREATE OR REPLACE FUNCTION public.update_updated_at_column()
RETURNS TRIGGER 
LANGUAGE plpgsql
SECURITY DEFINER SET search_path = public
AS $$
BEGIN
    NEW.updated_at = now();
    RETURN NEW;
END;
$$;

-- Triggers for updated_at
CREATE TRIGGER update_profiles_updated_at
    BEFORE UPDATE ON public.profiles
    FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_games_updated_at
    BEFORE UPDATE ON public.games
    FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- Step 4: Create RPC functions for updating stats
CREATE OR REPLACE FUNCTION public.increment_tictactoe_wins(user_id_param UUID)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER SET search_path = public
AS $$
BEGIN
    UPDATE public.profiles SET tictactoe_wins = tictactoe_wins + 1 WHERE user_id = user_id_param;
END;
$$;

CREATE OR REPLACE FUNCTION public.increment_tictactoe_losses(user_id_param UUID)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER SET search_path = public
AS $$
BEGIN
    UPDATE public.profiles SET tictactoe_losses = tictactoe_losses + 1 WHERE user_id = user_id_param;
END;
$$;

CREATE OR REPLACE FUNCTION public.increment_bingo_wins(user_id_param UUID)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER SET search_path = public
AS $$
BEGIN
    UPDATE public.profiles SET bingo_wins = bingo_wins + 1 WHERE user_id = user_id_param;
END;
$$;

CREATE OR REPLACE FUNCTION public.increment_bingo_losses(user_id_param UUID)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER SET search_path = public
AS $$
BEGIN
    UPDATE public.profiles SET bingo_losses = bingo_losses + 1 WHERE user_id = user_id_param;
END;
$$;

-- Step 5: Create RPC function to join a game by code
CREATE OR REPLACE FUNCTION public.join_game(game_id_param TEXT)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER SET search_path = public
AS $$
DECLARE
    game_record RECORD;
    actual_game_id UUID;
BEGIN
    -- Try to parse as UUID first, if it fails, treat as lobby code
    BEGIN
        actual_game_id := game_id_param::UUID;
    EXCEPTION WHEN OTHERS THEN
        -- It's a lobby code (6 chars), find game by matching first 6 chars of UUID
        SELECT id INTO actual_game_id
        FROM public.games
        WHERE UPPER(REPLACE(id::TEXT, '-', '')) LIKE UPPER(game_id_param) || '%'
            AND game_type = 'tictactoe'
            AND status = 'pending'
            AND player_2_id IS NULL
        LIMIT 1;
        
        IF actual_game_id IS NULL THEN
            RETURN jsonb_build_object(
                'success', false,
                'error', 'Game not found with that code'
            );
        END IF;
    END;
    
    -- Get the game with the specified ID, game type, and status
    SELECT * INTO game_record
    FROM public.games
    WHERE id = actual_game_id
        AND game_type = 'tictactoe'
        AND status = 'pending'
        AND player_2_id IS NULL;
    
    -- Check if game exists
    IF NOT FOUND THEN
        RETURN jsonb_build_object(
            'success', false,
            'error', 'Game not found or already started'
        );
    END IF;
    
    -- Check if the user is trying to join their own game
    IF game_record.player_1_id = auth.uid() THEN
        RETURN jsonb_build_object(
            'success', true,
            'is_creator', true,
            'game_id', actual_game_id::TEXT
        );
    END IF;
    
    -- Update the game to add player 2
    UPDATE public.games
    SET player_2_id = auth.uid(),
        status = 'started',
        updated_at = now()
    WHERE id = actual_game_id
        AND status = 'pending'
        AND player_2_id IS NULL;
    
    -- Check if update was successful
    IF NOT FOUND THEN
        RETURN jsonb_build_object(
            'success', false,
            'error', 'Failed to join game. It may have been taken by another player.'
        );
    END IF;
    
    RETURN jsonb_build_object(
        'success', true,
        'is_creator', false,
        'game_id', actual_game_id::TEXT
    );
END;
$$;

-- =====================================================
-- SUCCESS! Your database is now set up!
-- =====================================================
-- Next steps:
-- 1. Refresh your app in the browser
-- 2. Sign up with new accounts
-- 3. Try creating and joining games with the lobby codes
-- 4. Everything should work now!
-- =====================================================
