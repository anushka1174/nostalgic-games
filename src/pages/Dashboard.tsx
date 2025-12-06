import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '@/hooks/useAuth';
import { supabase } from '@/integrations/supabase/client';
import { PixelBorder } from '@/components/PixelBorder';
import { RetroButton } from '@/components/RetroButton';

interface Profile {
  username: string | null;
  tictactoe_wins: number;
  tictactoe_losses: number;
  bingo_wins: number;
  bingo_losses: number;
}

export default function Dashboard() {
  const { user, signOut } = useAuth();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (user) {
      fetchProfile();
    }
  }, [user]);

  const fetchProfile = async () => {
    const { data, error } = await supabase
      .from('profiles')
      .select('*')
      .eq('user_id', user?.id)
      .maybeSingle();

    if (!error && data) {
      setProfile(data);
    }
    setLoading(false);
  };

  const handleSignOut = async () => {
    await signOut();
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="text-4xl font-mono text-primary animate-pulse">LOADING...</div>
      </div>
    );
  }

  const tictactoeTotal = (profile?.tictactoe_wins || 0) + (profile?.tictactoe_losses || 0);
  const bingoTotal = (profile?.bingo_wins || 0) + (profile?.bingo_losses || 0);

  return (
    <div className="min-h-screen bg-background p-4 md:p-8">
      <div className="max-w-4xl mx-auto">
        <div className="flex justify-between items-center mb-8">
          <Link to="/" className="font-mono text-primary hover:text-primary/80 text-lg">
            ← HOME
          </Link>
          <RetroButton variant="ghost" size="sm" onClick={handleSignOut}>
            LOGOUT
          </RetroButton>
        </div>

        <div className="text-center mb-12">
          <h1 className="text-4xl md:text-5xl font-mono font-bold text-primary mb-2">
            PLAYER STATS
          </h1>
          <p className="text-xl font-mono text-secondary">
            {profile?.username || user?.email}
          </p>
        </div>

        <div className="grid md:grid-cols-2 gap-8">
          <PixelBorder variant="primary">
            <div className="text-center">
              <h2 className="text-2xl font-mono font-bold text-primary mb-6">TIC TAC TOE</h2>
              <div className="grid grid-cols-2 gap-4">
                <div className="p-4 bg-muted">
                  <div className="text-4xl font-mono font-bold text-primary">
                    {profile?.tictactoe_wins || 0}
                  </div>
                  <div className="text-sm font-mono text-muted-foreground">WINS</div>
                </div>
                <div className="p-4 bg-muted">
                  <div className="text-4xl font-mono font-bold text-destructive">
                    {profile?.tictactoe_losses || 0}
                  </div>
                  <div className="text-sm font-mono text-muted-foreground">LOSSES</div>
                </div>
              </div>
              <div className="mt-4 pt-4 border-t-4 border-border">
                <div className="text-lg font-mono text-muted-foreground">
                  TOTAL GAMES: {tictactoeTotal}
                </div>
                <div className="text-lg font-mono text-accent">
                  WIN RATE: {tictactoeTotal > 0 ? Math.round(((profile?.tictactoe_wins || 0) / tictactoeTotal) * 100) : 0}%
                </div>
              </div>
            </div>
          </PixelBorder>

          <PixelBorder variant="secondary">
            <div className="text-center">
              <h2 className="text-2xl font-mono font-bold text-secondary mb-6">BINGO</h2>
              <div className="grid grid-cols-2 gap-4">
                <div className="p-4 bg-muted">
                  <div className="text-4xl font-mono font-bold text-primary">
                    {profile?.bingo_wins || 0}
                  </div>
                  <div className="text-sm font-mono text-muted-foreground">WINS</div>
                </div>
                <div className="p-4 bg-muted">
                  <div className="text-4xl font-mono font-bold text-destructive">
                    {profile?.bingo_losses || 0}
                  </div>
                  <div className="text-sm font-mono text-muted-foreground">LOSSES</div>
                </div>
              </div>
              <div className="mt-4 pt-4 border-t-4 border-border">
                <div className="text-lg font-mono text-muted-foreground">
                  TOTAL GAMES: {bingoTotal}
                </div>
                <div className="text-lg font-mono text-accent">
                  WIN RATE: {bingoTotal > 0 ? Math.round(((profile?.bingo_wins || 0) / bingoTotal) * 100) : 0}%
                </div>
              </div>
            </div>
          </PixelBorder>
        </div>

        <div className="mt-12 text-center">
          <p className="font-mono text-muted-foreground mb-4">READY TO PLAY?</p>
          <div className="flex flex-wrap justify-center gap-4">
            <Link to="/tictactoe/lobby">
              <RetroButton variant="primary">TIC TAC TOE</RetroButton>
            </Link>
            <Link to="/bingo/lobby">
              <RetroButton variant="secondary">BINGO</RetroButton>
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
