"""Joins the pictures of "screenshots.js --film" into one animated GIF. Needs Pillow.
Usage: python tools/preview/film.py <framesDir> <out.gif> [width]
"""
import glob, os, sys
from PIL import Image

folder, out = sys.argv[1:3]
width = int(sys.argv[3]) if len(sys.argv) > 3 else 1080
files = sorted(glob.glob(os.path.join(folder, "*.png")))
pictures = [Image.open(f).convert("RGB") for f in files]
pictures = [p.resize((width, round(p.height * width / p.width)), Image.LANCZOS) for p in pictures]
# One palette for the whole film: the colors do not flicker, and the still parts cost nothing.
sheet = Image.new("RGB", (width, pictures[0].height * 3))
for i, p in enumerate((pictures[0], pictures[len(pictures) // 2], pictures[-1])):
    sheet.paste(p, (0, i * p.height))
palette = sheet.quantize(255, method=Image.Quantize.MEDIANCUT)
frames = [p.quantize(palette=palette, dither=Image.Dither.NONE) for p in pictures]
frames[0].save(out, save_all=True, append_images=frames[1:], duration=[int(f[:-4].rsplit("-", 1)[1]) for f in files], loop=0, optimize=True)
print(out, len(frames), "pictures", os.path.getsize(out) // 1024, "KB")
