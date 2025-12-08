import { useState, useEffect } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { useAuth } from '@/hooks/useAuth';
import { supabase } from '@/integrations/supabase/client';
import { toast } from '@/hooks/use-toast';
import { useRealtimeGame } from '@/hooks/useRealtimeGame';
import { useGamePresence } from '@/hooks/useGamePresence';
import { Home, Users } from 'lucide-react';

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

interface SessionScore {
  player1Wins: number;
  player2Wins: number;
  draws: number;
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
  const [playerJoinedMessage, setPlayerJoinedMessage] = useState<string | null>(null);
  const [sessionScore, setSessionScore] = useState<SessionScore>({ player1Wins: 0, player2Wins: 0, draws: 0 });
  const [showWinModal, setShowWinModal] = useState(false);
  const [winStatus, setWinStatus] = useState<'win' | 'loss' | 'draw' | null>(null);

  // Use the real-time game hook
  const { game, loading } = useRealtimeGame({
    gameId: id || '',
    onPlayerJoined: () => {
      setPlayerJoinedMessage('Player 2 joined! Game starting...');
      setTimeout(() => setPlayerJoinedMessage(null), 3000);
    },
    onGameComplete: () => {
      toast({
        title: 'Game Complete',
        description: 'Game has finished!',
      });
    },
  });

  // Use presence tracking to show connected players
  const { connectedPlayers } = useGamePresence(id || '', user?.user_metadata?.username, user?.id);

  useEffect(() => {
    if (!loading && !game) {
      toast({
        title: 'Error',
        description: 'Game not found',
        variant: 'destructive',
      });
      navigate('/tictactoe/lobby');
    }
  }, [loading, game, navigate]);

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
      
      // Update session score
      if (winnerId === game.player_1_id) {
        setSessionScore(prev => ({ ...prev, player1Wins: prev.player1Wins + 1 }));
      } else {
        setSessionScore(prev => ({ ...prev, player2Wins: prev.player2Wins + 1 }));
      }
      
      // Show win/loss modal
      const isPlayerWinner = winnerId === user.id;
      setWinStatus(isPlayerWinner ? 'win' : 'loss');
      setShowWinModal(true);
    } else if (isDraw) {
      newStatus = 'complete';
      setSessionScore(prev => ({ ...prev, draws: prev.draws + 1 }));
      setWinStatus('draw');
      setShowWinModal(true);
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

  const playAgain = async () => {
    if (!game || !user) return;
    
    setShowWinModal(false);
    setWinStatus(null);

    // Create fresh game state
    const newGameState = {
      board: Array(9).fill(null),
      currentPlayer: 'X',
      player1Symbol: 'X',
      player2Symbol: 'O',
    };

    // Update the game with new state
    const { error } = await supabase
      .from('games')
      .update({
        state: newGameState,
        status: 'started',
        winner_id: null,
      })
      .eq('id', id);

    if (error) {
      toast({
        title: 'Error',
        description: 'Failed to start new game',
        variant: 'destructive',
      });
    }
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
      {/* Win/Loss/Draw Modal */}
      {showWinModal && (
        <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 backdrop-blur-sm">
          <div className="bg-[#252b4a] rounded-3xl p-8 max-w-sm w-full mx-4 shadow-2xl animate-in zoom-in duration-300">
            {/* Icon and Title */}
            <div className="text-center mb-6">
              {winStatus === 'win' && (
                <>
                  <div className="text-6xl mb-4">🎉</div>
                  <h1 className="text-4xl font-mono font-bold text-green-400 mb-2">YOU WIN!</h1>
                  <p className="text-white/60 font-mono text-sm">Excellent play!</p>
                </>
              )}
              {winStatus === 'loss' && (
                <>
                  <div className="text-6xl mb-4">😢</div>
                  <h1 className="text-4xl font-mono font-bold text-pink-400 mb-2">YOU LOSE!</h1>
                  <p className="text-white/60 font-mono text-sm">Better luck next time!</p>
                </>
              )}
              {winStatus === 'draw' && (
                <>
                  <div className="text-6xl mb-4">🤝</div>
                  <h1 className="text-4xl font-mono font-bold text-[#4a5cd8] mb-2">IT'S A DRAW!</h1>
                  <p className="text-white/60 font-mono text-sm">Great match!</p>
                </>
              )}
            </div>

            {/* Session Score */}
            <div className="bg-[#1a1f3c] rounded-xl p-4 mb-6">
              <div className="grid grid-cols-3 gap-4 text-center">
                <div>
                  <div className="text-2xl font-bold text-green-400 font-mono">{sessionScore.player1Wins}</div>
                  <div className="text-xs text-white/60 font-mono mt-1">Wins</div>
                </div>
                <div>
                  <div className="text-2xl font-bold text-pink-400 font-mono">{sessionScore.player2Wins}</div>
                  <div className="text-xs text-white/60 font-mono mt-1">Losses</div>
                </div>
                <div>
                  <div className="text-2xl font-bold text-[#4a5cd8] font-mono">{sessionScore.draws}</div>
                  <div className="text-xs text-white/60 font-mono mt-1">Draws</div>
                </div>
              </div>
            </div>

            {/* Buttons */}
            <div className="flex gap-3">
              <button
                onClick={playAgain}
                className="flex-1 bg-[#4a5cd8] text-white font-mono font-bold py-3 rounded-xl hover:bg-[#4a5cd8]/80 transition-colors"
              >
                Play Again
              </button>
              <button
                onClick={() => {
                  navigate('/tictactoe/lobby');
                }}
                className="flex-1 bg-[#252b4a] text-white font-mono font-bold py-3 rounded-xl hover:bg-[#2d3456] transition-colors border border-white/10"
              >
                Lobby
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Player Join Notification */}
      {playerJoinedMessage && (
        <div className="fixed top-4 left-1/2 transform -translate-x-1/2 bg-green-500 text-white px-6 py-3 rounded-xl font-mono text-sm font-bold z-40 animate-bounce">
          ✅ {playerJoinedMessage}
        </div>
      )}

      <div className="max-w-md mx-auto w-full flex-1 flex flex-col">
        {/* Header */}
        <div className="flex justify-between items-center mb-6">
          <Link 
            to="/tictactoe/lobby" 
            className="w-10 h-10 bg-[#252b4a] rounded-xl flex items-center justify-center hover:bg-[#2d3456] transition-colors"
          >
            <Home className="w-5 h-5 text-white" />
          </Link>
          <div className="bg-[#252b4a] rounded-xl px-4 py-2">
            <div className="text-white/40 text-xs font-mono">Lobby Code</div>
            <div className="font-mono text-white font-bold text-sm tracking-wider">
              {id?.replace(/-/g, '').substring(0, 6).toUpperCase()}
            </div>
          </div>
          <div className="bg-[#252b4a] rounded-xl px-3 py-2">
            <div className="text-white/40 text-xs font-mono">Session</div>
            <div className="font-mono text-white font-bold text-sm">{sessionScore.player1Wins}-{sessionScore.player2Wins}</div>
          </div>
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
        <div className="flex justify-between items-center mb-6">
          <h2 className={`text-2xl font-mono font-bold ${
            isWaiting ? 'text-[#4a5cd8] animate-pulse' : 
            game.status === 'complete' ? (winner === mySymbol ? 'text-green-400' : winner ? 'text-pink-400' : 'text-[#4a5cd8]') : 
            'text-white'
          }`}>
            {getStatusText()}
          </h2>
          {connectedPlayers > 0 && (
            <div className="flex items-center gap-2 bg-[#252b4a] rounded-lg px-3 py-1">
              <Users className="w-4 h-4 text-[#4a5cd8]" />
              <span className="text-white/60 text-xs font-mono">{connectedPlayers}</span>
            </div>
          )}
        </div>

        {/* Lobby Code Share for Waiting State */}
        {isWaiting && game.player_1_id === user?.id && (
          <div className="bg-[#252b4a] rounded-2xl p-6 mb-6">
            <p className="text-white/60 font-mono text-sm text-center mb-3">
              Share this code with your friend:
            </p>
            <div className="bg-[#1a1f3c] rounded-xl p-4 mb-3">
              <div className="text-4xl font-mono font-bold text-[#4a5cd8] tracking-widest text-center">
                {id?.replace(/-/g, '').substring(0, 6).toUpperCase()}
              </div>
            </div>
            <button
              onClick={() => {
                const code = id?.replace(/-/g, '').substring(0, 6).toUpperCase();
                navigator.clipboard.writeText(code || '');
                toast({
                  title: 'Copied!',
                  description: 'Lobby code copied to clipboard',
                });
              }}
              className="w-full bg-[#4a5cd8] text-white font-mono font-bold py-3 rounded-xl hover:bg-[#4a5cd8]/80 transition-colors"
            >
              Copy Code
            </button>
          </div>
        )}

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
        {game.status === 'complete' && !showWinModal && (
          <div className="flex gap-3">
            <button
              onClick={playAgain}
              className="flex-1 bg-[#4a5cd8] text-white font-mono font-bold py-4 rounded-xl hover:bg-[#4a5cd8]/80 transition-colors"
            >
              Play Again
            </button>
            <button
              onClick={() => navigate('/tictactoe/lobby')}
              className="flex-1 bg-[#252b4a] text-white font-mono font-bold py-4 rounded-xl hover:bg-[#2d3456] transition-colors border border-white/10"
            >
              Lobby
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
