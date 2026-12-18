"""Rebuild a .NET single-file bundle with some entries replaced.
Usage: python -I rebundle.py <orig.exe> <out.exe> <bundle/path>=<local file> [...]
Entries not mentioned are copied byte for byte (compressed blobs included).
"""
import struct, sys, zlib

orig, out = sys.argv[1], sys.argv[2]
repl = {}
for a in sys.argv[3:]:
    k, v = a.split("=", 1)
    repl[k] = v

data = open(orig, "rb").read()
SIG = bytes([0x8b,0x12,0x02,0xb9,0x6a,0x61,0x20,0x38,0x72,0x7b,0x93,0x02,0x14,0xd7,0xa0,0x32,0x13,0xf5,0xb9,0xe6,0xef,0xae,0x33,0x18,0xee,0x3b,0x2d,0xce,0x24,0xb3,0x6a,0xae])
pos = data.rfind(SIG)
hdr_off = struct.unpack_from("<q", data, pos - 8)[0]


def read_str(p):
    n = shift = 0
    while True:
        b = data[p]; p += 1
        n |= (b & 0x7F) << shift
        if not b & 0x80:
            break
        shift += 7
    return data[p:p + n].decode("utf-8"), p + n


def write_str(s):
    raw = s.encode("utf-8")
    n = len(raw)
    prefix = bytearray()
    while True:
        b = n & 0x7F
        n >>= 7
        if n:
            prefix.append(b | 0x80)
        else:
            prefix.append(b)
            break
    return bytes(prefix) + raw


p = hdr_off
major, minor, count = struct.unpack_from("<III", data, p); p += 12
bundle_id, p = read_str(p)
assert major >= 6, "unsupported bundle version"
dep_off, dep_size, rc_off, rc_size, flags = struct.unpack_from("<qqqqQ", data, p); p += 40
entries = []  # [path, offset, size, csize, type]
for _ in range(count):
    o, s, c = struct.unpack_from("<qqq", data, p); p += 24
    t = data[p]; p += 1
    path, p = read_str(p)
    entries.append([path, o, s, c, t])

host_end = min(e[1] for e in entries)
missing = set(repl) - {e[0] for e in entries}
assert not missing, f"not in bundle: {missing}"

body = bytearray()
new_entries = []
for path, o, s, c, t in sorted(entries, key=lambda e: e[1]):
    blob = data[o:o + (c or s)]
    size, csize = s, c
    if path in repl:
        raw = open(repl[path], "rb").read()
        size = len(raw)
        if c:  # keep the original storage mode
            co = zlib.compressobj(9, zlib.DEFLATED, -15)
            blob = co.compress(raw) + co.flush()
            csize = len(blob)
        else:
            blob, csize = raw, 0
        print(f"replaced {path}: {s} -> {size} bytes ({'deflate ' + str(csize) if csize else 'stored'})")
    new_off = host_end + len(body)
    body += blob
    new_entries.append([path, new_off, size, csize, t])

by_path = {e[0]: e for e in new_entries}
order = [by_path[e[0]] for e in entries]  # keep header order
new_hdr_off = host_end + len(body)
deps = next(e for e in order if e[4] == 3)   # DepsJson
rc = next(e for e in order if e[4] == 4)     # RuntimeConfigJson

hdr = bytearray()
hdr += struct.pack("<III", major, minor, count) + write_str(bundle_id)
hdr += struct.pack("<qqqqQ", deps[1], deps[2], rc[1], rc[2], flags)
for path, o, s, c, t in order:
    hdr += struct.pack("<qqq", o, s, c) + bytes([t]) + write_str(path)

host = bytearray(data[:host_end])
struct.pack_into("<q", host, pos - 8, new_hdr_off)
with open(out, "wb") as f:
    f.write(host); f.write(body); f.write(hdr)
print(f"wrote {out}: {host_end + len(body) + len(hdr)} bytes, {count} entries, header at {new_hdr_off}")
