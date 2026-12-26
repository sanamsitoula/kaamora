"""Print failed tests from a JUnit file as GitHub Actions annotations."""

import sys
import xml.etree.ElementTree as ET

MAX_LENGTH = 1500


def escape(text):
    return text.replace("%", "%25").replace("\r", "%0D").replace("\n", "%0A")


def main(path):
    for case in ET.parse(path).iter("testcase"):  # noqa: S314 - written by our own test run
        for kind in ("failure", "error"):
            for problem in case.findall(kind):
                name = f"{case.get('classname')}.{case.get('name')}"
                detail = (problem.text or problem.get("message") or "")[-MAX_LENGTH:]
                print(f"::error title=Test failed::{escape(name)}%0A{escape(detail)}")


if __name__ == "__main__":
    main(sys.argv[1])
