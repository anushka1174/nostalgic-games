import { useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';

interface PresenceState {
  user_id: string;
  username: string;
  game_id: string;
  timestamp: number;
}

export function useGamePresence(gameId: string, username: string | undefined, userId: string | undefined) {
  const [connectedPlayers, setConnectedPlayers] = useState<number>(0);

  useEffect(() => {
    if (!gameId || !userId) return;

    // Set up presence channel
    const channel = supabase.channel(`game-presence-${gameId}`, {
      config: {
        presence: {
          key: userId,
        },
      },
    });

    // Subscribe to presence changes
    channel
      .on('presence', { event: 'sync' }, () => {
        const state = channel.presenceState();
        const playerCount = Object.keys(state).length;
        console.log(`Players in game: ${playerCount}`);
        setConnectedPlayers(playerCount);
      })
      .on('presence', { event: 'join' }, ({ key, newPresences }) => {
        console.log(`Player joined:`, key, newPresences);
      })
      .on('presence', { event: 'leave' }, ({ key, leftPresences }) => {
        console.log(`Player left:`, key, leftPresences);
      })
      .subscribe(async (status) => {
        if (status === 'SUBSCRIBED') {
          // Broadcast that this user is in the game
          await channel.track({
            user_id: userId,
            username: username || 'Anonymous',
            game_id: gameId,
            timestamp: Date.now(),
          } as PresenceState);
        }
      });

    return () => {
      channel.untrack();
      supabase.removeChannel(channel);
    };
  }, [gameId, userId, username]);

  return { connectedPlayers };
}
