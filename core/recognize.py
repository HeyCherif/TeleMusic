import asyncio
import json
import sys
import time
from shazamio import Shazam

async def main():
    data = sys.stdin.buffer.read(400000)
    if len(data) < 44 or len(data) > 384044 or data[:4] != b"RIFF" or data[8:12] != b"WAVE":
        raise ValueError("Invalid WAV sample")
    async with Shazam() as shazam:
        result = await asyncio.wait_for(shazam.recognize(data), timeout=22)
    track = result.get("track") or {}
    title, artist = track.get("title"), track.get("subtitle")
    matches = result.get("matches")
    if not isinstance(matches, list) or not matches or not isinstance(title, str) or not isinstance(artist, str) or not title.strip() or not artist.strip():
        return {"status":"no-match"}
    images = track.get("images") or {}
    cover = images.get("coverarthq") or images.get("coverart")
    return {"status":"match","title":title.strip()[:240],"artist":artist.strip()[:240],"provider":"Shazam via ShazamIO","cover":cover if isinstance(cover,str) else None}

try:
    answer = asyncio.run(main())
except Exception as exc:
    answer = {"status":"unavailable","reason":type(exc).__name__}
sys.stdout.write(json.dumps(answer, ensure_ascii=True))
