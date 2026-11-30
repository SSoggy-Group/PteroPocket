#!/usr/bin/env python3
"""Generate Pteropocket PNG icons (pure stdlib, supersampled)."""
import zlib, struct, math, os

OUT = os.path.dirname(os.path.abspath(__file__))

def write_png(path, w, h, px):
    def chunk(t, d):
        return struct.pack('>I', len(d)) + t + d + struct.pack('>I', zlib.crc32(t + d) & 0xffffffff)
    raw = b''.join(b'\x00' + bytes(px[y*w*4:(y+1)*w*4]) for y in range(h))
    png = (b'\x89PNG\r\n\x1a\n'
           + chunk(b'IHDR', struct.pack('>IIBBBBB', w, h, 8, 6, 0, 0, 0))
           + chunk(b'IDAT', zlib.compress(raw, 9))
           + chunk(b'IEND', b''))
    with open(path, 'wb') as f:
        f.write(png)

def lerp(a, b, t):
    return tuple(int(round(a[i] + (b[i] - a[i]) * t)) for i in range(3))

# brand gradient: blue -> cyan (hydrodactyl-ish)
C1 = (0x5b, 0x8c, 0xff)
C2 = (0x22, 0xd3, 0xee)
BG = (0x0b, 0x11, 0x1d)
DROP = (0xea, 0xf6, 0xff)

def droplet_inside(x, y, cx, cy, r, apex_y):
    # bulb: circle centered (cx, cy) radius r, only y >= cy region used with triangle above
    if (x - cx) ** 2 + (y - cy) ** 2 <= r * r and y >= cy - r * 0.15:
        # still need to be below the triangle's slopes if above cy
        if y < cy:
            t = (cy - y) / max(cy - apex_y, 1e-6)
            if abs(x - cx) <= r * t:
                return True
            return False
        return True
    if y < cy:
        t = (cy - y) / max(cy - apex_y, 1e-6)
        if abs(x - cx) <= r * t and y >= apex_y:
            return True
    return False

def render(size, maskable=False, path='icon.png'):
    S = 3  # supersample
    W = size * S
    px = bytearray(W * W * 4)
    radius = (0.0 if maskable else 0.22) * W          # rounded corner radius
    corner = radius
    # droplet params (fraction of canvas)
    cx = W / 2
    r = W * (0.30 if maskable else 0.335)
    cy = W * 0.60
    apex = W * (0.13 if maskable else 0.115)
    for y in range(W):
        for x in range(W):
            # rounded-rect mask
            inside = True
            if radius > 0:
                for ccx, ccy in ((corner, corner), (W - corner, corner), (corner, W - corner), (W - corner, W - corner)):
                    in_corner_zone = ((x < corner and y < corner) or (x > W - corner and y < corner)
                                      or (x < corner and y > W - corner) or (x > W - corner and y > W - corner))
                    if in_corner_zone and (x - ccx) ** 2 + (y - ccy) ** 2 > corner * corner:
                        inside = False
                        break
            if not inside:
                continue
            # background: diagonal gradient + subtle vertical darkening
            t = (x + y) / (2 * W)
            bg = lerp(C1, C2, t)
            # darken toward bottom for depth
            shade = 1.0 - 0.35 * (y / W)
            bg = tuple(int(c * shade) for c in bg)
            if not maskable:
                bg = lerp(BG, bg, 0.0)  # bg base is dark; blend gradient over it
                bg = lerp(BG, lerp(C1, C2, t), 0.16)
                bg = tuple(int(c * (1.0 - 0.25 * (y / W))) for c in bg)
            col = bg
            if droplet_inside(x, y, cx, cy, r, apex):
                # slight vertical gradient on droplet
                col = lerp((255, 255, 255), DROP, 0.5 + 0.5 * (y / W))
            i = (y * W + x) * 4
            px[i:i+4] = bytes((col[0], col[1], col[2], 255))
    # downsample
    out = bytearray(size * size * 4)
    for y in range(size):
        for x in range(size):
            r = g = b = a = 0
            for sy in range(S):
                for sx in range(S):
                    i = ((y * S + sy) * W + (x * S + sx)) * 4
                    r += px[i]; g += px[i+1]; b += px[i+2]; a += px[i+3]
            n = S * S
            o = (y * size + x) * 4
            out[o:o+4] = bytes((r // n, g // n, b // n, a // n))
    write_png(path, size, size, out)
    print('wrote', path)

render(192, path=os.path.join(OUT, 'icon-192.png'))
render(512, path=os.path.join(OUT, 'icon-512.png'))
render(512, maskable=True, path=os.path.join(OUT, 'icon-maskable-512.png'))
render(180, path=os.path.join(OUT, 'apple-touch-icon-180.png'))
