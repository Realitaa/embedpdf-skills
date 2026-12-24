#!/bin/sh
# Fetches the PDFs the tests use, and installs both versions of EmbedPDF.
set -e
cd "$(dirname "$0")"
mkdir -p public v2/fixtures
for name in report welcome; do curl -fsS "https://www.embedpdf.com/pdfs/$name.pdf" -o "public/$name.pdf"; done
python3 -c "
from pypdf import PdfWriter
writer = PdfWriter(clone_from='public/welcome.pdf')
writer.encrypt('secret', algorithm='AES-256')
writer.write('public/locked.pdf')
writer = PdfWriter()
for _ in range(100): writer.append('public/report.pdf')
writer.write('public/long.pdf')"
npm ci
(cd angular && npm ci)
(cd v2 && npm ci --legacy-peer-deps)
cp v2/node_modules/@embedpdf/pdfium/dist/pdfium.wasm public/
