import { useQuery } from '@tanstack/react-query';
import { Alert, Box, Paper, Table, TableBody, TableCell, TableHead, TableRow } from '@mui/material';
import { api } from '../api';
import { money, signedMoney } from '../format';

export default function TradersPage() {
  const { data, error } = useQuery({ queryKey: ['pnl'], queryFn: api.pnl });

  if (error) return <Alert severity="error">{error.message}</Alert>;
  if (!data) return null;

  const ranked = [...data].sort((a, b) => b.pnl - a.pnl);

  return (
    <Box sx={{ display: 'grid', gap: 2 }}>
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
