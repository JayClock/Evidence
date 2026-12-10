import { strToU8, zipSync } from 'fflate';
import { expect, it } from 'vitest';
import { readIngestionFile } from './readIngestionFile';

function wordFile(xml: string, path = 'word/document.xml') {
  const bytes = zipSync({
    [path]: strToU8(xml),
    'word/settings.xml': strToU8('not the source'),
  });
  return new File([new Uint8Array(bytes)], 'terms.docx');
}

it('extracts Word paragraphs and table text without importing the rest of the archive', async () => {
  const file =
    wordFile(`<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>
    <w:p><w:r><w:t>服务申请</w:t><w:br/><w:t>出具确认函</w:t></w:r></w:p>
    <w:tbl><w:tr><w:tc><w:p><w:r><w:t>甲方</w:t></w:r></w:p></w:tc><w:tc><w:p><w:r><w:t>乙方</w:t></w:r></w:p></w:tc></w:tr></w:tbl>
  </w:body></w:document>`);
  await expect(readIngestionFile([file])).resolves.toEqual({
    content: '服务申请\n出具确认函\n甲方\t乙方',
    name: 'terms.docx',
  });
});

it('rejects a malformed or empty Word document instead of treating it as text', async () => {
  await expect(
    readIngestionFile([new File(['plain text'], 'fake.docx')]),
  ).rejects.toThrow('无法读取 Word 正文');
  await expect(readIngestionFile([wordFile('<invalid/>')])).rejects.toThrow(
    '无法读取 Word 正文',
  );
  await expect(
    readIngestionFile([
      wordFile(
        '<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body/></w:document>',
      ),
    ]),
  ).rejects.toThrow('没有可读取的文本');
});
