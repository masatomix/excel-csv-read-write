import XlsxPopulate from 'xlsx-populate'
import { excelFromArrayBuffer, json2excelBlob } from '../src/commonUtils'

const createTemplate = async (): Promise<Blob> => {
    const workbook = await XlsxPopulate.fromBlankAsync()
    workbook.sheet(0).cell('A1').value('説明')
    const sheet = workbook.addSheet('商品')
    sheet.cell('A1').value('id').style('bold', true)
    sheet.cell('B1').value('name')
    sheet.cell('A2').style('numberFormat', '000')
    sheet.cell('B3').value('サンプル')
    sheet.cell('D2').formula('SUM(A2:A3)')
    return new Blob([await workbook.outputAsync('arraybuffer') as ArrayBuffer])
}

describe('json2excelBlob (#7)', () => {
    it('テンプレートの見出し順で出力し、書式や出力範囲外のセル、別シートを保持する', async () => {
        const template = await createTemplate()
        const blob = await json2excelBlob(
            [{ name: 'りんご', id: 2, extra: true }, { id: 3 }],
            '商品',
            { id: (value: number) => value * 10 },
            (_, workbook, sheetName) => workbook.sheet(sheetName).cell('B2').style('italic', true),
            template
        )

        expect(blob).toBeInstanceOf(Blob)
        expect(blob.type).toBe(XlsxPopulate.MIME_TYPE)
        const workbook = await excelFromArrayBuffer(await blob.arrayBuffer())
        const sheet = workbook.sheet('商品')
        expect(sheet.range('A1:B3').value()).toEqual([
            ['id', 'name'],
            [20, 'りんご'],
            [30, undefined],
        ])
        expect(sheet.cell('A1').style('bold')).toBe(true)
        expect(sheet.cell('A2').style('numberFormat')).toBe('000')
        expect(sheet.cell('B2').style('italic')).toBe(true)
        expect(sheet.cell('D2').formula()).toBe('SUM(A2:A3)')
        expect(workbook.sheet(0).cell('A1').value()).toBe('説明')
    })

    it('データが空のときはテンプレートの内容を変更しない', async () => {
        const blob = await json2excelBlob([], '商品', undefined, undefined, await createTemplate())
        const workbook = await excelFromArrayBuffer(await blob.arrayBuffer())
        expect(workbook.sheet('商品').cell('B3').value()).toBe('サンプル')
    })

    it('テンプレートに出力先のシートがなければシート名を示して失敗する', async () => {
        const template = await createTemplate()
        await expect(json2excelBlob([{ id: 1 }], '在庫', undefined, undefined, template))
            .rejects.toThrow('在庫')
    })

    it('見出しがなければ必要なセルを示して失敗する', async () => {
        const template = await json2excelBlob([])
        await expect(json2excelBlob([{ id: 1 }], 'Sheet1', undefined, undefined, template))
            .rejects.toThrow('Sheet1!A1')
    })

    it('テンプレートなしでは従来通り全レコードのキーから見出しを生成する', async () => {
        const blob = await json2excelBlob([{ id: 1 }, { id: 2, name: 'りんご' }])
        const workbook = await excelFromArrayBuffer(await blob.arrayBuffer())
        expect(workbook.sheet('Sheet1').range('A1:B3').value()).toEqual([
            ['id', 'name'],
            [1, undefined],
            [2, 'りんご'],
        ])
    })
})
