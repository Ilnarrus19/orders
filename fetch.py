"""Refresh the public Russian five-day calendar without touching order data."""
import json
import sys
import time
from datetime import datetime, timedelta, timezone
from pathlib import Path
from urllib.request import urlopen

OUTPUT = Path(__file__).with_name("data.json")
ZONE = timezone(timedelta(hours=5))
DAYS = 91
SOURCE = "https://isdayoff.ru/api/getdata"


def download():
    now = datetime.now(ZONE)
    start = now.date()
    end = start + timedelta(days=DAYS - 1)
    url = f"{SOURCE}?date1={start:%Y%m%d}&date2={end:%Y%m%d}&cc=ru"
    with urlopen(url, timeout=20) as response:
        codes = response.read(1024).decode("ascii").strip()
    if len(codes) != DAYS or set(codes) != {"0", "1"}:
        raise ValueError("Unexpected calendar response")
    return {
        "source": "https://isdayoff.ru/",
        "calendar": "Россия, пятидневная рабочая неделя",
        "updated_at": now.isoformat(timespec="seconds"),
        "days": {
            (start + timedelta(days=i)).isoformat(): "выходной" if code == "1" else "рабочий"
            for i, code in enumerate(codes)
        },
    }


def main():
    for attempt in range(3):
        try:
            result = download()
            break
        except (OSError, ValueError) as error:
            print(f"Calendar unavailable: {error}", file=sys.stderr)
            if attempt == 2:
                print("Previous data.json unchanged", file=sys.stderr)
                return 1
            time.sleep(2 ** attempt)
    temp = OUTPUT.with_suffix(".json.tmp")
    temp.write_text(json.dumps(result, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    temp.replace(OUTPUT)
    print("Calendar updated:", result["updated_at"])
    return 0


if __name__ == "__main__":
    sys.exit(main())
