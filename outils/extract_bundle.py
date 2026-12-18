"""Extract files from a .NET single-file bundle (apphost).
Usage: python -I extract_bundle.py <exe> <outdir>
"""
import hashlib, os, struct, sys, zlib

exe, out = sys.argv[1], sys.argv[2]
data = open(exe, "rb").read()
sig = bytes([0x8b,0x12,0x02,0xb9,0x6a,0x61,0x20,0x38,0x72,0x7b,0x93,0x02,0x14,0xd7,0xa0,0x32,0x13,0xf5,0xb9,0xe6,0xef,0xae,0x33,0x18,0xee,0x3b,0x2d,0xce,0x24,0xb3,0x6a,0xae])
pos = data.rfind(sig)
if pos < 8:
    sys.exit("bundle signature not found")
hdr_off = struct.unpack_from("<q", data, pos - 8)[0]
print("signature at", pos, "header offset", hdr_off)

p = hdr_off
major, minor, count = struct.unpack_from("<III", data, p); p += 12


def read_str(p):
    # 7-bit encoded length prefix
    n = shift = 0
    while True:
        b = data[p]; p += 1
        n |= (b & 0x7F) << shift
        if not b & 0x80:
            break
        shift += 7
    return data[p:p + n].decode("utf-8"), p + n


bundle_id, p = read_str(p)
print("bundle version", major, minor, "files", count, "id", bundle_id)
if major >= 2:
    deps_off, deps_size, rc_off, rc_size, flags = struct.unpack_from("<qqqqQ", data, p); p += 40

entries = []
for _ in range(count):
    off, size = struct.unpack_from("<qq", data, p); p += 16
    csize = 0
    if major >= 6:
        csize = struct.unpack_from("<q", data, p)[0]; p += 8
    ftype = data[p]; p += 1
    path, p = read_str(p)
    entries.append((path, off, size, csize, ftype))

os.makedirs(out, exist_ok=True)
for path, off, size, csize, ftype in entries:
    raw = data[off:off + (csize if csize else size)]
    if csize:
        raw = zlib.decompress(raw, -15)
    dest = os.path.join(out, path.replace("/", os.sep))
    os.makedirs(os.path.dirname(dest), exist_ok=True)
    with open(dest, "wb") as f:
        f.write(raw)
    if not path.startswith(("System.", "Microsoft.")) or "Vigie" in path or "WebView2" in path:
        print(f"{path:60} type={ftype} size={size} compressed={csize}")
print("extracted", len(entries), "files to", out)
