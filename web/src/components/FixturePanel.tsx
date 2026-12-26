import { useEffect, useState } from 'react';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Alert, Box, Button, Chip, Divider, Stack, Typography } from '@mui/material';
import { api, type FixtureDetail, type FixtureResult } from '../api';
import { dateTime, signedMoney } from '../format';
import { useDebounced } from '../useDebounced';
import ResultForm from './ResultForm';
import SelectionsTable from './SelectionsTable';

interface Props {
  fixture: FixtureDetail;
  onResolved: (fixture: FixtureDetail) => void;
}

function initialValues(fixture: FixtureDetail): FixtureResult {
  if (fixture.result) return fixture.result;
  const values: FixtureResult = {};
  for (const f of fixture.fields) {
    if (f.type === 'number' && f.default !== undefined) values[f.key] = f.default;
  }
  return values;
}

export default function FixturePanel({ fixture, onResolved }: Props) {
  const queryClient = useQueryClient();
  const [values, setValues] = useState(() => initialValues(fixture));
  const [touched, setTouched] = useState(false);
  const debounced = useDebounced(values);

  const preview = useQuery({
    queryKey: ['preview', fixture.id, debounced],
    queryFn: () => api.preview(fixture.id, debounced),
    placeholderData: keepPreviousData,
  });

  const refresh = (updated: FixtureDetail) => {
    queryClient.setQueryData(['fixture', updated.id], updated);
    queryClient.invalidateQueries({ queryKey: ['fixtures'] });
    queryClient.invalidateQueries({ queryKey: ['bets'] });
    queryClient.invalidateQueries({ queryKey: ['pnl'] });
  };

  const resolve = useMutation({
    mutationFn: () => api.resolve(fixture.id, values),
    onSuccess: (updated) => {
      refresh(updated);
      onResolved(updated);
    },
  });

  const reopen = useMutation({
    mutationFn: () => api.reopen(fixture.id),
    onSuccess: refresh,
  });

  const current = preview.data ?? fixture;
  const stale = debounced !== values || preview.isFetching;
  const ready = current.missing.length === 0 && current.errors.length === 0 && !stale;
  const totalBets = current.selections.reduce((n, s) => n + s.bets, 0);
  const readyBets = current.selections.filter((s) => s.outcome).reduce((n, s) => n + s.bets, 0);
  const pnl = current.selections.reduce((sum, s) => sum + (s.pnl ?? 0), 0);
  const resolved = !!fixture.resolvedAt;

  // ctrl/cmd + enter settles from anywhere in the form
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Enter' && (e.metaKey || e.ctrlKey) && ready && !resolve.isPending) resolve.mutate();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [ready, resolve]);

  return (
    <Stack spacing={2} sx={{ p: 3 }}>
      <Box>
        <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
          <Typography variant="h5">{fixture.label}</Typography>
          {resolved && <Chip size="small" color="success" label={`Resolved ${dateTime(fixture.resolvedAt!)}`} />}
        </Stack>
        <Typography color="text.secondary">
          {fixture.sport} · starts {dateTime(fixture.startsAt)} UTC
        </Typography>
      </Box>

      <Divider />

      <Box>
        <Typography variant="subtitle2" gutterBottom>
          Result
        </Typography>
        <ResultForm
          fields={fixture.fields}
          values={values}
          missing={touched ? current.missing : []}
          onChange={(v) => {
            setValues(v);
            setTouched(true);
          }}
          autoFocus
        />
      </Box>

      {current.errors.map((e) => (
        <Alert key={e} severity="warning">
          {e}
        </Alert>
      ))}

      <SelectionsTable selections={current.selections} home={fixture.home} away={fixture.away} />

      <Stack direction="row" spacing={2} sx={{ alignItems: 'center', justifyContent: 'flex-end' }}>
        <Typography variant="body2" color="text.secondary" sx={{ mr: 'auto' }}>
          {readyBets} / {totalBets} bets settled by this result · trader P&amp;L{' '}
          <Box component="span" sx={{ color: pnl >= 0 ? 'success.main' : 'error.main', fontWeight: 600 }}>
            {signedMoney(pnl)}
          </Box>
        </Typography>
        {resolve.error && <Alert severity="error">{resolve.error.message}</Alert>}
        {resolved && (
          <Button color="inherit" onClick={() => reopen.mutate()} disabled={reopen.isPending}>
            Reopen
          </Button>
        )}
        <Button variant="contained" onClick={() => resolve.mutate()} disabled={!ready || resolve.isPending}>
          {resolved ? 'Update result' : `Settle ${totalBets} bets`}
        </Button>
      </Stack>
      <Typography variant="caption" color="text.secondary" sx={{ textAlign: 'right' }}>
        Ctrl + Enter to settle
      </Typography>
    </Stack>
  );
}
