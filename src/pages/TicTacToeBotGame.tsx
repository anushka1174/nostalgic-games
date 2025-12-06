import { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { Home, RotateCcw } from 'lucide-react';

const WINNING_COMBINATIONS = [
  [0, 1, 2], [3, 4, 5], [6, 7, 8],
  [0, 3, 6], [1, 4, 7], [2, 5, 8],
  [0, 4, 8], [2, 4, 6],
];

export default function TicTacToeBotGame() {
  const [board, setBoard] = useState<(string | null)[]>(Array(9).fill(null));
  const [isPlayerTurn, setIsPlayerTurn] = useState(true);
  const [playerScore, setPlayerScore] = useState(0);
  const [botScore, setBotScore] = useState(0);
  const [gameOver, setGameOver] = useState(false);
  const [winner, setWinner] = useState<string | null>(null);

  const checkWinner = useCallback((currentBoard: (string | null)[]): string | null => {
    for (const combo of WINNING_COMBINATIONS) {
      const [a, b, c] = combo;
      if (currentBoard[a] && currentBoard[a] === currentBoard[b] && currentBoard[a] === currentBoard[c]) {
        return currentBoard[a];
      }
    }
    return null;
  }, []);

  const getAvailableMoves = (currentBoard: (string | null)[]): number[] => {
    return currentBoard.reduce<number[]>((acc, cell, index) => {
      if (cell === null) acc.push(index);
      return acc;
    }, []);
  };

  const getBotMove = useCallback((currentBoard: (string | null)[]): number => {
    const availableMoves = getAvailableMoves(currentBoard);
    
    // Try to win
    for (const move of availableMoves) {
      const testBoard = [...currentBoard];
      testBoard[move] = 'O';
      if (checkWinner(testBoard) === 'O') {
        return move;
      }
    }
    
    // Block player from winning
    for (const move of availableMoves) {
      const testBoard = [...currentBoard];
      testBoard[move] = 'X';
      if (checkWinner(testBoard) === 'X') {
        return move;
      }
    }
    
    // Take center if available
    if (availableMoves.includes(4)) {
      return 4;
    }
    
    // Take a corner if available
    const corners = [0, 2, 6, 8].filter(c => availableMoves.includes(c));
    if (corners.length > 0) {
      return corners[Math.floor(Math.random() * corners.length)];
    }
    
    // Take any available spot
    return availableMoves[Math.floor(Math.random() * availableMoves.length)];
  }, [checkWinner]);

  const makeBotMove = useCallback(() => {
    if (gameOver || isPlayerTurn) return;
    
    const move = getBotMove(board);
    if (move === undefined) return;
    
    const newBoard = [...board];
    newBoard[move] = 'O';
    setBoard(newBoard);
    
    const winnerSymbol = checkWinner(newBoard);
    if (winnerSymbol) {
      setWinner(winnerSymbol);
      setGameOver(true);
      if (winnerSymbol === 'O') {
        setBotScore(prev => prev + 1);
      }
    } else if (newBoard.every(cell => cell !== null)) {
      setGameOver(true);
    } else {
      setIsPlayerTurn(true);
    }
  }, [board, gameOver, isPlayerTurn, getBotMove, checkWinner]);

  useEffect(() => {
    if (!isPlayerTurn && !gameOver) {
      const timeout = setTimeout(makeBotMove, 600);
      return () => clearTimeout(timeout);
    }
  }, [isPlayerTurn, gameOver, makeBotMove]);

  const handleCellClick = (index: number) => {
    if (board[index] || !isPlayerTurn || gameOver) return;
    
    const newBoard = [...board];
    newBoard[index] = 'X';
    setBoard(newBoard);
    
    const winnerSymbol = checkWinner(newBoard);
    if (winnerSymbol) {
      setWinner(winnerSymbol);
      setGameOver(true);
      if (winnerSymbol === 'X') {
        setPlayerScore(prev => prev + 1);
      }
    } else if (newBoard.every(cell => cell !== null)) {
      setGameOver(true);
    } else {
      setIsPlayerTurn(false);
    }
  };

  const resetGame = () => {
    setBoard(Array(9).fill(null));
    setIsPlayerTurn(true);
    setGameOver(false);
    setWinner(null);
  };

  const getStatusText = () => {
    if (gameOver) {
      if (winner === 'X') return 'You Win!';
      if (winner === 'O') return 'Bot Wins!';
      return 'Draw!';
    }
    return isPlayerTurn ? 'Your Turn' : "Bot's Turn";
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
          <span className="font-mono text-white text-sm">Easy Mode</span>
        </div>

        {/* Score Board */}
        <div className="flex justify-between gap-4 mb-8">
          <div className="flex-1 bg-[#252b4a] rounded-xl p-4 flex items-center justify-between">
            <span className="text-green-400 text-2xl font-bold">X</span>
            <div className="text-center">
              <div className="text-white/60 text-xs font-mono">You:</div>
              <div className="text-white text-xl font-bold font-mono">{playerScore}</div>
            </div>
          </div>
          <div className="flex-1 bg-[#252b4a] rounded-xl p-4 flex items-center justify-between">
            <div className="text-center">
              <div className="text-white/60 text-xs font-mono">Bot:</div>
              <div className="text-white text-xl font-bold font-mono">{botScore}</div>
            </div>
            <span className="text-pink-400 text-2xl font-bold">O</span>
          </div>
        </div>

        {/* Status */}
        <h2 className="text-2xl font-mono font-bold text-white text-center mb-6">
          {getStatusText()}
        </h2>

        {/* Game Board */}
        <div className="bg-[#252b4a] rounded-2xl p-4 mb-8">
          <div className="grid grid-cols-3 gap-3">
            {board.map((cell, index) => (
              <button
                key={index}
                onClick={() => handleCellClick(index)}
                disabled={board[index] !== null || !isPlayerTurn || gameOver}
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
        <div className="space-y-3">
          <button
            onClick={resetGame}
            className="w-full bg-white text-[#1a1f3c] font-mono font-bold py-4 rounded-xl flex items-center justify-center gap-2 hover:bg-white/90 transition-colors"
          >
            <RotateCcw className="w-5 h-5" />
            Reset Game
          </button>
          <Link
            to="/tictactoe/lobby"
            className="w-full bg-[#4a5568] text-white font-mono font-bold py-4 rounded-xl flex items-center justify-center hover:bg-[#4a5568]/80 transition-colors"
          >
            Back to Lobby
          </Link>
        </div>
      </div>
    </div>
  );
}
