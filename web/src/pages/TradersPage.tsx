import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Alert, Box, Paper, Table, TableBody, TableCell, TableHead, TableRow, Typography } from '@mui/material';
import { LineChart } from '@mui/x-charts/LineChart';
import { api, type TraderPnl } from '../api';
import { money, signedMoney } from '../format';

// fixed colour per trader so lines don't swap colours as more traders get settled bets
const colors = ['#1b3a5c', '#e07a1f', '#2e7d32', '#c62828', '#7b1fa2', '#00838f', '#f9a825', '#6d4c41'];

const compact = new Intl.NumberFormat('en-GB', { style: 'currency', currency: 'GBP', notation: 'compact' });

function toDataset(traders: TraderPnl[]) {
  const times = [...new Set(traders.flatMap((t) => t.series.map((p) => p.at)))].sort();
  const cursors = traders.map(() => 0);
  const running = traders.map(() => 0);

  return times.map((at) => {
    const row: Record<string, number | Date> = { at: new Date(at) };
    traders.forEach((t, i) => {
      while (cursors[i] < t.series.length && t.series[cursors[i]].at <= at) {
        running[i] = t.series[cursors[i]].pnl;
        cursors[i]++;
      }
      row[t.id] = running[i];
    });
    return row;
  });
}

export default function TradersPage() {
  const { data, error } = useQuery({ queryKey: ['pnl'], queryFn: api.pnl });
  const active = useMemo(() => (data ?? []).filter((t) => t.bets > 0), [data]);
  const dataset = useMemo(() => toDataset(active), [active]);

  if (error) return <Alert severity="error">{error.message}</Alert>;
  if (!data) return null;

  const ranked = [...data].sort((a, b) => b.pnl - a.pnl);

  return (
    <Box sx={{ display: 'grid', gap: 2 }}>
      <Paper sx={{ p: 2 }}>
        <Typography variant="subtitle1" gutterBottom>
          Cumulative P&amp;L by trader
        </Typography>
        {dataset.length === 0 ? (
          <Typography color="text.secondary" sx={{ py: 6, textAlign: 'center' }}>
            Nothing settled yet. Resolve some fixtures first.
          </Typography>
        ) : (
          <LineChart
            height={360}
            dataset={dataset}
            xAxis={[
              {
                dataKey: 'at',
                scaleType: 'time',
                valueFormatter: (d: Date) =>
                  d.toLocaleString('en-GB', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }),
              },
            ]}
            yAxis={[{ width: 60, valueFormatter: (v: number) => compact.format(v) }]}
            series={active.map((t) => ({
              dataKey: t.id,
              label: t.name,
              color: colors[data.indexOf(t) % colors.length],
              showMark: false,
              curve: 'stepAfter' as const,
              valueFormatter: (v: number | null) => signedMoney(v),
            }))}
          />
        )}
      </Paper>

      <Paper>
        <Table size="small">
          <TableHead>
            <TableRow>
              <TableCell>Trader</TableCell>
              <TableCell align="right">Settled bets</TableCell>
              <TableCell align="right">Win rate</TableCell>
              <TableCell align="right">Staked</TableCell>
              <TableCell align="right">P&amp;L</TableCell>
              <TableCell align="right">ROI</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {ranked.map((t) => (
              <TableRow key={t.id}>
                <TableCell>{t.name}</TableCell>
                <TableCell align="right">{t.bets}</TableCell>
                <TableCell align="right">{t.bets ? `${Math.round((t.won / t.bets) * 100)}%` : '-'}</TableCell>
                <TableCell align="right">{money(t.staked)}</TableCell>
                <TableCell align="right" sx={{ color: t.pnl >= 0 ? 'success.main' : 'error.main', fontWeight: 600 }}>
                  {signedMoney(t.pnl)}
                </TableCell>
                <TableCell align="right">{t.staked ? `${((t.pnl / t.staked) * 100).toFixed(1)}%` : '-'}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Paper>
    </Box>
  );
}
