# -*- coding: utf-8 -*-
"""水印识别器：在一份文本/网页/压缩包里找"HuanXiangShiDai"的不可见署名。

用法：
    python find_watermark.py <文件或目录> [...]

能识别的层：
  1. 零宽字符水印（复制粘贴会带走，最有用）
  2. HTML 注释 / meta 标签里的明文署名
  3. ZIP 包注释（测试包 EOCD）
  4. 图片 EXIF Artist / Copyright
"""
import os
import re
import sys

START = "\u2063\u2060"
END = "\u2060\u2063"
PAT = re.compile(re.escape(START) + "([\u200b\u200c]+)" + re.escape(END))
ZW_CHARS = "\u200b\u200c\u2060\u2063\ufeff"


def decode_bits(bits: str) -> str:
    data = bytearray()
    for i in range(0, len(bits) - 7, 8):
        byte = 0
        for ch in bits[i:i + 8]:
            byte = (byte << 1) | (1 if ch == "\u200c" else 0)
        data.append(byte)
    try:
        return data.decode("utf-8")
    except UnicodeDecodeError:
        return repr(bytes(data))


def scan_text(text):
    msgs = []
    for m in PAT.finditer(text):
        msgs.append(decode_bits(m.group(1)))
    return msgs


def scan_file(path):
    hits = []
    ext = os.path.splitext(path)[1].lower()
    try:
        raw = open(path, "rb").read()
    except Exception as e:
        return [("读取失败", str(e))]

    text = raw.decode("utf-8", "ignore")
    msgs = scan_text(text)
    if msgs:
        uniq = {}
        for m in msgs:
            uniq[m] = uniq.get(m, 0) + 1
        for m, c in uniq.items():
            hits.append(("零宽水印 ×%d" % c, m))

    for kw in ("HuanXiangShiDai", "PAI-SEC-2026-11"):
        if kw in text:
            hits.append(("明文字样", kw))

    if ext == ".zip":
        try:
            import zipfile
            c = zipfile.ZipFile(path).comment
            if c:
                hits.append(("ZIP 注释", c.decode("utf-8", "ignore")))
        except Exception:
            pass

    if ext in (".png", ".jpg", ".jpeg"):
        try:
            from PIL import Image
            ex = Image.open(path).getexif()
            for tag, name in ((0x013B, "Artist"), (0x8298, "Copyright"), (0x010E, "ImageDescription")):
                if ex.get(tag):
                    hits.append(("EXIF " + name, str(ex.get(tag))))
        except Exception:
            pass

    return hits


def main(paths):
    total = 0
    for p in paths:
        files = []
        if os.path.isdir(p):
            for root, _, names in os.walk(p):
                files += [os.path.join(root, n) for n in names]
        else:
            files = [p]
        for f in files:
            hits = scan_file(f)
            if not hits:
                continue
            total += len(hits)
            print("\n== %s" % f)
            for kind, val in hits:
                print("   [%s] %s" % (kind, val[:120]))
    print()
    if total:
        print("结论：找到 %d 处署名痕迹。若这些文字出现在别人的文章/项目里，"
              "说明内容源自 HuanXiangShiDai（GitHub）。" % total)
    else:
        print("结论：没有找到水印。可能被清洗过（比如去掉了零宽字符），"
              "也可能是你给的文件不是原件。")


if __name__ == "__main__":
    if len(sys.argv) < 2:
        print(__doc__)
        sys.exit(1)
    main(sys.argv[1:])
