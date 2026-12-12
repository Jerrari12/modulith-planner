"""Decode the QR codes js/rules/qr.js made, with OpenCV, and compare each with the text it was given.

usage: python tools/qr-decode-check.py <codes.json> [--scale N]
codes.json: [{"text": ..., "size": n, "modules": [0/1 * n*n], "version": v, "ecc": "M"}, ...] (tools/qr-decode-check.mjs writes it)
Prints one line per code that did not decode to its text, then a summary. Exit 1 if any failed.
"""
import json, sys
import numpy as np
import cv2

def render(code, scale, border=4):
    n = code["size"]
    m = np.array(code["modules"], dtype=np.uint8).reshape(n, n)
    img = np.full(((n + 2 * border) * scale,) * 2, 255, np.uint8)
    for y in range(n):
        for x in range(n):
            if m[y, x]:
                img[(y + border) * scale:(y + border + 1) * scale, (x + border) * scale:(x + border + 1) * scale] = 0
    return img

def main():
    path = sys.argv[1]
    scale = int(sys.argv[sys.argv.index("--scale") + 1]) if "--scale" in sys.argv else 4
    codes = json.load(open(path, encoding="utf-8"))
    det = cv2.QRCodeDetector()
    bad = 0
    for c in codes:
        img = render(c, scale)
        text, _, _ = det.detectAndDecode(img)
        if text != c["text"]:
            bad += 1
            print(f"FAIL v{c['version']} {c['ecc']} len {len(c['text'])}: got {text[:40]!r}")
    print(f"{len(codes) - bad} of {len(codes)} decoded to their text")
    sys.exit(1 if bad else 0)

main()
