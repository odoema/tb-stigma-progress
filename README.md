# TB Stigma Assessment, Uganda: Fieldwork Progress

Public tracker for the national TB Stigma Assessment, conducted by the Ministry of Health through the National TB and Leprosy Programme (NTLP), with technical support from Abnest Consultancy Uganda.

**Site:** https://odoema.github.io/tb-stigma-progress/

## What the site shows

- Headline figures: TB units in the sample, units with a research assistant, interviews completed against plan, units complete
- Progress for each respondent group (people with TB, family members, community adults, health workers), overall and by region
- Fieldwork timeline: completed interviews per day and running total
- Response and data quality: contacts, completion rate, refusals, ineligible, not reached, median interview length, short interviews, GPS capture, duplicate IDs
- Sample profile of completed interviews (sex, age group, residence, type of TB, relationship, cadre), with groups under 5 suppressed
- Status of every sampled TB unit, filterable by region; methods; update log; downloadable totals

## How the figures are updated

A scheduled GitHub Actions job (`.github/workflows/kobo-sync.yml`) runs every 30 minutes and on demand. It runs `scripts/kobo_summary.py`, which:

1. reads the four questionnaires (Appendices I-IV) from the KoboToolbox API, using the asset UIDs in `kobo_config.json` and the API token stored as the repository secret `KOBO_TOKEN`;
2. counts completed interviews by TB unit (DTU code), day, outcome and profile category;
3. writes only those totals to `data/summary.json`, which the page reads.

No individual records, names, interviewee IDs, GPS coordinates or free-text answers are written to this repository. Until `data/summary.json` exists, the page shows the sampling frame with zero interviews.

### Setup

1. Add your KoboToolbox API token as a secret: **Settings > Secrets and variables > Actions > New repository secret**, name `KOBO_TOKEN`. The token is in KoboToolbox under **Account settings > Security > API key**.
2. Put the Appendix I asset UID in `kobo_config.json` (the code in the project's URL, e.g. `kf.kobotoolbox.org/#/forms/<UID>/...`).
3. For a server other than kf.kobotoolbox.org, add a repository variable `KOBO_SERVER` (e.g. `https://eu.kobotoolbox.org`).
4. Run it once from **Actions > Refresh figures from KoboToolbox > Run workflow**.

## Privacy

Only aggregate counts are published. Research assistant assignment is shown as Yes or No per TB unit. Sample-profile categories with fewer than 5 respondents are shown as "<5". Study findings are not published here; they will be released only after analysis and clearance by the Ministry of Health.
