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
  const [lobbyCode, setLobbyCode] = useState('');
  const [isLobbyCodeDialogOpen, setIsLobbyCodeDialogOpen] = useState(false);

  useEffect(() => {
    fetchGames();

    // Set up real-time subscription for lobby games
    const channel = supabase
      .channel('tictactoe-lobby', {
        config: {
          broadcast: { self: true },
        },
      })
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'games',
          filter: 'game_type=eq.tictactoe AND status=eq.pending',
        },
        (payload) => {
          console.log('Lobby update:', payload);
          fetchGames(); // Refresh games list
        }
      )
      .subscribe((status) => {
        console.log('Lobby subscription status:', status);
        if (status === 'SUBSCRIBED') {
          console.log('Connected to lobby real-time updates');
        }
      });

    return () => {
      supabase.removeChannel(channel);
    };
  }, []);

  const generateLobbyCode = (uuid: string): string => {
    // Take first 6 chars of UUID (without hyphens) and uppercase for readability
    return uuid.replace(/-/g, '').substring(0, 6).toUpperCase();
  };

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
      const code = generateLobbyCode(data.id);
      setLobbyCode(code);
      setIsLobbyCodeDialogOpen(true);
      // Also navigate to game but keep dialog open for sharing
      setTimeout(() => navigate(`/tictactoe/${data.id}`), 100);
    }
  };

  const joinGame = async (gameId: string) => {
    try {
      console.log('Attempting to join game with code/ID:', gameId);
      
      // Use RPC function to join the game (supports both UUID and 6-char code)
      const { data, error } = await supabase.rpc('join_game', {
        game_id_param: gameId,
      });

      console.log('RPC Response:', { data, error });

      if (error) {
        console.error('RPC error:', error);
        
        // Check if the error is because the function doesn't exist
        if (error.message?.includes('function') || error.message?.includes('does not exist')) {
          toast({
            title: 'Database Error',
            description: 'Please apply the SQL migration first. Check APPLY_THIS_SQL.sql file.',
            variant: 'destructive',
          });
        } else {
          toast({
            title: 'Error',
            description: error.message || 'Failed to join game',
            variant: 'destructive',
          });
        }
        return;
      }

      if (!data || !data.success) {
        toast({
          title: 'Error',
          description: data?.error || 'Failed to join game',
          variant: 'destructive',
        });
        return;
      }

      // Successfully joined or is the creator
      if (!data.is_creator) {
        toast({
          title: 'Success',
          description: 'Joined game successfully!',
        });
      }
      // Use the game_id from the response (in case we joined by code)
      navigate(`/tictactoe/${data.game_id}`);
    } catch (error) {
      console.error('Unexpected error:', error);
      toast({
        title: 'Error',
        description: 'An unexpected error occurred',
        variant: 'destructive',
      });
    }
  };

  const handleJoinById = () => {
    if (joinGameId.trim()) {
      joinGame(joinGameId.trim().toUpperCase());
      setIsJoinDialogOpen(false);
      setJoinGameId('');
    }
  };

  const copyLobbyCode = () => {
    navigator.clipboard.writeText(lobbyCode);
    toast({
      title: 'Copied!',
      description: 'Lobby code copied to clipboard',
    });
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
                Join Game by Code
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
                  placeholder="Enter 6-digit Lobby Code"
                  value={joinGameId}
                  onChange={(e) => setJoinGameId(e.target.value.toUpperCase())}
                  maxLength={6}
                  className="font-mono bg-[#1a1f3c] border-0 text-white rounded-xl py-3 text-center text-2xl tracking-widest"
                />
                <button
                  onClick={handleJoinById}
                  disabled={joinGameId.length !== 6}
                  className="w-full bg-white text-[#1a1f3c] font-mono font-bold py-3 rounded-xl hover:bg-white/90 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  Join
                </button>
              </div>
            </DialogContent>
          </Dialog>

          <Dialog open={isLobbyCodeDialogOpen} onOpenChange={setIsLobbyCodeDialogOpen}>
            <DialogContent className="bg-[#252b4a] border-0 rounded-2xl">
              <DialogHeader>
                <DialogTitle className="font-mono text-xl text-white text-center">
                  Your Lobby Code
                </DialogTitle>
              </DialogHeader>
              <div className="space-y-6">
                <div className="text-center">
                  <p className="text-white/60 font-mono text-sm mb-4">
                    Share this code with your friend:
                  </p>
                  <div className="bg-[#1a1f3c] rounded-xl p-6 mb-4">
                    <div className="text-5xl font-mono font-bold text-[#4a5cd8] tracking-widest">
                      {lobbyCode}
                    </div>
                  </div>
                  <button
                    onClick={copyLobbyCode}
                    className="w-full bg-[#4a5cd8] text-white font-mono font-bold py-3 rounded-xl hover:bg-[#4a5cd8]/80 transition-colors"
                  >
                    Copy Code
                  </button>
                </div>
                <p className="text-white/40 font-mono text-xs text-center">
                  Waiting for opponent to join...
                </p>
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
                      Code: {generateLobbyCode(game.id)}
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
