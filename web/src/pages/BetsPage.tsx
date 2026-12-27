import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Alert, Box, Chip, Link, Paper, ToggleButton, ToggleButtonGroup } from '@mui/material';
import { DataGrid, type GridColDef } from '@mui/x-data-grid';
import { Link as RouterLink } from 'react-router-dom';
import { api, type Bet } from '../api';
import { dateTime, money, signedMoney } from '../format';

type Status = 'all' | Bet['status'];

export default function BetsPage() {
  const [status, setStatus] = useState<Status>('all');
  const bets = useQuery({ queryKey: ['bets'], queryFn: api.bets });
  const fixtures = useQuery({ queryKey: ['fixtures'], queryFn: api.fixtures });

  const labels = useMemo(() => new Map(fixtures.data?.map((f) => [f.id, f.label])), [fixtures.data]);
  const rows = (bets.data ?? []).filter((b) => status === 'all' || b.status === status);

  const columns: GridColDef<Bet>[] = [
    { field: 'id', headerName: '#', width: 70 },
    { field: 'placedAt', headerName: 'Placed', width: 130, valueFormatter: (v: string) => dateTime(v) },
    { field: 'trader', headerName: 'Trader', width: 100 },
    {
      field: 'fixtureId',
      headerName: 'Fixture',
      flex: 1,
      minWidth: 220,
      valueGetter: (v: number) => labels.get(v) ?? v,
      renderCell: ({ row, value }) => (
        <Link component={RouterLink} to={`/resolve/${row.fixtureId}`} underline="hover">
          {value}
        </Link>
      ),
    },
    { field: 'market', headerName: 'Market', width: 220 },
    {
      field: 'selection',
      headerName: 'Selection',
      width: 130,
      valueGetter: (v: string, row) => (row.market === 'Correct score' ? row.value : row.value ? `${v} ${row.value}` : v),
    },
    { field: 'stake', headerName: 'Stake', type: 'number', width: 90, valueFormatter: (v: number) => money(v) },
    { field: 'price', headerName: 'Price', type: 'number', width: 80 },
    {
      field: 'status',
      headerName: 'Status',
      width: 90,
      renderCell: ({ value }) => (
        <Chip
          size="small"
          variant="outlined"
          label={value}
          color={value === 'won' ? 'success' : value === 'lost' ? 'error' : 'default'}
        />
      ),
    },
    {
      field: 'pnl',
      headerName: 'P&L',
      type: 'number',
      width: 110,
      valueFormatter: (v: number | null) => signedMoney(v),
      cellClassName: ({ value }) => (value == null ? '' : value >= 0 ? 'pos' : 'neg'),
    },
  ];

  if (bets.error) return <Alert severity="error">{bets.error.message}</Alert>;

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2, height: 'calc(100vh - 80px)' }}>
      <ToggleButtonGroup exclusive size="small" value={status} onChange={(_, v) => v && setStatus(v)}>
        <ToggleButton value="all">All</ToggleButton>
        <ToggleButton value="open">Open</ToggleButton>
        <ToggleButton value="won">Won</ToggleButton>
        <ToggleButton value="lost">Lost</ToggleButton>
      </ToggleButtonGroup>
      <Paper sx={{ flex: 1, minHeight: 0 }}>
        <DataGrid
          rows={rows}
          columns={columns}
          loading={bets.isLoading}
          density="compact"
          showToolbar
          disableRowSelectionOnClick
          initialState={{ sorting: { sortModel: [{ field: 'placedAt', sort: 'desc' }] } }}
          sx={{
            border: 0,
            '& .pos': { color: 'success.main' },
            '& .neg': { color: 'error.main' },
          }}
        />
      </Paper>
    </Box>
  );
}
