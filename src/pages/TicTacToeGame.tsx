import { useState, useEffect } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { useAuth } from '@/hooks/useAuth';
import { supabase } from '@/integrations/supabase/client';
import { toast } from '@/hooks/use-toast';
import { Home } from 'lucide-react';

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
      <div className="min-h-screen flex items-center justify-center bg-[#1a1f3c]">
        <div className="text-2xl font-mono text-white animate-pulse">Loading...</div>
      </div>
    );
  }

  const mySymbol = getPlayerSymbol();
  const winner = checkWinner(game.state.board);
  const isDraw = !winner && game.state.board.every((cell) => cell !== null);
  const isWaiting = game.status === 'pending';

  const getStatusText = () => {
    if (isWaiting) return 'Waiting for opponent...';
    if (game.status === 'complete') {
      if (winner) {
        return winner === mySymbol ? 'You Win!' : 'You Lose!';
      }
      return 'Draw!';
    }
    return isMyTurn() ? 'Your Turn' : "Opponent's Turn";
  };

  return (
    <div className="min-h-screen bg-[#1a1f3c] p-4 flex flex-col">
      <div className="max-w-md mx-auto w-full flex-1 flex flex-col">
        {/* Header */}
        <div className="flex justify-between items-center mb-6">
          <Link 
            to="/tictactoe/lobby" 
            className="w-10 h-10 bg-[#252b4a] rounded-xl flex items-center justify-center hover:bg-[#2d3456] transition-colors"
          >
            <Home className="w-5 h-5 text-white" />
          </Link>
          <span className="font-mono text-white/60 text-sm">
            ID: {id?.slice(0, 8)}...
          </span>
        </div>

        {/* Player Info */}
        {mySymbol && (
          <div className="flex justify-center gap-4 mb-8">
            <div className={`flex-1 bg-[#252b4a] rounded-xl p-4 text-center ${mySymbol === 'X' ? 'ring-2 ring-green-400' : ''}`}>
              <span className="text-green-400 text-2xl font-bold">X</span>
              <div className="text-white/60 text-xs font-mono mt-1">
                {mySymbol === 'X' ? 'You' : 'Opponent'}
              </div>
            </div>
            <div className={`flex-1 bg-[#252b4a] rounded-xl p-4 text-center ${mySymbol === 'O' ? 'ring-2 ring-pink-400' : ''}`}>
              <span className="text-pink-400 text-2xl font-bold">O</span>
              <div className="text-white/60 text-xs font-mono mt-1">
                {mySymbol === 'O' ? 'You' : 'Opponent'}
              </div>
            </div>
          </div>
        )}

        {/* Status */}
        <h2 className={`text-2xl font-mono font-bold text-center mb-6 ${
          isWaiting ? 'text-[#4a5cd8] animate-pulse' : 
          game.status === 'complete' ? (winner === mySymbol ? 'text-green-400' : winner ? 'text-pink-400' : 'text-[#4a5cd8]') : 
          'text-white'
        }`}>
          {getStatusText()}
        </h2>

        {/* Game Board */}
        <div className="bg-[#252b4a] rounded-2xl p-4 mb-8">
          <div className="grid grid-cols-3 gap-3">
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
                  aspect-square bg-[#1a1f3c] rounded-xl
                  flex items-center justify-center
                  text-5xl font-bold
                  transition-all duration-200
                  hover:bg-[#222847] disabled:cursor-not-allowed
                  ${cell === 'X' ? 'text-green-400' : cell === 'O' ? 'text-pink-400' : ''}
                `}
              >
                {cell}
              </button>
            ))}
          </div>
        </div>

        {/* Actions */}
        {game.status === 'complete' && (
          <button
            onClick={() => navigate('/tictactoe/lobby')}
            className="w-full bg-white text-[#1a1f3c] font-mono font-bold py-4 rounded-xl hover:bg-white/90 transition-colors"
          >
            Play Again
          </button>
        )}
      </div>
    </div>
  );
}
