import { Box, TextField, ToggleButton, ToggleButtonGroup, Typography } from '@mui/material';
import type { Field, FixtureResult } from '../api';

interface Props {
  fields: Field[];
  values: FixtureResult;
  missing?: string[];
  onChange: (values: FixtureResult) => void;
  autoFocus?: boolean;
}

export default function ResultForm({ fields, values, missing = [], onChange, autoFocus }: Props) {
  const set = (key: string, value: string | number | undefined) => {
    const next = { ...values };
    if (value === undefined || value === '') delete next[key];
    else next[key] = value;
    onChange(next);
  };

  return (
    <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 2, alignItems: 'flex-start' }}>
      {fields.map((field, i) =>
        field.type === 'number' ? (
          <TextField
            key={field.key}
            label={field.label}
            type="number"
            size="small"
            value={values[field.key] ?? ''}
            error={missing.includes(field.key)}
            autoFocus={autoFocus && i === 0}
            onChange={(e) => set(field.key, e.target.value === '' ? undefined : Number(e.target.value))}
            onFocus={(e) => e.target.select()}
            slotProps={{ htmlInput: { min: field.min, 'aria-label': field.label } }}
            sx={{ width: 260 }}
          />
        ) : (
          <Box key={field.key}>
            <Typography variant="caption" color={missing.includes(field.key) ? 'error' : 'text.secondary'}>
              {field.label}
            </Typography>
            <ToggleButtonGroup
              exclusive
              size="small"
              value={values[field.key] ?? null}
              onChange={(_, v) => set(field.key, v ?? undefined)}
              aria-label={field.label}
              sx={{ display: 'flex' }}
            >
              {field.options.map((o) => (
                <ToggleButton key={o.value} value={o.value} sx={{ textTransform: 'none', px: 2 }}>
                  {o.label}
                </ToggleButton>
              ))}
            </ToggleButtonGroup>
          </Box>
        ),
      )}
    </Box>
  );
}
