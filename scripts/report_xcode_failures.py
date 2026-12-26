"""Print errors from an xcodebuild log as GitHub Actions annotations."""

import re
import sys
from pathlib import Path

PROBLEM = re.compile(r"error:|\*\* .+ FAILED \*\*|Testing failed|✘")
LINES_PER_ANNOTATION = 12
MAX_ANNOTATIONS = 9  # GitHub shows at most ten per step.


def escape(text):
    return text.replace("%", "%25").replace("\r", "%0D").replace("\n", "%0A")


def main(path):
    log = Path(path).read_text(encoding="utf-8", errors="replace")
    found = [line.strip() for line in log.splitlines() if PROBLEM.search(line)]
    lines = [re.sub(r"^/\S*?/ios/", "ios/", line) for line in dict.fromkeys(found)]
    if not lines:
        lines = log.splitlines()[-40:]
    chunks = [
        lines[i : i + LINES_PER_ANNOTATION] for i in range(0, len(lines), LINES_PER_ANNOTATION)
    ]
    for chunk in chunks[:MAX_ANNOTATIONS]:
        print(f"::error title=Xcode::{escape(chr(10).join(chunk))}")


if __name__ == "__main__":
    main(sys.argv[1])
