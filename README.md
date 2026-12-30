# Fed/TGA/RRP Liquidity Indicator

This project builds a daily liquidity indicator from three public data sources:

```text
Net liquidity = Federal Reserve total assets - Treasury General Account - ON RRP
```

All liquidity balances are stored in USD millions. FRED publishes [RRPONTSYD](https://fred.stlouisfed.org/series/RRPONTSYD) in **billions**. Multiply the source observation by 1,000 once at ingestion. For example, 0.725 becomes 725 million. [WALCL](https://fred.stlouisfed.org/series/WALCL) and Treasury DTS already use millions.

**Historical correction, 2026-12-30.** Earlier downloads understated ON RRP by a factor of 1,000 and overstated net liquidity. Replace cached history and RRP files in full. The schema is unchanged.

## Reading the dashboard

The upper chart shows net liquidity in trillions. The lower chart attributes its change since the first visible observation to ΔFed assets, −ΔTGA and −ΔON RRP in billions. Select a range and tap, hover or use the arrow keys to inspect both panels. The summary always compares the latest row with 1, 5 and 20 observations earlier.

Rows use the union of component observation dates after all three series start. Each missing component carries its last observation forward with its original date. Publications and revisions may arrive later. Backtests need separate publication timestamps to avoid look-ahead bias.

Edit `scripts/dashboard.html` and `dashboard.js` for page changes. The updater regenerates `index.html` and embeds the same observations as the CSV. A static SVG is available without JavaScript. Run offline checks with `python3 -m unittest discover -s tests`.

## Outputs

- `data/liquidity_latest.json`: latest snapshot
- `data/liquidity_history.csv`: historical daily series
- `reports/liquidity_latest.md`: readable summary
- `reports/liquidity_chart.svg`: chart source
- `reports/liquidity_chart.svg.png`: optional chart image on macOS
- `index.html`: GitHub Pages dashboard

If the Desktop folder exists, the script also copies daily outputs to:

```text
~/Desktop/repo/YYYY-MM-DD/
```

## Data Sources

- Federal Reserve H.4.1 total assets, via FRED `WALCL`
- Treasury General Account closing balance, via FiscalData Daily Treasury Statement API
- ON RRP, via FRED `RRPONTSYD`

Reference pages:

- https://www.federalreserve.gov/Releases/H41/default.htm
- https://fiscaldata.treasury.gov/datasets/daily-treasury-statement/
- https://www.newyorkfed.org/markets/desk-operations/reverse-repo

## Usage

Run:

```bash
python3 scripts/update_liquidity.py
```

Optional market comparison work is present in the script but disabled by default to reduce external requests:

```bash
LIQUIDITY_WITH_MARKETS=1 python3 scripts/update_liquidity.py
```

## GitHub Actions and Pages

The repository includes `.github/workflows/update-liquidity.yml`, which runs every day at `23:00 UTC` (`07:00 Asia/Shanghai`) and commits refreshed outputs back to the repository.

To publish the dashboard:

1. Open repository settings on GitHub.
2. Go to **Pages**.
3. Set **Source** to **Deploy from a branch**.
4. Select branch `main` and folder `/ (root)`.
5. Save.

After GitHub Pages is enabled, the dashboard should be available at:

```text
https://fredpipi.github.io/fed-tga-rrp-liquidity/
```

## Notes

This indicator is a liquidity lens, not a trading signal by itself. It is useful for tracking the market's background funding conditions and whether liquidity is expanding, flat, or contracting.
