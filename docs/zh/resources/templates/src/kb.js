const fs = require('fs/promises');
const path = require('path');

const KB_DIR_NAME = 'knowledge-base';
const DOCS_DIR_NAME = 'documents';

function tokenize(value) {
  const tokens = `${value || ''}`
    .toLowerCase()
    .split(/[^a-z0-9\u4e00-\u9fff]+/u)
    .filter((token) => token.length > 1);

  const expandedTokens = tokens.flatMap((token) => {
    if (!/^[\u4e00-\u9fff]+$/u.test(token) || token.length < 3) {
      return [token];
    }

    const segments = [token];

    for (let index = 0; index < token.length - 1; index += 1) {
      segments.push(token.slice(index, index + 2));
    }

    return segments;
  });

  return [...new Set(expandedTokens)];
}

function makeDocumentId(title) {
  return `${title || ''}`
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9\u4e00-\u9fff]+/gu, '-')
    .replace(/^-+|-+$/g, '') || `doc-${Date.now()}`;
}

function getAppDataPaths(userDataRoot) {
  const dataDir = path.join(userDataRoot, KB_DIR_NAME);
  const documentsDir = path.join(dataDir, DOCS_DIR_NAME);

  return { dataDir, documentsDir };
}

async function ensureSeedDocuments(documentsDir) {
  const entries = await fs.readdir(documentsDir);

  if (entries.some((entry) => entry.endsWith('.json'))) {
    return;
  }

  const seeds = [
    {
      title: '入门指南',
      body:
        '# 入门指南\n\n这个知识库应用会在本地数据目录中保存文档文件。左侧区域用于浏览文档，右侧区域用于问答与编辑。\n\n建议先整理团队规范、术语表和常见问题。'
    },
    {
      title: '本地数据目录说明',
      body:
        '# 本地数据目录说明\n\n应用启动时会自动创建 knowledge-base/documents 目录，并把每篇文档保存为独立的 JSON 文件。\n\n这让知识库可以离线启动、离线浏览，并且便于备份。'
    }
  ];

  await Promise.all(
    seeds.map(async (seed) => {
      const id = makeDocumentId(seed.title);
      const now = new Date().toISOString();
      const filePath = path.join(documentsDir, `${id}.json`);
      const payload = {
        id,
        title: seed.title,
        body: seed.body,
        createdAt: now,
        updatedAt: now
      };

      await fs.writeFile(filePath, JSON.stringify(payload, null, 2), 'utf8');
    })
  );
}

async function ensureDataDirectory(userDataRoot) {
  const paths = getAppDataPaths(userDataRoot);
  await fs.mkdir(paths.documentsDir, { recursive: true });
  await ensureSeedDocuments(paths.documentsDir);
  return paths;
}

function toDocumentSummary(doc, filePath) {
  return {
    id: doc.id,
    title: doc.title,
    body: doc.body,
    createdAt: doc.createdAt,
    updatedAt: doc.updatedAt,
    excerpt: doc.body.replace(/\s+/g, ' ').slice(0, 140),
    filePath
  };
}

async function readDocumentSummaries(userDataRoot) {
  const { documentsDir } = await ensureDataDirectory(userDataRoot);
  const entries = await fs.readdir(documentsDir);
  const files = entries.filter((entry) => entry.endsWith('.json'));

  const docs = await Promise.all(
    files.map(async (fileName) => {
      const filePath = path.join(documentsDir, fileName);
      const raw = await fs.readFile(filePath, 'utf8');
      return toDocumentSummary(JSON.parse(raw), filePath);
    })
  );

  return docs.sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt));
}

async function saveDocument(userDataRoot, payload) {
  if (!payload?.title?.trim() || !payload?.body?.trim()) {
    throw new Error('Title and body are required.');
  }

  const { documentsDir } = await ensureDataDirectory(userDataRoot);
  const now = new Date().toISOString();
  const id = payload.id || makeDocumentId(payload.title);
  const filePath = path.join(documentsDir, `${id}.json`);
  const document = {
    id,
    title: payload.title.trim(),
    body: payload.body.trim(),
    createdAt: payload.createdAt || now,
    updatedAt: now
  };

  await fs.writeFile(filePath, JSON.stringify(document, null, 2), 'utf8');

  return toDocumentSummary(document, filePath);
}

function buildAnswer(question, documents) {
  const normalizedQuestion = `${question || ''}`.trim();

  if (!normalizedQuestion) {
    throw new Error('Question is required.');
  }

  const questionTokens = tokenize(normalizedQuestion);
  const scored = documents
    .map((doc) => {
      const docTokens = tokenize(`${doc.title} ${doc.body}`);
      const matches = questionTokens.filter((token) => docTokens.includes(token));

      return {
        doc,
        matches,
        score: matches.length
      };
    })
    .filter((entry) => entry.score > 0)
    .sort((a, b) => b.score - a.score || new Date(b.doc.updatedAt) - new Date(a.doc.updatedAt));

  if (scored.length === 0) {
    return {
      answer:
        '本地文档里没有找到明显相关的内容。可以换一种问法，或者先新增一篇更贴近问题的文档。',
      sources: []
    };
  }

  const topMatches = scored.slice(0, 2);
  const answer = topMatches
    .map(({ doc, matches }) => {
      const excerpt = doc.body.replace(/\s+/g, ' ').slice(0, 180);
      const evidence = matches.length > 0 ? `匹配词：${matches.join('、')}` : '语义相关';
      return `《${doc.title}》：${excerpt}\n${evidence}`;
    })
    .join('\n\n');

  return {
    answer,
    sources: topMatches.map(({ doc }) => ({ id: doc.id, title: doc.title }))
  };
}

module.exports = {
  KB_DIR_NAME,
  DOCS_DIR_NAME,
  tokenize,
  makeDocumentId,
  getAppDataPaths,
  ensureDataDirectory,
  readDocumentSummaries,
  saveDocument,
  buildAnswer
};
