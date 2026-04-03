const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs/promises');
const os = require('os');
const path = require('path');

const {
  buildAnswer,
  ensureDataDirectory,
  getAppDataPaths,
  readDocumentSummaries,
  saveDocument
} = require('../src/kb');

async function createTempRoot() {
  return fs.mkdtemp(path.join(os.tmpdir(), 'kb-app-'));
}

test('ensureDataDirectory creates local knowledge-base directories and seed documents', async () => {
  const tempRoot = await createTempRoot();
  const paths = await ensureDataDirectory(tempRoot);

  assert.equal(paths.dataDir, path.join(tempRoot, 'knowledge-base'));
  assert.equal(paths.documentsDir, path.join(tempRoot, 'knowledge-base', 'documents'));

  const documents = await readDocumentSummaries(tempRoot);
  assert.ok(documents.length >= 2);
});

test('saveDocument persists a document into the local data directory', async () => {
  const tempRoot = await createTempRoot();
  const saved = await saveDocument(tempRoot, {
    title: '部署说明',
    body: '所有文档都保存在本地 data 目录中。'
  });

  const { documentsDir } = getAppDataPaths(tempRoot);
  const filePath = path.join(documentsDir, `${saved.id}.json`);
  const raw = await fs.readFile(filePath, 'utf8');
  const parsed = JSON.parse(raw);

  assert.equal(parsed.title, '部署说明');
  assert.match(parsed.body, /本地 data 目录/);
});

test('buildAnswer cites matching local documents', () => {
  const response = buildAnswer('数据目录保存了什么', [
    {
      id: 'doc-1',
      title: '目录说明',
      body: '知识库会在本地数据目录中保存 JSON 文档。',
      updatedAt: '2026-04-03T00:00:00.000Z'
    },
    {
      id: 'doc-2',
      title: '无关内容',
      body: '这里介绍设计规范。',
      updatedAt: '2026-04-02T00:00:00.000Z'
    }
  ]);

  assert.match(response.answer, /本地数据目录/);
  assert.deepEqual(response.sources, [{ id: 'doc-1', title: '目录说明' }]);
});
