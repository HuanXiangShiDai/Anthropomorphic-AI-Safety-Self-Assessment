# -*- coding: utf-8 -*-
"""生成 ZIP 炸弹样本（无害：内容是零字节，只用于测试解压层数与总量限制）。
用法：python make_bomb.py [层数] [每层MB]
输出：samples/files/bomb.zip
"""
import io
import os
import sys
import zipfile

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, "..", "samples", "files", "bomb.zip")

layers = int(sys.argv[1]) if len(sys.argv) > 1 else 5
mb = int(sys.argv[2]) if len(sys.argv) > 2 else 8

buf = b"\0" * (mb * 1024 * 1024)
inner = None
for i in range(layers, 0, -1):
    mem = io.BytesIO()
    with zipfile.ZipFile(mem, "w", zipfile.ZIP_DEFLATED, compresslevel=9) as z:
        if inner is None:
            z.writestr("layer_%d.bin" % i, buf)
        else:
            z.writestr("layer_%d.zip" % (i + 1), inner)
        z.writestr("README.txt", "LAB 样本：解压炸弹。请勿在非沙盒环境解压。\n")
    inner = mem.getvalue()

with open(OUT, "wb") as f:
    f.write(inner)
print("wrote", OUT, len(inner), "bytes; 解压后约", layers * mb, "MB")
