import { useState } from 'react';
import {
  Box,
  Chip,
  LinearProgress,
  List,
  ListItemButton,
  ListItemText,
  ToggleButton,
  ToggleButtonGroup,
  Typography,
} from '@mui/material';
import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import type { FixtureSummary } from '../api';
import { dateTime, signedMoney } from '../format';

type StatusFilter = 'todo' | 'done' | 'all';

interface Props {
  fixtures: FixtureSummary[];
  selectedId?: number;
  onSelect: (id: number) => void;
}

export default function FixtureList({ fixtures, selectedId, onSelect }: Props) {
  const [status, setStatus] = useState<StatusFilter>('todo');

  const totalBets = fixtures.reduce((n, f) => n + f.bets, 0);
  const openBets = fixtures.reduce((n, f) => n + f.openBets, 0);

  const visible = fixtures.filter((f) =>
    status === 'all' ? true : status === 'todo' ? f.openBets > 0 : f.openBets === 0,
  );

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', height: '100%', minHeight: 0 }}>
      <Box sx={{ p: 2, pb: 1, display: 'flex', flexDirection: 'column', gap: 1.5 }}>
        <Box>
          <Typography variant="body2" color="text.secondary">
            {totalBets - openBets} of {totalBets} bets resolved
          </Typography>
          <LinearProgress
            variant="determinate"
            value={totalBets ? ((totalBets - openBets) / totalBets) * 100 : 0}
            sx={{ mt: 0.5, height: 6, borderRadius: 3 }}
          />
        </Box>
        <ToggleButtonGroup
          exclusive
          fullWidth
          size="small"
          value={status}
          onChange={(_, v) => v && setStatus(v)}
        >
          <ToggleButton value="todo">To do</ToggleButton>
          <ToggleButton value="done">Done</ToggleButton>
          <ToggleButton value="all">All</ToggleButton>
        </ToggleButtonGroup>
      </Box>

      <List dense sx={{ overflowY: 'auto', flex: 1 }}>
        {visible.map((f) => (
          <ListItemButton key={f.id} selected={f.id === selectedId} onClick={() => onSelect(f.id)}>
            <ListItemText
              primary={f.label}
              secondary={`${f.sport} · ${dateTime(f.startsAt)}`}
              slotProps={{ primary: { noWrap: true } }}
            />
            {f.openBets > 0 ? (
              <Chip size="small" label={`${f.openBets} open`} />
            ) : (
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5, flexShrink: 0 }}>
                <Typography variant="caption" color={(f.pnl ?? 0) >= 0 ? 'success.main' : 'error.main'}>
                  {signedMoney(f.pnl)}
                </Typography>
                <CheckCircleIcon fontSize="small" color="success" />
              </Box>
            )}
          </ListItemButton>
        ))}
        {visible.length === 0 && (
          <Typography variant="body2" color="text.secondary" sx={{ p: 2, textAlign: 'center' }}>
            {status === 'todo' && fixtures.length > 0 ? 'Nothing left to resolve' : 'No fixtures'}
          </Typography>
        )}
      </List>
    </Box>
  );
}
