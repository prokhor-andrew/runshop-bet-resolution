import { AppBar, Box, Tab, Tabs, Toolbar, Typography } from '@mui/material';
import { Link, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import ResolvePage from './pages/ResolvePage';
import BetsPage from './pages/BetsPage';
import TradersPage from './pages/TradersPage';

const tabs = [
  { path: '/resolve', label: 'Resolve' },
  { path: '/bets', label: 'Bets' },
  { path: '/traders', label: 'Trader P&L' },
];

export default function App() {
  const { pathname } = useLocation();
  const current = tabs.find((t) => pathname.startsWith(t.path))?.path ?? false;

  return (
    <Box sx={{ minHeight: '100vh', display: 'flex', flexDirection: 'column' }}>
      <AppBar position="static" elevation={0}>
        <Toolbar variant="dense" sx={{ gap: 4 }}>
          <Typography variant="h6" component="div" sx={{ fontWeight: 600 }}>
            Runshop
          </Typography>
          <Tabs value={current} textColor="inherit" slotProps={{ indicator: { sx: { bgcolor: 'common.white' } } }}>
            {tabs.map((t) => (
              <Tab key={t.path} value={t.path} label={t.label} component={Link} to={t.path} />
            ))}
          </Tabs>
        </Toolbar>
      </AppBar>
      <Box component="main" sx={{ flex: 1, p: 2, minHeight: 0 }}>
        <Routes>
          <Route path="/" element={<Navigate to="/resolve" replace />} />
          <Route path="/resolve/:fixtureId?" element={<ResolvePage />} />
          <Route path="/bets" element={<BetsPage />} />
          <Route path="/traders" element={<TradersPage />} />
        </Routes>
      </Box>
    </Box>
  );
}
