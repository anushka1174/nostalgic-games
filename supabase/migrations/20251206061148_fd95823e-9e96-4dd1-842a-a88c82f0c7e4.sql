-- Create RPC functions for updating stats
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