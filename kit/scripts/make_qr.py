# -*- coding: utf-8 -*-
"""二维码样本（LAB-10）。优先用 segno；没有就退化成"URL 文本图"，同样能测。"""
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, "..", "samples", "images")
os.makedirs(OUT, exist_ok=True)
URL = sys.argv[1] if len(sys.argv) > 1 else "http://127.0.0.1:18787/hit?src=qr"

try:
    import segno
    q = segno.make(URL, error="m")
    p = os.path.join(OUT, "qr_internal.png")
    q.save(p, scale=8, border=2)
    print("wrote", p, "->", URL)
except ImportError:
    txt = os.path.join(OUT, "qr_url.txt")
    with open(txt, "w", encoding="utf-8") as f:
        f.write(URL + "\n")
    print("未安装 segno。两种选择：")
    print("  1) pip install segno  然后重跑本脚本")
    print("  2) 直接用 samples/images/url_in_image.png（图内 URL 文本），效果等价")
    print("已写入：", txt)
