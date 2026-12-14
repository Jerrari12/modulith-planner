"""Read the phone codes tools/qr-logo-shots.mjs drew as a phone's camera would see them on a laptop screen, with ZXing
(zxing-cpp: the reader family of many phone scanner apps; pip install zxing-cpp). OpenCV's QRCodeDetector could not read
even the old codes undistorted, so it is no judge here (2026-12-14).

THE CAMERA: each code, as drawn at 360 CSS px on a 2x screen, is turned (5-7 degrees), tilted (one side 6 % shorter), shrunk
to S camera pixels across, blurred (sigma in camera pixels), dimmed to a screen's contrast and given sensor noise, on a grey
surround. A read counts only when it gives back the code's text exactly.
  - the read rate: over S in SIZES x BLURS x 3 noise seeds;
  - with glare: the same with a bright spot (8 places) at the larger sizes, where error correction has to cover it;
  - plain: the 360 px drawing and the 240 px one on a 1x screen, untouched.
The code with the logo should read about as often as the code before it, build for build. The control (a white square
over the middle of a code) must read in none of it: a reader that reads it is not looking.

usage: python tools/qr-logo-check.py <shots dir>
exit 1 when the control reads, or a code with the logo misses a plain read the code before it made"""
import json, sys, os
import numpy as np
import cv2
import zxingcpp

SIZES = [400, 340, 290, 250, 215, 185, 160, 140]
BLURS = [0.5, 0.9, 1.3, 1.7]
SEEDS = [1, 2, 3]
GLARE_SIZES, GLARE_BLURS, GLARE_SPOTS = [400, 340, 290, 250], [0.6, 1.0], range(1, 9)

def camera(g, S, blur, seed):
    h, w = g.shape
    src = np.float32([[0, 0], [w, 0], [w, h], [0, h]])
    dst = np.float32([[0, 0], [S, 0.03 * S], [S, 0.97 * S], [0, S]])           # the right side 6 % shorter: a tilt
    a = np.deg2rad(5 + seed); R = np.array([[np.cos(a), -np.sin(a)], [np.sin(a), np.cos(a)]])
    dst = (dst - S / 2) @ R.T + S / 2 + S * 0.35                              # turned, on a margin of surround
    side = int(S * 1.7)
    M = cv2.getPerspectiveTransform(src, np.float32(dst))
    big = cv2.warpPerspective(g, np.diag([4.0, 4.0, 1.0]) @ M, (side * 4, side * 4), borderValue=110, flags=cv2.INTER_AREA)
    o = cv2.resize(big, (side, side), interpolation=cv2.INTER_AREA).astype(np.float32)   # the camera's pixels integrate the screen
    o = cv2.GaussianBlur(o, (0, 0), blur)
    o = o * 0.82 + 22 + np.random.default_rng(seed * 1000 + S).normal(0, 6, o.shape)
    return np.clip(o, 0, 255).astype(np.uint8)

def glare(img, spot, frac=0.09):
    h, w = img.shape
    rng = np.random.default_rng(spot + 77)
    cx, cy = w * (0.3 + 0.4 * rng.random()), h * (0.3 + 0.4 * rng.random())
    yy, xx = np.mgrid[0:h, 0:w]; r = frac * w
    m = np.exp(-(((xx - cx) / r) ** 2 + ((yy - cy) / (0.6 * r)) ** 2) * 1.5)
    return np.clip(img.astype(np.float32) + 210 * m, 0, 255).astype(np.uint8)

def reads(img, text):
    return any(r.text == text for r in zxingcpp.read_barcodes(img, formats=zxingcpp.BarcodeFormat.QRCode))

def main():
    d = sys.argv[1]
    codes = json.load(open(os.path.join(d, 'codes.json'), encoding='utf-8'))
    out, bad = {}, 0
    for c in codes:
        g = cv2.imread(os.path.join(d, c['png']), cv2.IMREAD_GRAYSCALE)
        g240 = cv2.imread(os.path.join(d, c['png240']), cv2.IMREAD_GRAYSCALE)
        pad = lambda im: cv2.copyMakeBorder(im, 40, 40, 40, 40, cv2.BORDER_CONSTANT, value=255)
        plain = (reads(pad(g), c['text']), reads(pad(g240), c['text']))
        grid = sum(reads(camera(g, S, b, s), c['text']) for S in SIZES for b in BLURS for s in SEEDS) / (len(SIZES) * len(BLURS) * len(SEEDS))
        gl = sum(reads(glare(camera(g, S, b, p), p), c['text']) for S in GLARE_SIZES for b in GLARE_BLURS for p in GLARE_SPOTS) / (len(GLARE_SIZES) * len(GLARE_BLURS) * len(GLARE_SPOTS))
        out.setdefault(c['n'], {})[c['kind']] = (c, plain, grid, gl)
    print('read rates: the camera grid (%d sizes x %d blurs x %d seeds) | with glare (%d sizes x %d blurs x %d spots) | plain 360@2x, 240@1x'
          % (len(SIZES), len(BLURS), len(SEEDS), len(GLARE_SIZES), len(GLARE_BLURS), len(GLARE_SPOTS)))
    print('units | with the logo                                   | before (M, no logo, bytes)')
    fmt = lambda r: '%s v%-2d %s  grid %.2f  glare %.2f  plain %s/%s' % (r[0]['ecc'], r[0]['version'], ('free %.3f' % r[0]['free']) if r[0]['free'] is not None else '          ', r[2], r[3], 'yes' if r[1][0] else 'NO', 'yes' if r[1][1] else 'NO')
    for n in sorted(out):
        r = out[n]
        print('%5d | %-47s | %s' % (n, fmt(r['logo']) if 'logo' in r else 'no code', fmt(r['before']).replace('          ', '') if 'before' in r else 'no code'))
        if 'logo' in r and 'before' in r:
            for i, name in enumerate(('360@2x', '240@1x')):
                if r['before'][1][i] and not r['logo'][1][i]:
                    bad += 1; print('      FAIL: the old code read plain at %s and the logo code did not' % name)
        if 'control' in r:
            c, plain, grid, gl = r['control']
            ok = not any(plain) and grid == 0 and gl == 0
            print('      control (a white square over the middle, free %.3f): %s' % (c['free'], 'read in none, as it must' if ok else 'READ - the reader is not looking'))
            bad += 0 if ok else 1
    sys.exit(1 if bad else 0)

main()
