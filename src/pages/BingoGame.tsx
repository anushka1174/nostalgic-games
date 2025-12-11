import { useState, useEffect } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { useAuth } from '@/hooks/useAuth';
import { supabase } from '@/integrations/supabase/client';
import { toast } from '@/hooks/use-toast';

interface GameState {
  player1Card: number[];
  player2Card: number[];
  player1Marked: boolean[];
  player2Marked: boolean[];
  player1Lines: number;
  player2Lines: number;
  currentTurn: string; // player_1_id or player_2_id
  player1CompletedLines: number[][];
  player2CompletedLines: number[][];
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
}

// Winning line patterns for 5x5 grid
const WINNING_LINES = [
  // Rows
  [0, 1, 2, 3, 4],
  [5, 6, 7, 8, 9],
  [10, 11, 12, 13, 14],
  [15, 16, 17, 18, 19],
  [20, 21, 22, 23, 24],
  // Columns
  [0, 5, 10, 15, 20],
  [1, 6, 11, 16, 21],
  [2, 7, 12, 17, 22],
  [3, 8, 13, 18, 23],
  [4, 9, 14, 19, 24],
  // Diagonals
  [0, 6, 12, 18, 24],
  [4, 8, 12, 16, 20],
];

const generateBingoCard = (): number[] => {
  // Create a random card with numbers 1-25, shuffled randomly
  const numbers = Array.from({ length: 25 }, (_, i) => i + 1);
  
  // Shuffle using Fisher-Yates algorithm
  for (let i = numbers.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [numbers[i], numbers[j]] = [numbers[j], numbers[i]];
  }
  
  return numbers;
};

const countCompleteLines = (marked: boolean[]): number => {
  let count = 0;
  
  for (const line of WINNING_LINES) {
    if (line.every((index) => marked[index])) {
      count++;
    }
  }
  
  return count;
};

const getCompletedLines = (marked: boolean[]): number[][] => {
  const completedLines: number[][] = [];
  
  for (const line of WINNING_LINES) {
    if (line.every((index) => marked[index])) {
      completedLines.push(line);
    }
  }
  
  return completedLines;
};

const generateLobbyCode = (uuid: string): string => {
  // Take first 6 chars of UUID (without hyphens) and uppercase for readability
  return uuid.replace(/-/g, '').substring(0, 6).toUpperCase();
};

export default function BingoGame() {
  const { id } = useParams<{ id: string }>();
  const { user } = useAuth();
  const navigate = useNavigate();
  
  const [game, setGame] = useState<Game | null>(null);
  const [loading, setLoading] = useState(true);
  const [sessionScore, setSessionScore] = useState<SessionScore>({ player1Wins: 0, player2Wins: 0 });
  const [showWinModal, setShowWinModal] = useState(false);
  const [winStatus, setWinStatus] = useState<'win' | 'loss' | null>(null);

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
      navigate('/bingo/lobby');
      return;
    }

    setGame(data as unknown as Game);
    setLoading(false);
  };

  useEffect(() => {
    if (id) {
      fetchGame();

      const channel = supabase
        .channel(`bingo-game-${id}`)
        .on(
          'postgres_changes',
          {
            event: '*',
            schema: 'public',
            table: 'games',
            filter: `id=eq.${id}`,
          },
          (payload) => {
            const updatedGame = payload.new as Game;
            setGame(updatedGame);

            // Check if game just completed
            if (updatedGame.status === 'complete' && game?.status !== 'complete') {
              const isMe = updatedGame.winner_id === user?.id;
              setWinStatus(isMe ? 'win' : 'loss');
              setShowWinModal(true);

              if (isMe) {
                setSessionScore((prev) => ({ ...prev, player1Wins: prev.player1Wins + 1 }));
              } else {
                setSessionScore((prev) => ({ ...prev, player2Wins: prev.player2Wins + 1 }));
              }
            }
          }
        )
        .subscribe();

      return () => {
        supabase.removeChannel(channel);
      };
    }
  }, [id]);

  if (loading || !game) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#1a1f3c]">
        <div className="text-4xl font-mono text-white animate-pulse">LOADING...</div>
      </div>
    );
  }

  const isPlayer1 = game.player_1_id === user?.id;
  const myCard = isPlayer1 ? game.state.player1Card : game.state.player2Card;
  const myMarked = isPlayer1 ? game.state.player1Marked : game.state.player2Marked;
  const myLines = isPlayer1 ? game.state.player1Lines : game.state.player2Lines;
  const opponentLines = isPlayer1 ? game.state.player2Lines : game.state.player1Lines;
  const iWon = game.winner_id === user?.id;

  const toggleNumber = async (index: number) => {
    if (game.status !== 'started') return;
    
    // Check if it's the current player's turn
    const isCurrentPlayerTurn = game.state.currentTurn === user?.id;
    if (!isCurrentPlayerTurn) {
      toast({
        title: 'Not Your Turn',
        description: 'Wait for your opponent to finish their turn',
        variant: 'destructive',
      });
      return;
    }

    // Get the number that was clicked
    const numberClicked = myCard[index];

    // Mark it on my card
    const newMyMarked = [...myMarked];
    newMyMarked[index] = !newMyMarked[index];

    // Find the same number on opponent's card and mark it there too
    const opponentCard = isPlayer1 ? game.state.player2Card : game.state.player1Card;
    const opponentMarked = isPlayer1 ? game.state.player2Marked : game.state.player1Marked;
    
    const newOpponentMarked = [...opponentMarked];
    const opponentIndex = opponentCard.indexOf(numberClicked);
    if (opponentIndex !== -1) {
      newOpponentMarked[opponentIndex] = !newOpponentMarked[opponentIndex];
    }

    // Count lines for both players
    const newMyLines = countCompleteLines(newMyMarked);
    const newOpponentLines = countCompleteLines(newOpponentMarked);
    
    // Get completed lines for both players
    const newMyCompletedLines = getCompletedLines(newMyMarked);
    const newOpponentCompletedLines = getCompletedLines(newOpponentMarked);

    // Check if this player won
    const hasWon = newMyLines >= 5;
    
    // Switch turn to opponent
    const nextTurn = isPlayer1 ? game.player_2_id : game.player_1_id;

    const newState = isPlayer1
      ? {
          ...game.state,
          player1Card: game.state.player1Card,
          player2Card: game.state.player2Card,
          player1Marked: newMyMarked,
          player2Marked: newOpponentMarked,
          player1Lines: newMyLines,
          player2Lines: newOpponentLines,
          currentTurn: nextTurn,
          player1CompletedLines: newMyCompletedLines,
          player2CompletedLines: newOpponentCompletedLines,
        }
      : {
          ...game.state,
          player1Card: game.state.player1Card,
          player2Card: game.state.player2Card,
          player1Marked: newOpponentMarked,
          player2Marked: newMyMarked,
          player1Lines: newOpponentLines,
          player2Lines: newMyLines,
          currentTurn: nextTurn,
          player1CompletedLines: newOpponentCompletedLines,
          player2CompletedLines: newMyCompletedLines,
        };

    const updateData: any = { state: newState };
    if (hasWon) {
      updateData.status = 'complete';
      updateData.winner_id = user?.id;
    }

    const { error } = await supabase
      .from('games')
      .update(updateData)
      .eq('id', id);

    if (error) {
      console.error('Error updating game:', error);
    }
  };

  const playAgain = async () => {
    setShowWinModal(false);
    setWinStatus(null);

    const player1Card = generateBingoCard();
    const player2Card = generateBingoCard();

    const newState: GameState = {
      player1Card,
      player2Card,
      player1Marked: new Array(25).fill(false),
      player2Marked: new Array(25).fill(false),
      player1Lines: 0,
      player2Lines: 0,
      currentTurn: game.player_1_id,
      player1CompletedLines: [],
      player2CompletedLines: [],
    };

    const { error } = await supabase
      .from('games')
      .update({
        state: newState,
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

  return (
    <div className="min-h-screen bg-[#1a1f3c] p-4 flex flex-col">
      {/* Win Modal */}
      {showWinModal && (
        <div className="fixed inset-0 bg-black/70 flex items-center justify-center z-50">
          <div className="bg-[#252b4a] border-4 border-[#4a5cd8] rounded-xl p-8 max-w-sm w-full mx-4">
            <div className="text-center mb-6">
              {winStatus === 'win' ? (
                <>
                  <div className="text-6xl mb-4">🎉</div>
                  <h1 className="text-4xl font-mono font-bold text-[#4a5cd8] mb-2">YOU WIN!</h1>
                </>
              ) : (
                <>
                  <div className="text-6xl mb-4">😢</div>
                  <h1 className="text-4xl font-mono font-bold text-[#e63946] mb-2">YOU LOSE!</h1>
                </>
              )}
            </div>

            <div className="bg-[#1a1f3c] border-2 border-[#4a5cd8] rounded-lg p-4 mb-6 text-center">
              <div className="font-mono text-white mb-2">SESSION SCORE</div>
              <div className="text-3xl font-mono font-bold text-[#4a5cd8]">
                {sessionScore.player1Wins} - {sessionScore.player2Wins}
              </div>
            </div>

            <div className="flex gap-3">
              <button
                onClick={playAgain}
                className="flex-1 bg-[#4a5cd8] text-white font-mono font-bold py-3 rounded-lg hover:bg-[#4a5cd8]/80 transition-colors"
              >
                PLAY AGAIN
              </button>
              <button
                onClick={() => navigate('/bingo/lobby')}
                className="flex-1 bg-[#e63946] text-white font-mono font-bold py-3 rounded-lg hover:bg-[#e63946]/80 transition-colors"
              >
                LOBBY
              </button>
            </div>
          </div>
        </div>
      )}

      <div className="max-w-6xl mx-auto w-full">
        {/* Header */}
        <div className="flex justify-between items-center mb-8">
          <Link to="/bingo/lobby" className="font-mono text-white hover:text-white/80">
            ← LOBBY
          </Link>
          <h1 className="text-4xl font-mono font-bold text-white">BINGO</h1>
          <div className="flex gap-4">
            <div className="bg-[#252b4a] border-2 border-[#4a5cd8] rounded-lg px-4 py-2">
              <div className="font-mono text-xs text-white/60">GAME CODE</div>
              <div className="font-mono text-2xl font-bold text-[#4a5cd8] tracking-widest">
                {id ? generateLobbyCode(id) : '---'}
              </div>
            </div>
            <div className="bg-[#252b4a] border-2 border-[#4a5cd8] rounded-lg px-4 py-2">
              <div className="font-mono text-xs text-white/60">SCORE</div>
              <div className="font-mono text-2xl font-bold text-[#4a5cd8]">
                {sessionScore.player1Wins}-{sessionScore.player2Wins}
              </div>
            </div>
          </div>
        </div>

        {/* Game Status */}
        {game.status === 'pending' ? (
          <div className="text-center mb-8">
            <div className="font-mono text-xl text-white/60 animate-pulse">
              WAITING FOR OPPONENT...
            </div>
          </div>
        ) : game.status === 'complete' ? (
          <div className="text-center mb-8">
            <div className="font-mono text-2xl">
              <span className={iWon ? 'text-[#4a5cd8]' : 'text-[#e63946]'}>
                {iWon ? 'YOU WIN!' : 'YOU LOSE!'}
              </span>
            </div>
          </div>
        ) : (
          <div className="text-center mb-8">
            <div className={`font-mono text-xl font-bold py-2 px-4 rounded-lg inline-block ${
              game.state.currentTurn === user?.id 
                ? 'bg-[#4a5cd8] text-white' 
                : 'bg-[#e63946] text-white'
            }`}>
              {game.state.currentTurn === user?.id ? "🎮 YOUR TURN" : "⏳ OPPONENT'S TURN"}
            </div>
          </div>
        )}

        {/* Main Game Grid - Only show when game started */}
        {game.status === 'started' && (
        <div className="flex justify-center mb-8">
          {/* Your Card */}
          <div className="bg-[#252b4a] border-2 border-[#4a5cd8] rounded-xl p-6">
            <h2 className="text-2xl font-mono font-bold text-[#4a5cd8] mb-4 text-center">
              YOUR CARD - Lines: {myLines}/5
            </h2>

            <div className="grid grid-cols-5 gap-2 relative">
              {myCard.map((number, index) => {
                const isMarked = myMarked[index];
                const isInCompletedLine = isPlayer1 
                  ? game.state.player1CompletedLines?.some(line => line.includes(index))
                  : game.state.player2CompletedLines?.some(line => line.includes(index));

                return (
                  <button
                    key={index}
                    onClick={() => toggleNumber(index)}
                    disabled={game.status !== 'started' || game.state.currentTurn !== user?.id}
                    className={`
                      aspect-square border-2 rounded-lg font-mono font-bold text-xl
                      transition-all transform relative
                      ${isMarked 
                        ? isInCompletedLine
                          ? 'bg-[#2ecc71] text-white border-[#2ecc71] scale-95'
                          : 'bg-[#4a5cd8] text-white border-[#4a5cd8] scale-95' 
                        : 'bg-white text-[#1a1f3c] border-white hover:bg-white/80'}
                      ${game.state.currentTurn !== user?.id ? 'cursor-not-allowed opacity-60' : 'cursor-pointer'}
                    `}
                  >
                    {number}
                    {isInCompletedLine && (
                      <div className="absolute inset-0 flex items-center justify-center">
                        <div className="w-full h-1 bg-white rotate-45 rounded-full"></div>
                      </div>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
        )}

        {/* Play Again Button */}
        {game.status === 'complete' && (
          <div className="flex gap-4 justify-center">
            <button
              onClick={playAgain}
              className="bg-[#4a5cd8] text-white font-mono font-bold py-3 px-8 rounded-lg hover:bg-[#4a5cd8]/80 transition-colors text-lg"
            >
              PLAY AGAIN
            </button>
            <button
              onClick={() => navigate('/bingo/lobby')}
              className="bg-[#e63946] text-white font-mono font-bold py-3 px-8 rounded-lg hover:bg-[#e63946]/80 transition-colors text-lg"
            >
              LOBBY
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
