import { useEffect, useState, useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';

interface GameState {
  board: (string | null)[];
  currentPlayer: 'X' | 'O';
  player1Symbol: 'X' | 'O';
  player2Symbol: 'X' | 'O';
}

interface Game {
  id: string;
  player_1_id: string;
  player_2_id: string | null;
  status: string;
  winner_id: string | null;
  state: GameState;
}

interface UseRealtimeGameOptions {
  gameId: string;
  onPlayerJoined?: () => void;
  onGameUpdated?: (game: Game) => void;
  onGameComplete?: () => void;
}

export function useRealtimeGame({
  gameId,
  onPlayerJoined,
  onGameUpdated,
  onGameComplete,
}: UseRealtimeGameOptions) {
  const [game, setGame] = useState<Game | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchGame = useCallback(async () => {
    try {
      const { data, error: fetchError } = await supabase
        .from('games')
        .select('*')
        .eq('id', gameId)
        .maybeSingle();

      if (fetchError) {
        setError(fetchError.message);
        return;
      }

      if (!data) {
        setError('Game not found');
        return;
      }

      setGame(data as unknown as Game);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unknown error');
    } finally {
      setLoading(false);
    }
  }, [gameId]);

  useEffect(() => {
    // Initial fetch
    fetchGame();

    // Set up real-time subscription
    const channel = supabase
      .channel(`game-${gameId}`, {
        config: {
          broadcast: { self: true },
        },
      })
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'games',
          filter: `id=eq.${gameId}`,
        },
        (payload) => {
          console.log('Real-time game update:', payload);

          const newGame = payload.new as unknown as Game;
          const oldGame = payload.old as unknown as Game;

          // Check if player 2 just joined
          if (
            oldGame &&
            !oldGame.player_2_id &&
            newGame.player_2_id &&
            onPlayerJoined
          ) {
            onPlayerJoined();
          }

          // Check if game just completed
          if (
            oldGame &&
            oldGame.status !== 'complete' &&
            newGame.status === 'complete' &&
            onGameComplete
          ) {
            onGameComplete();
          }

          setGame(newGame);

          if (onGameUpdated) {
            onGameUpdated(newGame);
          }
        }
      )
      .subscribe((status) => {
        console.log('Realtime subscription status:', status);
      });

    return () => {
      supabase.removeChannel(channel);
    };
  }, [gameId, fetchGame, onPlayerJoined, onGameUpdated, onGameComplete]);

  return { game, loading, error, refetch: fetchGame };
}
