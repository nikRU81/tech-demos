"""Generate the synthetic PDFs and the pdfctx corpus index."""

from __future__ import annotations

import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent
APP = ROOT.parent
DOCS = APP / "public" / "docs"


def ensure_deps() -> None:
    try:
        import pdfctx  # noqa: F401
        import reportlab  # noqa: F401
        import pypdfium2  # noqa: F401
    except ImportError:
        subprocess.check_call([sys.executable, "-m", "pip", "install", "-r", str(ROOT / "requirements.txt")])


def main() -> None:
    ensure_deps()
    sys.path.insert(0, str(ROOT))
    from generate_pdfs import generate
    from index_pdfctx import main as index_main

    DOCS.mkdir(parents=True, exist_ok=True)
    files = generate(DOCS)
    for path in files:
        print(f"pdf {path.name} {path.stat().st_size} bytes")
    index_main()


if __name__ == "__main__":
    main()
