import { Link } from 'react-router-dom';
import { useAuth } from '@/hooks/useAuth';
import { GameCard } from '@/components/GameCard';
import { RetroButton } from '@/components/RetroButton';

export default function Index() {
  const { user, signOut, loading } = useAuth();

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <header className="border-b-4 border-primary bg-card">
        <div className="container mx-auto px-4 py-4 flex justify-between items-center">
          <h1 className="text-xl md:text-2xl font-mono font-bold text-primary">
            NOSTALGIC GAMES
          </h1>
          <nav className="flex items-center gap-4">
            {loading ? (
              <span className="font-mono text-muted-foreground">...</span>
            ) : user ? (
              <>
                <Link to="/dashboard">
                  <RetroButton variant="ghost" size="sm">PROFILE</RetroButton>
                </Link>
                <RetroButton variant="ghost" size="sm" onClick={() => signOut()}>
                  LOGOUT
                </RetroButton>
              </>
            ) : (
              <Link to="/auth">
                <RetroButton variant="primary" size="sm">LOGIN</RetroButton>
              </Link>
            )}
          </nav>
        </div>
      </header>

      {/* Hero Section */}
      <section className="py-16 md:py-24 px-4">
        <div className="container mx-auto text-center">
          <div className="mb-8">
            <h2 className="text-5xl md:text-7xl font-mono font-bold text-primary mb-4 animate-pulse">
              NOSTALGIC GAMES
            </h2>
            <div className="flex justify-center gap-2 mb-6">
              {['★', '★', '★', '★', '★'].map((star, i) => (
                <span key={i} className="text-accent text-2xl animate-bounce" style={{ animationDelay: `${i * 0.1}s` }}>
                  {star}
                </span>
              ))}
            </div>
          </div>
          
          <p className="text-lg md:text-xl font-mono text-muted-foreground max-w-2xl mx-auto mb-4">
            Step into the arcade of yesteryear! Challenge your friends to classic multiplayer games with a retro twist.
          </p>
          
          <p className="text-sm font-mono text-secondary mb-8">
            [ INSERT COIN TO CONTINUE ]
          </p>

          {!user && !loading && (
            <Link to="/auth">
              <RetroButton variant="accent" size="lg">
                START PLAYING
              </RetroButton>
            </Link>
          )}
        </div>
      </section>

      {/* Games Section */}
      <section className="py-12 px-4 bg-muted/30">
        <div className="container mx-auto">
          <h3 className="text-3xl font-mono font-bold text-center text-foreground mb-12">
            SELECT YOUR GAME
          </h3>
          
          <div className="grid md:grid-cols-2 gap-8 max-w-4xl mx-auto">
            <GameCard
              title="TIC TAC TOE"
              description="The classic X's and O's battle. First to get three in a row wins!"
              icon={<span className="font-mono">✕ ○</span>}
              href={user ? "/tictactoe/lobby" : "/auth"}
              variant="primary"
            />
            
            <GameCard
              title="BINGO"
              description="Race against your opponent to complete a line and shout BINGO!"
              icon={<span className="font-mono">B I N G O</span>}
              href={user ? "/bingo/lobby" : "/auth"}
              variant="secondary"
            />
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t-4 border-primary bg-card py-8 px-4">
        <div className="container mx-auto text-center">
          <p className="font-mono text-muted-foreground text-sm">
            © 2024 NOSTALGIC GAMES • BUILT WITH ♥ AND PIXELS
          </p>
          <div className="mt-4 flex justify-center gap-2">
            {[0, 1, 2, 3].map((i) => (
              <div
                key={i}
                className="w-3 h-3 bg-primary animate-pulse"
                style={{ animationDelay: `${i * 0.2}s` }}
              />
            ))}
          </div>
        </div>
      </footer>
    </div>
  );
}
