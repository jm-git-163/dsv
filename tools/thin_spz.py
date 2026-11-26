import gzip, struct, sys, numpy as np
src, dst, keep = sys.argv[1], sys.argv[2], int(sys.argv[3])
raw = gzip.open(src).read()
magic, ver, n, sh, fb, flags, res = struct.unpack('<IIIBBBB', raw[:16])
assert ver == 2 and sh == 0, (ver, sh)
o = 16
pos = np.frombuffer(raw, np.uint8, n*9, o).reshape(n, 9); o += n*9
alp = np.frombuffer(raw, np.uint8, n, o); o += n
col = np.frombuffer(raw, np.uint8, n*3, o).reshape(n, 3); o += n*3
sca = np.frombuffer(raw, np.uint8, n*3, o).reshape(n, 3); o += n*3
rot = np.frombuffer(raw, np.uint8, n*3, o).reshape(n, 3); o += n*3
assert o == len(raw), (o, len(raw))
# importance: opacity * surface size  (scale stored as (log(s)+10)*16)
logs = sca.astype(np.float32)/16 - 10
imp = (alp.astype(np.float32)/255) * np.exp(logs.sum(1) * 2/3)
# positions -> world (for stats)
p = pos.reshape(n,3,3).astype(np.int32); v = p[...,0] | (p[...,1]<<8) | (p[...,2]<<16); v = np.where(v & 0x800000, v - (1<<24), v)
xyz = v.astype(np.float32) / (1 << fb)
print("points", n, "bounds", np.percentile(xyz, [1, 50, 99], axis=0).round(2).tolist())
idx = np.sort(np.argsort(-imp)[:keep])
m = len(idx)
out = struct.pack('<IIIBBBB', magic, 2, m, 0, fb, flags, 0) + pos[idx].tobytes() + alp[idx].tobytes() + col[idx].tobytes() + sca[idx].tobytes() + rot[idx].tobytes()
with gzip.open(dst, 'wb', compresslevel=9) as f: f.write(out)
import os; print("kept", m, "size MB", round(os.path.getsize(dst)/1e6, 1))
