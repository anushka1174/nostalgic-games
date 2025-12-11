import { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '@/hooks/useAuth';
import { supabase } from '@/integrations/supabase/client';
import { PixelBorder } from '@/components/PixelBorder';
import { RetroButton } from '@/components/RetroButton';
import { Input } from '@/components/ui/input';
import { toast } from '@/hooks/use-toast';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';

interface Game {
  id: string;
  player_1_id: string;
  status: string;
  created_at: string;
  profiles: { username: string | null } | null;
}

function generateBingoCard(): number[] {
  // Create a random card with numbers 1-25, shuffled randomly
  const numbers = Array.from({ length: 25 }, (_, i) => i + 1);
  
  // Shuffle using Fisher-Yates algorithm
  for (let i = numbers.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [numbers[i], numbers[j]] = [numbers[j], numbers[i]];
  }
  
  return numbers;
}

const generateLobbyCode = (uuid: string): string => {
  // Take first 6 chars of UUID (without hyphens) and uppercase for readability
  return uuid.replace(/-/g, '').substring(0, 6).toUpperCase();
};

export default function BingoLobby() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [games, setGames] = useState<Game[]>([]);
  const [loading, setLoading] = useState(true);
  const [joinGameId, setJoinGameId] = useState('');
  const [isJoinDialogOpen, setIsJoinDialogOpen] = useState(false);
  const [lobbyCode, setLobbyCode] = useState('');
  const [currentGameId, setCurrentGameId] = useState('');
  const [isLobbyCodeDialogOpen, setIsLobbyCodeDialogOpen] = useState(false);

  useEffect(() => {
    fetchGames();

    const channel = supabase
      .channel('bingo-lobby')
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'games',
          filter: 'game_type=eq.bingo',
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
      .eq('game_type', 'bingo')
      .eq('status', 'pending')
      .order('created_at', { ascending: false });

    if (!error && data) {
      setGames(data as unknown as Game[]);
    }
    setLoading(false);
  };

  const createGame = async () => {
    const player1Card = generateBingoCard();
    
    const initialState = {
      player1Card,
      player2Card: [] as number[],
      player1Marked: new Array(25).fill(false),
      player2Marked: new Array(25).fill(false),
      player1Lines: 0,
      player2Lines: 0,
      currentTurn: user?.id,
      player1CompletedLines: [],
      player2CompletedLines: [],
    };

    const { data, error } = await supabase
      .from('games')
      .insert({
        game_type: 'bingo',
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
      setCurrentGameId(data.id);
      setIsLobbyCodeDialogOpen(true);
    }
  };

  const joinGame = async (gameId: string) => {
    try {
      console.log('Attempting to join game with code/ID:', gameId);
      
      // Use RPC function to join the game (supports both UUID and 6-char code)
      const { data, error } = await supabase.rpc('join_game_bingo', {
        game_id_param: gameId,
      });

      console.log('RPC Response:', { data, error });

      if (error) {
        console.error('RPC error:', error);
        
        // Check if the error is because the function doesn't exist
        if (error.message?.includes('function') || error.message?.includes('does not exist')) {
          toast({
            title: 'Database Setup Required',
            description: 'Please run the SQL from supabase/BINGO_SETUP.sql in your Supabase dashboard',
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
      navigate(`/bingo/${data.game_id}`);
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
    <div className="min-h-screen bg-background p-4 md:p-8">
      <div className="max-w-4xl mx-auto">
        <div className="flex justify-between items-center mb-8">
          <Link to="/" className="font-mono text-secondary hover:text-secondary/80 text-lg">
            ← HOME
          </Link>
        </div>

        <div className="text-center mb-12">
          <h1 className="text-4xl md:text-5xl font-mono font-bold text-secondary mb-2">
            BINGO
          </h1>
          <p className="text-xl font-mono text-muted-foreground">LOBBY</p>
        </div>

        <div className="flex flex-wrap justify-center gap-4 mb-12">
          <RetroButton variant="secondary" size="lg" onClick={createGame}>
            CREATE NEW GAME
          </RetroButton>

          <Dialog open={isJoinDialogOpen} onOpenChange={setIsJoinDialogOpen}>
            <DialogTrigger asChild>
              <RetroButton variant="primary" size="lg">
                JOIN BY ID
              </RetroButton>
            </DialogTrigger>
            <DialogContent className="bg-card border-4 border-secondary">
              <DialogHeader>
                <DialogTitle className="font-mono text-2xl text-secondary">
                  JOIN GAME
                </DialogTitle>
                <DialogDescription className="font-mono text-muted-foreground">
                  Enter the 6-character code or game ID
                </DialogDescription>
              </DialogHeader>
              <div className="space-y-4">
                <Input
                  placeholder="Enter Game Code or ID"
                  value={joinGameId}
                  onChange={(e) => setJoinGameId(e.target.value.toUpperCase())}
                  className="font-mono bg-input border-4 border-secondary text-foreground"
                />
                <RetroButton
                  variant="secondary"
                  className="w-full"
                  onClick={handleJoinById}
                >
                  JOIN
                </RetroButton>
              </div>
            </DialogContent>
          </Dialog>
        </div>

        <Dialog open={isLobbyCodeDialogOpen} onOpenChange={setIsLobbyCodeDialogOpen}>
          <DialogContent className="bg-card border-4 border-secondary">
            <DialogHeader>
              <DialogTitle className="font-mono text-2xl text-secondary text-center">
                GAME CREATED!
              </DialogTitle>
              <DialogDescription className="font-mono text-muted-foreground text-center">
                Share this code with your friend
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-6 text-center">
              <div className="bg-muted border-4 border-secondary p-6 rounded">
                <p className="font-mono text-5xl font-bold text-secondary tracking-widest">
                  {lobbyCode}
                </p>
              </div>
              <RetroButton
                variant="secondary"
                className="w-full"
                onClick={copyLobbyCode}
              >
                COPY CODE
              </RetroButton>
              <RetroButton
                variant="primary"
                className="w-full"
                onClick={() => {
                  setIsLobbyCodeDialogOpen(false);
                  navigate(`/bingo/${currentGameId}`);
                }}
              >
                ENTER GAME
              </RetroButton>
              <p className="font-mono text-xs text-muted-foreground">
                Waiting for opponent to join...
              </p>
            </div>
          </DialogContent>
        </Dialog>

        <PixelBorder variant="secondary">
          <h2 className="text-2xl font-mono font-bold text-secondary mb-6">
            OPEN GAMES
          </h2>

          {loading ? (
            <div className="text-center font-mono text-muted-foreground animate-pulse">
              LOADING...
            </div>
          ) : games.length === 0 ? (
            <div className="text-center font-mono text-muted-foreground">
              NO OPEN GAMES • CREATE ONE TO START!
            </div>
          ) : (
            <div className="space-y-4">
              {games.map((game) => (
                <div
                  key={game.id}
                  className="flex flex-col md:flex-row justify-between items-start md:items-center p-4 bg-muted border-2 border-border gap-4"
                >
                  <div className="font-mono">
                    <div className="text-foreground font-bold">
                      HOST: {game.profiles?.username || 'Anonymous'}
                    </div>
                    <div className="text-sm text-muted-foreground">
                      CODE: {generateLobbyCode(game.id)}
                    </div>
                  </div>
                  <div className="flex gap-2">
                    <span className="px-3 py-1 bg-accent text-accent-foreground font-mono text-sm">
                      WAITING
                    </span>
                    {game.player_1_id !== user?.id && (
                      <RetroButton
                        variant="secondary"
                        size="sm"
                        onClick={() => joinGame(game.id)}
                      >
                        JOIN
                      </RetroButton>
                    )}
                    {game.player_1_id === user?.id && (
                      <RetroButton
                        variant="accent"
                        size="sm"
                        onClick={() => navigate(`/bingo/${game.id}`)}
                      >
                        ENTER
                      </RetroButton>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </PixelBorder>
      </div>
    </div>
  );
}
