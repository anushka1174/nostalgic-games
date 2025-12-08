import { useState, useEffect } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { useAuth } from '@/hooks/useAuth';
import { supabase } from '@/integrations/supabase/client';
import { PixelBorder } from '@/components/PixelBorder';
import { RetroButton } from '@/components/RetroButton';
import { toast } from '@/hooks/use-toast';

interface GameState {
  player1Card: number[];
  player2Card: number[];
  player1Marked: number[];
  player2Marked: number[];
  calledNumbers: number[];
  currentCaller: string;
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

const BINGO_LETTERS = ['B', 'I', 'N', 'G', 'O'];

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

export default function BingoGame() {
  const { id } = useParams<{ id: string }>();
  const { user } = useAuth();
  const navigate = useNavigate();
  const [game, setGame] = useState<Game | null>(null);
  const [loading, setLoading] = useState(true);
  const [sessionScore, setSessionScore] = useState<SessionScore>({ player1Wins: 0, player2Wins: 0 });
  const [showWinModal, setShowWinModal] = useState(false);
  const [winStatus, setWinStatus] = useState<'win' | 'loss' | null>(null);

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
            
            // Check if game just completed
            if (updatedGame.status === 'complete' && game?.status !== 'complete') {
              const isMe = updatedGame.winner_id === user?.id;
              setWinStatus(isMe ? 'win' : 'loss');
              setShowWinModal(true);
              
              // Update session score
              if (updatedGame.player_1_id === updatedGame.winner_id) {
                setSessionScore(prev => ({ ...prev, player1Wins: prev.player1Wins + 1 }));
              } else {
                setSessionScore(prev => ({ ...prev, player2Wins: prev.player2Wins + 1 }));
              }
            }
            
            setGame(updatedGame);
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
      navigate('/bingo/lobby');
      return;
    }

    setGame(data as unknown as Game);
    setLoading(false);
  };

  const isPlayer1 = game?.player_1_id === user?.id;
  const isPlayer2 = game?.player_2_id === user?.id;
  const myCard = isPlayer1 ? game?.state.player1Card : game?.state.player2Card;
  const myMarked = isPlayer1 ? game?.state.player1Marked : game?.state.player2Marked;

  const callNumber = async () => {
    if (!game || game.status !== 'started') return;
    if (game.state.currentCaller !== user?.id) return;

    const availableNumbers = [];
    for (let i = 1; i <= 75; i++) {
      if (!game.state.calledNumbers.includes(i)) {
        availableNumbers.push(i);
      }
    }

    if (availableNumbers.length === 0) return;

    const randomIndex = Math.floor(Math.random() * availableNumbers.length);
    const calledNumber = availableNumbers[randomIndex];

    const newState = {
      ...game.state,
      calledNumbers: [...game.state.calledNumbers, calledNumber],
      currentCaller: isPlayer1 ? game.player_2_id! : game.player_1_id,
    };

    await supabase
      .from('games')
      .update({ state: newState })
      .eq('id', id);
  };

  const markNumber = async (index: number) => {
    if (!game || game.status !== 'started') return;
    if (!myCard || !myMarked) return;

    const number = myCard[index];
    if (number === 0) return; // Free space
    if (!game.state.calledNumbers.includes(number)) return;
    if (myMarked.includes(index)) return;

    const newMarked = [...myMarked, index];
    
    const newState = {
      ...game.state,
      ...(isPlayer1
        ? { player1Marked: newMarked }
        : { player2Marked: newMarked }),
    };

    await supabase
      .from('games')
      .update({ state: newState as any })
      .eq('id', id);
  };

  const checkBingo = (): boolean => {
    if (!myMarked) return false;

    for (const line of WINNING_LINES) {
      if (line.every((index) => myMarked.includes(index))) {
        return true;
      }
    }
    return false;
  };

  const claimBingo = async () => {
    if (!game || !checkBingo()) return;

    const isPlayer1Winner = game.player_1_id === user?.id;
    
    await supabase
      .from('games')
      .update({
        status: 'complete',
        winner_id: user?.id,
      })
      .eq('id', id);

    // Update stats
    const loserId = isPlayer1Winner ? game.player_2_id : game.player_1_id;
    await (supabase.rpc as any)('increment_bingo_wins', { user_id_param: user?.id });
    if (loserId) {
      await (supabase.rpc as any)('increment_bingo_losses', { user_id_param: loserId });
    }

    // Show win modal - but don't update score here
    // Score will be updated via real-time subscription
    setWinStatus('win');
    setShowWinModal(true);

    toast({
      title: 'BINGO!',
      description: 'You won the game!',
    });
  };

  const getLetterForNumber = (num: number): string => {
    if (num === 0) return '';
    if (num <= 15) return 'B';
    if (num <= 30) return 'I';
    if (num <= 45) return 'N';
    if (num <= 60) return 'G';
    return 'O';
  };

  const playAgain = async () => {
    if (!game || !user) return;

    setShowWinModal(false);
    setWinStatus(null);

    // Generate new cards
    const player1Card = generateBingoCard();
    const player2Card = generateBingoCard();

    const newState = {
      player1Card,
      player2Card,
      player1Marked: [12],
      player2Marked: [12],
      calledNumbers: [] as number[],
      currentCaller: game.player_1_id,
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

  const generateBingoCard = (): number[] => {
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

    const grid: number[] = [];
    for (let row = 0; row < 5; row++) {
      for (let col = 0; col < 5; col++) {
        grid.push(card[col * 5 + row]);
      }
    }
    
    grid[12] = 0;
    return grid;
  };

  if (loading || !game) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="text-4xl font-mono text-secondary animate-pulse">LOADING...</div>
      </div>
    );
  }

  const isWaiting = game.status === 'pending';
  const isComplete = game.status === 'complete';
  const isMyTurn = game.state.currentCaller === user?.id;
  const lastCalledNumber = game.state.calledNumbers[game.state.calledNumbers.length - 1];
  const hasBingo = checkBingo();
  const iWon = game.winner_id === user?.id;

  return (
    <div className="min-h-screen bg-background p-4 md:p-8">
      {/* Win/Loss Modal */}
      {showWinModal && (
        <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 backdrop-blur-sm">
          <div className="bg-card rounded-3xl p-8 max-w-sm w-full mx-4 shadow-2xl border-4 border-secondary animate-in zoom-in duration-300">
            {/* Icon and Title */}
            <div className="text-center mb-6">
              {winStatus === 'win' && (
                <>
                  <div className="text-6xl mb-4">🎉</div>
                  <h1 className="text-4xl font-mono font-bold text-secondary mb-2">YOU WIN!</h1>
                  <p className="text-muted-foreground font-mono text-sm">EXCELLENT!</p>
                </>
              )}
              {winStatus === 'loss' && (
                <>
                  <div className="text-6xl mb-4">😢</div>
                  <h1 className="text-4xl font-mono font-bold text-destructive mb-2">YOU LOSE!</h1>
                  <p className="text-muted-foreground font-mono text-sm">BETTER LUCK NEXT TIME!</p>
                </>
              )}
            </div>

            {/* Session Score */}
            <div className="bg-muted border-4 border-border rounded-xl p-4 mb-6">
              <div className="grid grid-cols-2 gap-4 text-center">
                <div>
                  <div className="text-3xl font-bold text-secondary font-mono">{sessionScore.player1Wins}</div>
                  <div className="text-xs text-muted-foreground font-mono mt-1">WINS</div>
                </div>
                <div>
                  <div className="text-3xl font-bold text-destructive font-mono">{sessionScore.player2Wins}</div>
                  <div className="text-xs text-muted-foreground font-mono mt-1">LOSSES</div>
                </div>
              </div>
            </div>

            {/* Buttons */}
            <div className="flex gap-3">
              <RetroButton
                variant="secondary"
                size="lg"
                className="flex-1"
                onClick={playAgain}
              >
                PLAY AGAIN
              </RetroButton>
              <RetroButton
                variant="primary"
                size="lg"
                className="flex-1"
                onClick={() => navigate('/bingo/lobby')}
              >
                LOBBY
              </RetroButton>
            </div>
          </div>
        </div>
      )}

      <div className="max-w-4xl mx-auto">
        <div className="flex justify-between items-center mb-8">
          <Link to="/bingo/lobby" className="font-mono text-secondary hover:text-secondary/80 text-lg">
            ← LOBBY
          </Link>
          <div className="flex items-center gap-4">
            <div className="font-mono text-sm text-muted-foreground">
              ID: {id?.slice(0, 8)}...
            </div>
            <div className="bg-card border-4 border-secondary rounded-lg px-3 py-2">
              <div className="font-mono text-xs text-muted-foreground">Session</div>
              <div className="font-mono text-white font-bold">{sessionScore.player1Wins}-{sessionScore.player2Wins}</div>
            </div>
          </div>
        </div>

        <div className="text-center mb-8">
          <h1 className="text-4xl font-mono font-bold text-secondary mb-4">
            BINGO
          </h1>

          {isWaiting ? (
            <div className="font-mono text-accent animate-pulse text-xl">
              WAITING FOR OPPONENT...
            </div>
          ) : isComplete ? (
            <div className="font-mono text-2xl">
              <span className={iWon ? 'text-primary' : 'text-destructive'}>
                {iWon ? 'YOU WIN!' : 'YOU LOSE!'}
              </span>
            </div>
          ) : (
            <div className="font-mono text-xl">
              {lastCalledNumber && (
                <div className="text-3xl text-accent mb-2">
                  {getLetterForNumber(lastCalledNumber)}-{lastCalledNumber}
                </div>
              )}
              <span className={isMyTurn ? 'text-primary' : 'text-muted-foreground'}>
                {isMyTurn ? 'YOUR TURN TO CALL' : "OPPONENT'S TURN TO CALL"}
              </span>
            </div>
          )}
        </div>

        <div className="grid md:grid-cols-2 gap-8">
          <div>
            <PixelBorder variant="secondary" className="mb-4">
              <h2 className="text-xl font-mono font-bold text-secondary mb-4 text-center">
                YOUR CARD
              </h2>
              
              {/* BINGO Header */}
              <div className="grid grid-cols-5 gap-1 mb-2">
                {BINGO_LETTERS.map((letter) => (
                  <div
                    key={letter}
                    className="aspect-square flex items-center justify-center font-mono text-2xl font-bold text-secondary"
                  >
                    {letter}
                  </div>
                ))}
              </div>

              {/* Bingo Card Grid */}
              <div className="grid grid-cols-5 gap-1">
                {myCard?.map((number, index) => {
                  const isMarked = myMarked?.includes(index);
                  const isFreeSpace = number === 0;
                  const isCallable = game.state.calledNumbers.includes(number) && !isMarked;

                  return (
                    <button
                      key={index}
                      onClick={() => markNumber(index)}
                      disabled={isWaiting || isComplete || !isCallable}
                      className={`
                        aspect-square border-2 border-border
                        font-mono text-lg md:text-xl font-bold
                        transition-all
                        ${isFreeSpace ? 'bg-accent text-accent-foreground' : ''}
                        ${isMarked ? 'bg-primary text-primary-foreground' : 'bg-muted'}
                        ${isCallable ? 'hover:bg-secondary/50 cursor-pointer animate-pulse' : ''}
                        ${!isCallable && !isMarked && !isFreeSpace ? 'opacity-50' : ''}
                      `}
                    >
                      {isFreeSpace ? '★' : number}
                    </button>
                  );
                })}
              </div>
            </PixelBorder>

            {!isWaiting && !isComplete && (
              <div className="flex gap-4 justify-center">
                {isMyTurn && (
                  <RetroButton variant="secondary" onClick={callNumber}>
                    CALL NUMBER
                  </RetroButton>
                )}
                {hasBingo && (
                  <RetroButton variant="accent" onClick={claimBingo}>
                    BINGO!
                  </RetroButton>
                )}
              </div>
            )}
          </div>

          <div>
            <PixelBorder variant="primary">
              <h2 className="text-xl font-mono font-bold text-primary mb-4 text-center">
                CALLED NUMBERS ({game.state.calledNumbers.length})
              </h2>
              
              <div className="grid grid-cols-5 gap-2 max-h-64 overflow-y-auto">
                {game.state.calledNumbers.map((num, index) => (
                  <div
                    key={index}
                    className={`
                      p-2 text-center font-mono text-sm border-2
                      ${index === game.state.calledNumbers.length - 1
                        ? 'bg-accent text-accent-foreground border-accent'
                        : 'bg-muted border-border'}
                    `}
                  >
                    {getLetterForNumber(num)}{num}
                  </div>
                ))}
              </div>

              {game.state.calledNumbers.length === 0 && (
                <div className="text-center font-mono text-muted-foreground">
                  NO NUMBERS CALLED YET
                </div>
              )}
            </PixelBorder>
          </div>
        </div>

        {isComplete && !showWinModal && (
          <div className="text-center mt-8 flex gap-4 justify-center">
            <RetroButton
              variant="secondary"
              size="lg"
              onClick={playAgain}
            >
              PLAY AGAIN
            </RetroButton>
            <RetroButton
              variant="primary"
              size="lg"
              onClick={() => navigate('/bingo/lobby')}
            >
              LOBBY
            </RetroButton>
          </div>
        )}
      </div>
    </div>
  );
}
