-- =====================================================
-- RUN THIS SQL IN YOUR SUPABASE DASHBOARD SQL EDITOR
-- =====================================================
-- Go to: https://supabase.com/dashboard/project/YOUR_PROJECT/sql/new
-- Copy and paste this entire file and click RUN
-- =====================================================

-- Drop the old update policy
DROP POLICY IF EXISTS "Players can update their games" ON public.games;

-- Create new policies that allow joining games
CREATE POLICY "Players can update their own games" 
ON public.games FOR UPDATE 
TO authenticated 
USING (auth.uid() = player_1_id OR auth.uid() = player_2_id);

-- Allow any authenticated user to join a pending game (set themselves as player_2_id)
CREATE POLICY "Anyone can join pending games" 
ON public.games FOR UPDATE 
TO authenticated 
USING (status = 'pending' AND player_2_id IS NULL);

-- Create RPC function to join a game by code (bypasses RLS for the join operation)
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

-- Create RPC function to join a Bingo game by code (bypasses RLS for the join operation)
CREATE OR REPLACE FUNCTION public.join_game_bingo(game_id_param TEXT)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER SET search_path = public
AS $$
DECLARE
    game_record RECORD;
    actual_game_id UUID;
    player2_card INT[];
BEGIN
    -- Try to parse as UUID first, if it fails, treat as lobby code
    BEGIN
        actual_game_id := game_id_param::UUID;
    EXCEPTION WHEN OTHERS THEN
        -- It's a lobby code (6 chars), find game by matching first 6 chars of UUID
        SELECT id INTO actual_game_id
        FROM public.games
        WHERE UPPER(REPLACE(id::TEXT, '-', '')) LIKE UPPER(game_id_param) || '%'
            AND game_type = 'bingo'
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
        AND game_type = 'bingo'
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
    
    -- Generate a random bingo card for player 2 (numbers 1-25 shuffled)
    WITH random_numbers AS (
        SELECT array_agg(num ORDER BY RANDOM()) as shuffled
        FROM generate_series(1, 25) as num
    )
    SELECT shuffled INTO player2_card FROM random_numbers;
    
    -- Update the game to add player 2 and generate their card
    UPDATE public.games
    SET player_2_id = auth.uid(),
        status = 'started',
        state = jsonb_set(
            state,
            '{player2Card}',
            to_jsonb(player2_card)
        ),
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
