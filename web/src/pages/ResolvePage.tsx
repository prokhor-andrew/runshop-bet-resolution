import { useQuery } from '@tanstack/react-query';
import { Alert, Box, CircularProgress, Paper, Snackbar, Typography } from '@mui/material';
import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { api, type FixtureDetail } from '../api';
import FixtureList from '../components/FixtureList';
import FixturePanel from '../components/FixturePanel';
import { signedMoney } from '../format';

export default function ResolvePage() {
  const params = useParams();
  const navigate = useNavigate();
  const selectedId = params.fixtureId ? Number(params.fixtureId) : undefined;
  const [toast, setToast] = useState<string | null>(null);

  const fixtures = useQuery({ queryKey: ['fixtures'], queryFn: api.fixtures });
  const fixture = useQuery({
    queryKey: ['fixture', selectedId],
    queryFn: () => api.fixture(selectedId!),
    enabled: selectedId !== undefined,
  });

  const select = (id: number) => navigate(`/resolve/${id}`);

  const onResolved = (resolved: FixtureDetail) => {
    const bets = resolved.selections.reduce((n, s) => n + s.bets, 0);
    const pnl = resolved.selections.reduce((sum, s) => sum + (s.pnl ?? 0), 0);
    setToast(`${resolved.label}: ${bets} bets settled (${signedMoney(pnl)})`);

    // jump to the next fixture that still has open bets
    const list = fixtures.data ?? [];
    const idx = list.findIndex((f) => f.id === resolved.id);
    const next = [...list.slice(idx + 1), ...list.slice(0, idx)].find((f) => f.openBets > 0);
    if (next) select(next.id);
  };

  return (
    <Box sx={{ display: 'grid', gridTemplateColumns: '360px 1fr', gap: 2, height: 'calc(100vh - 80px)' }}>
      <Paper sx={{ overflow: 'hidden' }}>
        {fixtures.data ? (
          <FixtureList fixtures={fixtures.data} selectedId={selectedId} onSelect={select} />
        ) : fixtures.error ? (
          <Alert severity="error">{fixtures.error.message}</Alert>
        ) : (
          <CircularProgress sx={{ m: 4 }} />
        )}
      </Paper>

      <Paper sx={{ overflowY: 'auto' }}>
        {selectedId === undefined ? (
          <Typography color="text.secondary" sx={{ p: 4 }}>
            Pick a fixture on the left to enter its result.
          </Typography>
        ) : fixture.data ? (
          <FixturePanel key={fixture.data.id} fixture={fixture.data} onResolved={onResolved} />
        ) : fixture.error ? (
          <Alert severity="error" sx={{ m: 2 }}>
            {fixture.error.message}
          </Alert>
        ) : (
          <CircularProgress sx={{ m: 4 }} />
        )}
      </Paper>

      <Snackbar
        open={!!toast}
        autoHideDuration={4000}
        onClose={() => setToast(null)}
        message={toast}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
      />
    </Box>
  );
}
