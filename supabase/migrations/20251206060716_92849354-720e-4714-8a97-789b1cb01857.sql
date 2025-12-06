-- Create profiles table for user stats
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

-- Create games table for all game states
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

CREATE POLICY "Players can update their games" 
ON public.games FOR UPDATE 
TO authenticated 
USING (auth.uid() = player_1_id OR auth.uid() = player_2_id);

CREATE POLICY "Host can delete pending games" 
ON public.games FOR DELETE 
TO authenticated 
USING (auth.uid() = player_1_id AND status = 'pending');

-- Enable realtime for games table
ALTER PUBLICATION supabase_realtime ADD TABLE public.games;

-- Function to update updated_at timestamp
CREATE OR REPLACE FUNCTION public.update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = now();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Triggers for updated_at
CREATE TRIGGER update_profiles_updated_at
    BEFORE UPDATE ON public.profiles
    FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_games_updated_at
    BEFORE UPDATE ON public.games
    FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();