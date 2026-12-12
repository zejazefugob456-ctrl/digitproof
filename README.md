# DigitProof · 给 AI 回填的表格做一次验收

**四行出去，四行回来。第四条出现两次，第一条不见了。** DigitProof 在本地核对每条反馈的随机键和原文，拒绝重复、遗漏、额外记录、原文变化和越界标签。乱序可以还原，结果写成文本 XLSX，并在下载前从生成的字节中重新读取每一格。

![DigitProof preview](preview.png)

## 60 秒试验

1. Download ZIP，解压。在 Chrome 或 Edge 扩展管理页启用开发者模式，加载已解压的 **extension** 文件夹。点击工具栏插件图标。也可直接打开 extension/index.html 离线试用。
2. 在四笔模拟订单中选择 B 列反馈，生成 AI 任务。点击「模拟重复和漏行」再核对。返回四行，仍应拒绝。
3. 点「模拟正确乱序」再核对。001 恢复为物流，1 恢复为售后。下载 Excel，查看编号与文字。
4. 真正使用时，先清除正文里的个人信息，再复制生成的任务到你选择的 AI。把模型的 JSON 结果粘回来。请勿刷新，映射只保存在当前页面。可修改 2–30 个分类选项。模拟按钮只供演示，未调用大模型。

## Design

- Browser extension, Manifest V3. No host access, remote code, external API, analytics or storage permission. The selected text and category list leave your browser only when you share them yourself. Check the prompt before sharing. Clipboard history may persist.
- A small supervised logistic model fits 24 illustrative examples locally. It ranks candidate text columns using header and value features over at most 200 records. It is advisory, not a privacy classifier. The user must choose a column. A basic email and long digit check can miss personal information.
- The risk preview projects unsigned digit strings into a leading-zero-stripped, 15-significant-digit truncation model, grouped by column. This is a scenario, not an exact emulator of every spreadsheet. Use the original UTF-8 CSV or TSV. It cannot recover lost digits.
- One 80-bit random key per row and per task. Require unique complete keys, exact source text and an allowed category. Same-key wrong categories, ambiguous language and swaps between identical feedback require human review.
- All cells are exported as literal inline strings, including amounts and formula-like text. ZIP entries use STORE and CRC32. The internal reader checks generated worksheet text, positions, types and count before download. This is not an arbitrary XLSX importer or a post-download disk check.
- One header, rectangular input. Maximum 4M characters, 150k cells, 512 columns, 32,767 characters per cell. Browser text areas normalize line endings. Split large jobs to fit the external model's context. For prompts with quoted tabs in the header prefer TSV with clean headers.

## Verification

Node 24: run node --test test.js and node benchmark.js. The benchmark generates 10,000 synthetic records and 10 collision groups. It includes CSV parsing, risk grouping, key generation, synthetic response creation and restoration. It excludes AI inference, the UI and XLSX export. A local seven-run median was 26.44 ms. Hardware and runtime affect results.

Browser integration test: pip install playwright openpyxl, then python -m playwright install chromium and python browser_test.py. This loads the unpacked extension, simulates two responses, downloads an XLSX and checks 20 cell values and string types independently using openpyxl. A second fixture checks that =1+2 stays literal. Screenshots go to the parent directory.

## Inspiration

[Open Data Editor #1102](https://github.com/okfn/opendataeditor/issues/1102) · [Microsoft Excel conversion options](https://support.microsoft.com/en-us/excel/data-import-and-analysis-options-in-excel)

Independent project. MIT license. No affiliation with spreadsheet or AI providers.
