import { Chip, Table, TableBody, TableCell, TableHead, TableRow, Typography } from '@mui/material';
import type { SelectionPreview } from '../api';
import { money, signedMoney } from '../format';

interface Props {
  selections: SelectionPreview[];
  home?: string | null;
  away?: string | null;
}

export function selectionLabel(s: SelectionPreview, home?: string | null, away?: string | null) {
  if (s.market === 'Correct score') return s.value ?? '';
  if (s.selection === 'Home' && home) return home;
  if (s.selection === 'Away' && away) return away;
  if (s.market === 'First team to score' && s.selection === 'Draw') return 'No goals';
  return s.value ? `${s.selection} ${s.value}` : s.selection;
}

export default function SelectionsTable({ selections, home, away }: Props) {
  return (
    <Table size="small">
      <TableHead>
        <TableRow>
          <TableCell>Market</TableCell>
          <TableCell>Selection</TableCell>
          <TableCell align="right">Bets</TableCell>
          <TableCell align="right">Staked</TableCell>
          <TableCell align="center">Outcome</TableCell>
          <TableCell align="right">Trader P&amp;L</TableCell>
        </TableRow>
      </TableHead>
      <TableBody>
        {selections.map((s) => (
          <TableRow key={s.id}>
            <TableCell>{s.market}</TableCell>
            <TableCell sx={{ fontWeight: 500 }}>{selectionLabel(s, home, away)}</TableCell>
            <TableCell align="right">{s.bets}</TableCell>
            <TableCell align="right">{money(s.staked)}</TableCell>
            <TableCell align="center">
              {s.outcome ? (
                <Chip
                  size="small"
                  label={s.outcome === 'won' ? 'Won' : 'Lost'}
                  color={s.outcome === 'won' ? 'success' : 'error'}
                  variant="outlined"
                />
              ) : (
                <Typography variant="body2" color="text.disabled">
                  waiting
                </Typography>
              )}
            </TableCell>
            <TableCell
              align="right"
              sx={{ color: s.pnl == null ? 'text.disabled' : s.pnl >= 0 ? 'success.main' : 'error.main' }}
            >
              {signedMoney(s.pnl)}
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}
