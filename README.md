# Runshop bet resolution

Small tool for the ops team to settle the bets in `data/bets_placed.csv`.

## Running it

Needs Node 22.5+ (it uses the built-in `node:sqlite` so nothing native to compile).

```bash
npm install
npm run dev        # api on :3001, ui on http://localhost:5173
```

or `npm run build && npm start` to run everything from one server on :3001.

The CSVs get loaded into `runshop.db` on first start, delete it to start over.

## Tests

`npm test` runs the server tests and then the UI ones.

- settlement rules get the most tests (table style, every market). They're pure functions and the place where a mistake actually costs money.
- api tests do a preview -> resolve -> reopen round trip on a real in-memory db, mostly to check the transaction and that bet statuses/pnl get written and cleared.
- the UI test is just the fixture panel: preview updates as you type and Settle stays disabled until the result is complete. Didn't see much point testing MUI tables.

## How it works

Instead of settling bets one by one, the operator enters the result of a fixture and every bet on it gets settled from that. 800 bets but only 33 fixtures, so it's 33 results to type in instead of 800 clicks. I started out thinking about a grid with won/lost per bet, or marking each selection won/lost, but both leave the operator working out every market in their head, and you can end up with "Home" won and "Under 0.5 goals" won on the same match. Typing in the actual result (score, cards, finishing position...) avoids that and the code does the rest.

On the Resolve page you pick a fixture from the list on the left and the form only asks for what the bets on it need, e.g. there's only a corners box if someone bet on corners. While you type, the table underneath shows each selection going won/lost with the P&L, so you see what the result does before saving it. Settle (or Ctrl+Enter) settles the whole fixture in one transaction and moves on to the next open one. There's an undo on the toast and resolved fixtures can be updated or reopened.

There's also a Bets page (MUI data grid with everything) and a Trader P&L page with the cumulative chart.

The settlement rules are only on the server (`server/src/settlement`). The UI just renders the fields the API says a fixture needs and asks the API for the preview, so adding a market is one server file and no UI changes.

## Assumptions

- P&L is from the trader's side: won = `stake * (price - 1)`, lost = `-stake`.
- Each way: `stake_size` is the total stake, half on the win and half on the place. Resolution has to be binary so it counts as won if the horse places, but the P&L is still done per half (place part at 1/4 odds). Places paid defaults to 3 and can be changed per race.
- First team to score: "Draw" means nobody scored, so on 0-0 you don't pick anyone.
- Football match odds come from the score, for cricket you pick the winner since the result isn't just two numbers.
- "Total runs 20th over first innings" = the innings total after 20 overs.
- All the lines in the data are .5 so no pushes. A whole number line landing exactly would be lost on both sides for now, really it should be a push.
- bets_placed.csv repeats fixture/market/selection from its `selection_id`. They all match so I only keep the FK.
- Each racing "fixture" in the data is actually one runner, so results are per runner.

## If this was a real system

SQLite is plenty here. Settling is one transaction per fixture and there are indexes on `bets(selection_id)`, `bets(trader_id, placed_at)` and `selections(fixture_id)`, which cover the two main queries.

With real volumes I'd move to Postgres and settle with one `UPDATE ... WHERE selection_id = $1` per selection instead of looping over bets, keep an append-only history of results (resettlements happen, you want to know who changed what), keep a running P&L per trader instead of recomputing from every bet, and store money as integer pence. Proper results would come from a feed with the operator only confirming. Void/push/dead heat and rule 4 are missing too, and racing should really be modelled as one race with all its runners so one finishing order settles the lot.
