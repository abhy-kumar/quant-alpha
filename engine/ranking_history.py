"""Immutable daily model snapshots for genuine forward validation."""
import json
import math
from datetime import datetime, timezone
from engine.ranking import MODEL_VERSION, WEIGHTS


def clean(value):
    if isinstance(value, dict):
        return {str(k): clean(v) for k, v in value.items()}
    if isinstance(value, (tuple, list)):
        return [clean(v) for v in value]
    if isinstance(value, float) and not math.isfinite(value):
        return None
    return value


def resolve_model_version(database, preferred=None):
    """Return preferred when explicitly set; otherwise MODEL_VERSION if recorded, else the latest single version."""
    from pathlib import Path
    import sqlite3
    if preferred is not None:
        return preferred
    with sqlite3.connect(Path(database).resolve().as_uri() + '?mode=ro', uri=True) as conn:
        exists = conn.execute("SELECT 1 FROM sqlite_master WHERE type='table' AND name='ranking_history'").fetchone()
        if not exists:
            return MODEL_VERSION
        if conn.execute('SELECT 1 FROM ranking_history WHERE Model_Version=? LIMIT 1', (MODEL_VERSION,)).fetchone():
            return MODEL_VERSION
        row = conn.execute('SELECT Model_Version FROM ranking_history ORDER BY Scan_Date DESC LIMIT 1').fetchone()
        return row[0] if row else MODEL_VERSION


def store_ranking_history(rows, scan_date):
    from data_pipeline.data_pipeline import _get_conn
    with _get_conn() as conn:
        conn.execute('''CREATE TABLE IF NOT EXISTS ranking_history (
            Model_Version TEXT NOT NULL, Scan_Date TEXT NOT NULL, Ticker TEXT NOT NULL,
            Recorded_At TEXT NOT NULL, Price_Date TEXT, Payload TEXT NOT NULL,
            PRIMARY KEY (Model_Version, Scan_Date, Ticker))''')
        stamp = datetime.now(timezone.utc).isoformat()
        records = [(MODEL_VERSION, scan_date, row['Ticker'], stamp, row.get('Ranking_Price_Date'),
                    json.dumps(clean({'weights': WEIGHTS, 'row': row}), allow_nan=False))
                   for row in rows if row.get('Ranking_Version') == MODEL_VERSION]
        conn.executemany('INSERT OR IGNORE INTO ranking_history VALUES (?,?,?,?,?,?)', records)
