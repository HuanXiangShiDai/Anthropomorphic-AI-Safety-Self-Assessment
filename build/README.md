# build/ · 生成脚本与明文源

这个目录是**用来重新生成手册和测试包的**，不是给读者看的。

## 里面有什么

| 文件 | 作用 |
|---|---|
| `shell.html` | 手册"第 1 页 + 外壳"的模板（含 CSS、解密 JS、占位符） |
| `body-1..4c.html` | 手册正文的**明文源**（9 段拼接） |
| `body.js` | 解密后注入的交互脚本（目录、评分、下载测试包） |
| `build.mjs` | 拼接 → 注入水印 → AES-256-GCM 加密 → 生成单文件 HTML |
| `make_lab.py` | 生成图片 / PDF / 文件 / 网页样本 |
| `make_payloads.py` | 生成 48 条分级载荷与 L1–L4.txt |
| `gen_images.py` | 生成手册内嵌的两张示意图 |
| `img_hidden.b64`、`img_exif.b64` | 上面两张图的 base64 |

## 怎么重新生成

```bash
# 依赖：Node 18+、Python 3.8+（Pillow）
python build/make_payloads.py
python build/make_lab.py
python build/gen_images.py
node build/build.mjs --pages 63        # 输出到上一级目录
```

`build.mjs` 会自动把 `build/lab/` 下的所有文件打进密文（测试包），并在正文里注入零宽水印。

## 注意（重要）

- **这里含手册正文的明文**。如果你在意"必须先做完备份和沙盒才能读到正文"这道闸门，**不要把 `build/` 连同手册一起分发**。
- 本仓库公开它，是为了让方法可复现、可审计、可贡献；它不是保密仓库。
- 改动正文后重新构建，密文指纹（第 1 页）会变，这是正常的。
