import tempfile,sys
from pathlib import Path
from playwright.sync_api import sync_playwright
from openpyxl import load_workbook
root=Path(__file__).resolve().parent
ext=root/'extension'
with sync_playwright() as p,tempfile.TemporaryDirectory() as tmp:
    if '--web' in sys.argv:
        ctx=p.chromium.launch_persistent_context(tmp,channel='chrome',headless=True,viewport={'width':1500,'height':1080})
        page=ctx.new_page()
        page.goto((ext/'index.html').as_uri())
    else:
        ctx=p.chromium.launch_persistent_context(tmp,channel='chromium',headless=True,
              args=[f'--disable-extensions-except={ext}',f'--load-extension={ext}'],
              viewport={'width':1500,'height':1080})
        worker=ctx.service_workers[0] if ctx.service_workers else ctx.wait_for_event('serviceworker',timeout=7000)
        page=ctx.new_page()
        page.goto(worker.url.replace('open.js','index.html'))
    L=page.locator
    assert '2 组' in L('#stats').inner_text()
    L('#column').select_option('1')
    page.screenshot(path=str(root.parent/'screen1.png'))
    L('#create').click()
    assert '20261212' not in L('#prompt').input_value()
    L('#bad').click();L('#check').click()
    assert L('#export').is_disabled() and '漏行' in L('#status').inner_text()
    page.screenshot(path=str(root.parent/'screen2.png'))
    L('#good').click();L('#check').click()
    assert not L('#export').is_disabled()
    page.evaluate('scrollTo(0,document.body.scrollHeight)')
    page.screenshot(path=str(root.parent/'screen3.png'))
    def export(button):
        with page.expect_download(timeout=3500) as file:
            L(button).click()
        target=Path(tmp)/'read.xlsx'
        file.value.save_as(target)
        return load_workbook(target).active
    sheet=export('#export')
    assert list(sheet.values)==[('订单号','反馈','数量','AI 分类'),('001','快递还没有到','1','物流'),('1','申请退款','2','售后'),('202612120000001234','补开发票','1','开票'),('202612120000001239','外箱破损','3','物流')]
    assert all(x.data_type=='s' for row in sheet for x in row)
    L('#answer').fill('[]')
    assert L('#export').is_disabled()
    L('#source').fill('id,content\n0001,=1+2\n02,"中文 & <abc>"')
    L('#scan').click()
    sheet=export('#original')
    assert sheet['B2'].data_type=='s' and sheet['B2'].value=='=1+2' and sheet['B3'].value=='中文 & <abc>'
    print('PASS: browser, rejected duplicate, restored 20 cells, safe literal text')
    ctx.close()
