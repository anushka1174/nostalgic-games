import { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '@/hooks/useAuth';
import { supabase } from '@/integrations/supabase/client';
import { toast } from '@/hooks/use-toast';
import { User, Users, Home } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';

interface Game {
  id: string;
  player_1_id: string;
  status: string;
  created_at: string;
  profiles: { username: string | null } | null;
}

export default function TicTacToeLobby() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [games, setGames] = useState<Game[]>([]);
  const [loading, setLoading] = useState(true);
  const [joinGameId, setJoinGameId] = useState('');
  const [isJoinDialogOpen, setIsJoinDialogOpen] = useState(false);

  useEffect(() => {
    fetchGames();

    const channel = supabase
      .channel('tictactoe-lobby')
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'games',
          filter: 'game_type=eq.tictactoe',
        },
        () => {
          fetchGames();
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, []);

  const fetchGames = async () => {
    const { data, error } = await supabase
      .from('games')
      .select(`
        id,
        player_1_id,
        status,
        created_at,
        profiles:player_1_id(username)
      `)
      .eq('game_type', 'tictactoe')
      .eq('status', 'pending')
      .order('created_at', { ascending: false });

    if (!error && data) {
      setGames(data as unknown as Game[]);
    }
    setLoading(false);
  };

  const createGame = async () => {
    const initialState = {
      board: Array(9).fill(null),
      currentPlayer: 'X',
      player1Symbol: 'X',
      player2Symbol: 'O',
    };

    const { data, error } = await supabase
      .from('games')
      .insert({
        game_type: 'tictactoe',
        player_1_id: user?.id,
        state: initialState,
      })
      .select()
      .single();

    if (error) {
      toast({
        title: 'Error',
        description: 'Failed to create game',
        variant: 'destructive',
      });
    } else if (data) {
      navigate(`/tictactoe/${data.id}`);
    }
  };

  const joinGame = async (gameId: string) => {
    const { data: game, error: fetchError } = await supabase
      .from('games')
      .select('*')
      .eq('id', gameId)
      .eq('game_type', 'tictactoe')
      .maybeSingle();

    if (fetchError || !game) {
      toast({
        title: 'Error',
        description: 'Game not found',
        variant: 'destructive',
      });
      return;
    }

    if (game.status !== 'pending') {
      toast({
        title: 'Error',
        description: 'Game already started',
        variant: 'destructive',
      });
      return;
    }

    if (game.player_1_id === user?.id) {
      navigate(`/tictactoe/${gameId}`);
      return;
    }

    const { error: updateError } = await supabase
      .from('games')
      .update({
        player_2_id: user?.id,
        status: 'started',
      })
      .eq('id', gameId);

    if (updateError) {
      toast({
        title: 'Error',
        description: 'Failed to join game',
        variant: 'destructive',
      });
    } else {
      navigate(`/tictactoe/${gameId}`);
    }
  };

  const handleJoinById = () => {
    if (joinGameId.trim()) {
      joinGame(joinGameId.trim());
      setIsJoinDialogOpen(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#1a1f3c] p-4 flex flex-col">
      <div className="max-w-lg mx-auto w-full flex-1 flex flex-col">
        {/* Header */}
        <div className="flex justify-between items-center mb-8">
          <Link 
            to="/" 
            className="w-10 h-10 bg-[#252b4a] rounded-xl flex items-center justify-center hover:bg-[#2d3456] transition-colors"
          >
            <Home className="w-5 h-5 text-white" />
          </Link>
          <Link 
            to="/dashboard" 
            className="text-white/60 text-sm font-mono hover:text-white transition-colors"
          >
            My Stats
          </Link>
        </div>

        {/* Logo */}
        <div className="flex flex-col items-center mb-12">
          <div className="w-24 h-24 bg-[#4a5cd8] rounded-2xl flex items-center justify-center mb-4 relative">
            <span className="text-white text-3xl font-bold absolute top-3 left-3">X</span>
            <span className="text-white text-3xl font-bold absolute bottom-3 right-3">O</span>
          </div>
          <h1 className="text-3xl font-mono font-bold text-[#4a5cd8]">
            Tic-Tac-Toe
          </h1>
        </div>

        {/* Main Actions */}
        <div className="space-y-4 mb-8">
          <Link
            to="/tictactoe/bot"
            className="w-full bg-white text-[#1a1f3c] font-mono font-bold py-4 px-6 rounded-xl flex items-center gap-4 hover:bg-white/90 transition-colors"
          >
            <User className="w-6 h-6" />
            Play Solo (vs Bot)
          </Link>
          
          <button
            onClick={createGame}
            className="w-full bg-white text-[#1a1f3c] font-mono font-bold py-4 px-6 rounded-xl flex items-center gap-4 hover:bg-white/90 transition-colors"
          >
            <Users className="w-6 h-6" />
            Create Multiplayer Game
          </button>

          <Dialog open={isJoinDialogOpen} onOpenChange={setIsJoinDialogOpen}>
            <DialogTrigger asChild>
              <button className="w-full bg-[#4a5568] text-white font-mono font-bold py-4 px-6 rounded-xl flex items-center justify-center hover:bg-[#4a5568]/80 transition-colors">
                Join Game by ID
              </button>
            </DialogTrigger>
            <DialogContent className="bg-[#252b4a] border-0 rounded-2xl">
              <DialogHeader>
                <DialogTitle className="font-mono text-xl text-white">
                  Join Game
                </DialogTitle>
              </DialogHeader>
              <div className="space-y-4">
                <Input
                  placeholder="Enter Game ID"
                  value={joinGameId}
                  onChange={(e) => setJoinGameId(e.target.value)}
                  className="font-mono bg-[#1a1f3c] border-0 text-white rounded-xl py-3"
                />
                <button
                  onClick={handleJoinById}
                  className="w-full bg-white text-[#1a1f3c] font-mono font-bold py-3 rounded-xl hover:bg-white/90 transition-colors"
                >
                  Join
                </button>
              </div>
            </DialogContent>
          </Dialog>
        </div>

        {/* Open Games */}
        <div className="bg-[#252b4a] rounded-2xl p-6 flex-1">
          <h2 className="text-xl font-mono font-bold text-white mb-4">
            Open Games
          </h2>

          {loading ? (
            <div className="text-center font-mono text-white/60 animate-pulse py-8">
              Loading...
            </div>
          ) : games.length === 0 ? (
            <div className="text-center font-mono text-white/60 py-8">
              No open games. Create one to start!
            </div>
          ) : (
            <div className="space-y-3">
              {games.map((game) => (
                <div
                  key={game.id}
                  className="flex justify-between items-center p-4 bg-[#1a1f3c] rounded-xl"
                >
                  <div className="font-mono">
                    <div className="text-white font-bold text-sm">
                      {game.profiles?.username || 'Anonymous'}
                    </div>
                    <div className="text-xs text-white/40">
                      {game.id.slice(0, 8)}...
                    </div>
                  </div>
                  <div className="flex gap-2 items-center">
                    <span className="px-3 py-1 bg-[#4a5cd8]/20 text-[#4a5cd8] font-mono text-xs rounded-lg">
                      Waiting
                    </span>
                    {game.player_1_id !== user?.id && (
                      <button
                        onClick={() => joinGame(game.id)}
                        className="px-4 py-2 bg-white text-[#1a1f3c] font-mono text-sm font-bold rounded-lg hover:bg-white/90 transition-colors"
                      >
                        Join
                      </button>
                    )}
                    {game.player_1_id === user?.id && (
                      <button
                        onClick={() => navigate(`/tictactoe/${game.id}`)}
                        className="px-4 py-2 bg-[#4a5cd8] text-white font-mono text-sm font-bold rounded-lg hover:bg-[#4a5cd8]/80 transition-colors"
                      >
                        Enter
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
