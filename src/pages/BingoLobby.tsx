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
  const card: number[] = [];
  const ranges = [
    { min: 1, max: 15 },
    { min: 16, max: 30 },
    { min: 31, max: 45 },
    { min: 46, max: 60 },
    { min: 61, max: 75 },
  ];

  for (const range of ranges) {
    const columnNumbers: number[] = [];
    while (columnNumbers.length < 5) {
      const num = Math.floor(Math.random() * (range.max - range.min + 1)) + range.min;
      if (!columnNumbers.includes(num)) {
        columnNumbers.push(num);
      }
    }
    card.push(...columnNumbers);
  }

  // Rearrange to proper grid order
  const grid: number[] = [];
  for (let row = 0; row < 5; row++) {
    for (let col = 0; col < 5; col++) {
      grid.push(card[col * 5 + row]);
    }
  }
  
  // Free space in center
  grid[12] = 0;
  return grid;
}

export default function BingoLobby() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [games, setGames] = useState<Game[]>([]);
  const [loading, setLoading] = useState(true);
  const [joinGameId, setJoinGameId] = useState('');
  const [isJoinDialogOpen, setIsJoinDialogOpen] = useState(false);
  const [lobbyCode, setLobbyCode] = useState('');
  const [isLobbyCodeDialogOpen, setIsLobbyCodeDialogOpen] = useState(false);
  const [createdGameId, setCreatedGameId] = useState('');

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
      player1Marked: [12],
      player2Marked: [12],
      calledNumbers: [] as number[],
      currentCaller: user?.id,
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
      const code = data.id.replace(/-/g, '').substring(0, 6).toUpperCase();
      setLobbyCode(code);
      setCreatedGameId(data.id);
      setIsLobbyCodeDialogOpen(true);
    }
  };

  const joinGame = async (gameId: string) => {
    // If it's a code, we need to find the full UUID first
    let fullGameId = gameId;
    
    if (gameId.length === 6) {
      // It's a code - find the game by matching first 6 chars of UUID
      const { data: gamesData, error: searchError } = await supabase
        .from('games')
        .select('id, status, player_1_id, player_2_id, state')
        .eq('game_type', 'bingo')
        .eq('status', 'pending');

      if (searchError || !gamesData || gamesData.length === 0) {
        toast({
          title: 'Error',
          description: 'Game not found',
          variant: 'destructive',
        });
        return;
      }

      // Find game with matching code
      const matchedGame = gamesData.find(g => 
        g.id.replace(/-/g, '').substring(0, 6).toUpperCase() === gameId.toUpperCase()
      );

      if (!matchedGame) {
        toast({
          title: 'Error',
          description: 'Game not found',
          variant: 'destructive',
        });
        return;
      }

      fullGameId = matchedGame.id;
      
      // If player 1, just navigate
      if (matchedGame.player_1_id === user?.id) {
        navigate(`/bingo/${fullGameId}`);
        return;
      }

      // Player 2 joining
      const player2Card = generateBingoCard();
      const currentState = matchedGame.state as any;
      
      const newState = {
        ...currentState,
        player2Card,
      };

      const { error: updateError } = await supabase
        .from('games')
        .update({
          player_2_id: user?.id,
          status: 'started',
          state: newState,
        })
        .eq('id', fullGameId);

      if (updateError) {
        toast({
          title: 'Error',
          description: 'Failed to join game',
          variant: 'destructive',
        });
      } else {
        navigate(`/bingo/${fullGameId}`);
      }
      return;
    }

    // Original full UUID join
    const { data: game, error: fetchError } = await supabase
      .from('games')
      .select('*')
      .eq('id', fullGameId)
      .eq('game_type', 'bingo')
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
      navigate(`/bingo/${fullGameId}`);
      return;
    }

    const player2Card = generateBingoCard();
    const currentState = game.state as any;
    
    const newState = {
      ...currentState,
      player2Card,
    };

    const { error: updateError } = await supabase
      .from('games')
      .update({
        player_2_id: user?.id,
        status: 'started',
        state: newState,
      })
      .eq('id', fullGameId);

    if (updateError) {
      toast({
        title: 'Error',
        description: 'Failed to join game',
        variant: 'destructive',
      });
    } else {
      navigate(`/bingo/${fullGameId}`);
    }
  };

  const handleJoinById = () => {
    if (joinGameId.trim()) {
      joinGame(joinGameId.trim());
      setIsJoinDialogOpen(false);
    }
  };

  const generateLobbyCode = (uuid: string): string => {
    return uuid.replace(/-/g, '').substring(0, 6).toUpperCase();
  };

  const handleJoinByCode = () => {
    if (lobbyCode.trim()) {
      joinGame(lobbyCode.trim());
      setIsJoinDialogOpen(false);
    }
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
                JOIN BY CODE
              </RetroButton>
            </DialogTrigger>
            <DialogContent className="bg-card border-4 border-secondary">
              <DialogHeader>
                <DialogTitle className="font-mono text-2xl text-secondary">
                  JOIN GAME
                </DialogTitle>
              </DialogHeader>
              <div className="space-y-4">
                <Input
                  placeholder="Enter 6-character code"
                  value={joinGameId}
                  onChange={(e) => setJoinGameId(e.target.value.toUpperCase())}
                  className="font-mono bg-input border-4 border-secondary text-foreground"
                  maxLength={6}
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

        {/* Lobby Code Modal */}
        <Dialog open={isLobbyCodeDialogOpen} onOpenChange={setIsLobbyCodeDialogOpen}>
          <DialogContent className="bg-card border-4 border-secondary max-w-sm">
            <DialogHeader>
              <DialogTitle className="font-mono text-2xl text-secondary text-center">
                LOBBY CODE
              </DialogTitle>
            </DialogHeader>
            <div className="space-y-4">
              <p className="text-center font-mono text-muted-foreground">
                Share this code with your friend:
              </p>
              <div className="bg-muted border-4 border-secondary p-6 text-center">
                <div className="text-4xl font-mono font-bold text-secondary tracking-widest">
                  {lobbyCode}
                </div>
              </div>
              <div className="flex gap-2">
                <RetroButton
                  variant="secondary"
                  className="flex-1"
                  onClick={() => {
                    navigator.clipboard.writeText(lobbyCode);
                    toast({
                      title: 'Copied!',
                      description: 'Lobby code copied to clipboard',
                    });
                  }}
                >
                  COPY
                </RetroButton>
                <RetroButton
                  variant="primary"
                  className="flex-1"
                  onClick={() => {
                    setIsLobbyCodeDialogOpen(false);
                    navigate(`/bingo/${createdGameId}`);
                  }}
                >
                  PLAY
                </RetroButton>
              </div>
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
                      ID: {game.id.slice(0, 8)}...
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
