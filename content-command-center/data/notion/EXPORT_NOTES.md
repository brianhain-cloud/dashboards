# Content Command Center export (Nov 29 2026, read-only from Notion)
Rebuild: python3 build.py (reads raw/*.json = untouched Notion SQL rows).
posts: reach_impressions = Notion "Impressions"; reach = Notion "Reach"; reposts = Notion "Shares" (empty in Notion).
Dates are UTC ISO-8601 (Z). Lists are "; "-joined in CSV, arrays in JSON. repurposed is a checkbox (true/false).
22 draft_text values end with "… (full text in page)": that is the stored property; the full text lives in the page body.
Formula columns (Score, Signal, Eng. rate %, Above median, Day, Month, Days since posted/touched, This month, Stale, Repurpose ready) are not exposed by the Notion API and are not exported; recompute in the app.
