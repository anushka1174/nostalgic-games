import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import { AuthProvider } from "@/hooks/useAuth";
import { ProtectedRoute } from "@/components/ProtectedRoute";
import Index from "./pages/Index";
import Auth from "./pages/Auth";
import Dashboard from "./pages/Dashboard";
import TicTacToeLobby from "./pages/TicTacToeLobby";
import TicTacToeGame from "./pages/TicTacToeGame";
import TicTacToeBotGame from "./pages/TicTacToeBotGame";
import BingoLobby from "./pages/BingoLobby";
import BingoGame from "./pages/BingoGame";
import NotFound from "./pages/NotFound";

const queryClient = new QueryClient();

const App = () => (
  <QueryClientProvider client={queryClient}>
    <AuthProvider>
      <TooltipProvider>
        <Toaster />
        <Sonner />
        <BrowserRouter>
          <Routes>
            <Route path="/" element={<Index />} />
            <Route path="/auth" element={<Auth />} />
            <Route path="/dashboard" element={<ProtectedRoute><Dashboard /></ProtectedRoute>} />
            <Route path="/tictactoe/lobby" element={<ProtectedRoute><TicTacToeLobby /></ProtectedRoute>} />
            <Route path="/tictactoe/:id" element={<ProtectedRoute><TicTacToeGame /></ProtectedRoute>} />
            <Route path="/tictactoe/bot" element={<ProtectedRoute><TicTacToeBotGame /></ProtectedRoute>} />
            <Route path="/bingo/lobby" element={<ProtectedRoute><BingoLobby /></ProtectedRoute>} />
            <Route path="/bingo/:id" element={<ProtectedRoute><BingoGame /></ProtectedRoute>} />
            <Route path="*" element={<NotFound />} />
          </Routes>
        </BrowserRouter>
      </TooltipProvider>
    </AuthProvider>
  </QueryClientProvider>
);

export default App;
