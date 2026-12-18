import { Routes, Route, Navigate } from 'react-router-dom';
import Layout from './components/Layout';
import { RequireAuth } from './components/Guards';
import AdHost from './components/AdHost';
import Landing from './pages/Landing';
import Auth from './pages/Auth';
import Dashboard from './pages/Dashboard';
import Levels from './pages/Levels';
import Game, { Challenge, CustomPlay } from './pages/Game';
import { Leaderboard, Achievements } from './pages/Social';
import Rewards, { Wallet } from './pages/Rewards';
import Wardrobe from './pages/Wardrobe';
import { Profile, Settings, Help, NotFound } from './pages/Misc';
import Admin from './pages/Admin';
import { useAuth } from './context/AuthContext';
import LoadingScreen from './components/LoadingScreen';

export default function App() {
  const { user, loading } = useAuth();
  if (loading) return <LoadingScreen />;
  const guard = (el, admin) => <RequireAuth admin={admin}>{el}</RequireAuth>;
  return (
    <>
      <Routes>
        <Route path="/game/:levelId" element={guard(<Game />)} />
        <Route path="/custom/:customId" element={guard(<CustomPlay />)} />
        <Route path="/challenge" element={guard(<Challenge />)} />
        <Route element={<Layout />}>
          <Route path="/" element={<Landing />} />
          <Route path="/login" element={user ? <Navigate to="/dashboard" replace /> : <Auth mode="login" />} />
          <Route path="/register" element={user ? <Navigate to="/dashboard" replace /> : <Auth mode="register" />} />
          <Route path="/dashboard" element={guard(<Dashboard />)} />
          <Route path="/wardrobe" element={guard(<Wardrobe />)} />
          <Route path="/levels" element={guard(<Levels />)} />
          <Route path="/leaderboard" element={guard(<Leaderboard />)} />
          <Route path="/achievements" element={guard(<Achievements />)} />
          <Route path="/rewards" element={guard(<Rewards />)} />
          <Route path="/wallet" element={guard(<Wallet />)} />
          <Route path="/profile" element={guard(<Profile />)} />
          <Route path="/settings" element={<Settings />} />
          <Route path="/help" element={<Help />} />
          <Route path="/admin/*" element={guard(<Admin />, true)} />
          <Route path="*" element={<NotFound />} />
        </Route>
      </Routes>
      <AdHost />
    </>
  );
}
