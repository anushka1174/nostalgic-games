import { useState, useEffect } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { useAuth } from '@/hooks/useAuth';
import { supabase } from '@/integrations/supabase/client';
import { PixelBorder } from '@/components/PixelBorder';
import { RetroButton } from '@/components/RetroButton';
import { toast } from '@/hooks/use-toast';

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

const WINNING_COMBINATIONS = [
  [0, 1, 2], [3, 4, 5], [6, 7, 8],
  [0, 3, 6], [1, 4, 7], [2, 5, 8],
  [0, 4, 8], [2, 4, 6],
];

export default function TicTacToeGame() {
  const { id } = useParams<{ id: string }>();
  const { user } = useAuth();
  const navigate = useNavigate();
  const [game, setGame] = useState<Game | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (id) {
      fetchGame();

      const channel = supabase
        .channel(`game-${id}`)
        .on(
          'postgres_changes',
          {
            event: '*',
            schema: 'public',
            table: 'games',
            filter: `id=eq.${id}`,
          },
          () => {
            fetchGame();
          }
        )
        .subscribe();

      return () => {
        supabase.removeChannel(channel);
      };
    }
  }, [id]);

  const fetchGame = async () => {
    const { data, error } = await supabase
      .from('games')
      .select('*')
      .eq('id', id)
      .maybeSingle();

    if (error || !data) {
      toast({
        title: 'Error',
        description: 'Game not found',
        variant: 'destructive',
      });
      navigate('/tictactoe/lobby');
      return;
    }

    setGame(data as unknown as Game);
    setLoading(false);
  };

  const checkWinner = (board: (string | null)[]): string | null => {
    for (const combo of WINNING_COMBINATIONS) {
      const [a, b, c] = combo;
      if (board[a] && board[a] === board[b] && board[a] === board[c]) {
        return board[a];
      }
    }
    return null;
  };

  const handleCellClick = async (index: number) => {
    if (!game || !user) return;
    if (game.status !== 'started') return;
    if (game.state.board[index]) return;

    const isPlayer1 = game.player_1_id === user.id;
    const isPlayer2 = game.player_2_id === user.id;
    
    if (!isPlayer1 && !isPlayer2) return;

    const mySymbol = isPlayer1 ? game.state.player1Symbol : game.state.player2Symbol;
    if (game.state.currentPlayer !== mySymbol) return;

    const newBoard = [...game.state.board];
    newBoard[index] = mySymbol;

    const winner = checkWinner(newBoard);
    const isDraw = !winner && newBoard.every((cell) => cell !== null);
    
    const nextPlayer = mySymbol === 'X' ? 'O' : 'X';

    const newState = {
      ...game.state,
      board: newBoard,
      currentPlayer: nextPlayer,
    };

    let winnerId = null;
    let newStatus = game.status;

    if (winner) {
      winnerId = winner === game.state.player1Symbol ? game.player_1_id : game.player_2_id;
      newStatus = 'complete';
      await updatePlayerStats(winnerId, game.player_1_id, game.player_2_id!);
    } else if (isDraw) {
      newStatus = 'complete';
    }

    await supabase
      .from('games')
      .update({
        state: newState,
        status: newStatus,
        winner_id: winnerId,
      })
      .eq('id', id);
  };

  const updatePlayerStats = async (winnerId: string, player1Id: string, player2Id: string) => {
    const loserId = winnerId === player1Id ? player2Id : player1Id;

    await (supabase.rpc as any)('increment_tictactoe_wins', { user_id_param: winnerId });
    await (supabase.rpc as any)('increment_tictactoe_losses', { user_id_param: loserId });
  };

  const getPlayerSymbol = (): string | null => {
    if (!game || !user) return null;
    if (game.player_1_id === user.id) return game.state.player1Symbol;
    if (game.player_2_id === user.id) return game.state.player2Symbol;
    return null;
  };

  const isMyTurn = (): boolean => {
    const mySymbol = getPlayerSymbol();
    return mySymbol === game?.state.currentPlayer;
  };

  if (loading || !game) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="text-4xl font-mono text-primary animate-pulse">LOADING...</div>
      </div>
    );
  }

  const mySymbol = getPlayerSymbol();
  const winner = checkWinner(game.state.board);
  const isDraw = !winner && game.state.board.every((cell) => cell !== null);
  const isWaiting = game.status === 'pending';

  return (
    <div className="min-h-screen bg-background p-4 md:p-8">
      <div className="max-w-xl mx-auto">
        <div className="flex justify-between items-center mb-8">
          <Link to="/tictactoe/lobby" className="font-mono text-primary hover:text-primary/80 text-lg">
            ← LOBBY
          </Link>
          <div className="font-mono text-sm text-muted-foreground">
            ID: {id?.slice(0, 8)}...
          </div>
        </div>

        <div className="text-center mb-8">
          <h1 className="text-4xl font-mono font-bold text-primary mb-4">
            TIC TAC TOE
          </h1>

          {isWaiting ? (
            <div className="font-mono text-accent animate-pulse text-xl">
              WAITING FOR OPPONENT...
            </div>
          ) : game.status === 'complete' ? (
            <div className="font-mono text-2xl">
              {winner ? (
                <span className={winner === mySymbol ? 'text-primary' : 'text-destructive'}>
                  {winner === mySymbol ? 'YOU WIN!' : 'YOU LOSE!'}
                </span>
              ) : (
                <span className="text-accent">DRAW!</span>
              )}
            </div>
          ) : (
            <div className="font-mono text-xl">
              <span className={isMyTurn() ? 'text-primary' : 'text-muted-foreground'}>
                {isMyTurn() ? 'YOUR TURN' : "OPPONENT'S TURN"}
              </span>
              <span className="text-secondary ml-2">({game.state.currentPlayer})</span>
            </div>
          )}

          {mySymbol && (
            <div className="font-mono text-muted-foreground mt-2">
              YOU ARE: <span className="text-accent font-bold">{mySymbol}</span>
            </div>
          )}
        </div>

        <PixelBorder variant="primary" className="mb-8">
          <div className="grid grid-cols-3 gap-2 aspect-square">
            {game.state.board.map((cell, index) => (
              <button
                key={index}
                onClick={() => handleCellClick(index)}
                disabled={
                  isWaiting ||
                  game.status === 'complete' ||
                  !isMyTurn() ||
                  cell !== null
                }
                className={`
                  aspect-square border-4 border-border bg-muted
                  font-mono text-5xl md:text-7xl font-bold
                  transition-all hover:bg-accent/20
                  disabled:cursor-not-allowed
                  ${cell === 'X' ? 'text-primary' : 'text-secondary'}
                `}
              >
                {cell}
              </button>
            ))}
          </div>
        </PixelBorder>

        {game.status === 'complete' && (
          <div className="text-center">
            <RetroButton
              variant="primary"
              size="lg"
              onClick={() => navigate('/tictactoe/lobby')}
            >
              PLAY AGAIN
            </RetroButton>
          </div>
        )}
      </div>
    </div>
  );
}
