const state = {
  documents: [],
  selectedId: null
};

const elements = {
  dataDir: document.getElementById('dataDir'),
  documentCount: document.getElementById('documentCount'),
  documentList: document.getElementById('documentList'),
  documentForm: document.getElementById('documentForm'),
  documentTitle: document.getElementById('documentTitle'),
  documentBody: document.getElementById('documentBody'),
  selectedMeta: document.getElementById('selectedMeta'),
  saveStatus: document.getElementById('saveStatus'),
  questionForm: document.getElementById('questionForm'),
  questionInput: document.getElementById('questionInput'),
  questionStatus: document.getElementById('questionStatus'),
  answerOutput: document.getElementById('answerOutput'),
  sources: document.getElementById('sources'),
  newDocumentButton: document.getElementById('newDocumentButton')
};

function formatDate(value) {
  return new Intl.DateTimeFormat('zh-CN', {
    dateStyle: 'medium',
    timeStyle: 'short'
  }).format(new Date(value));
}

function getSelectedDocument() {
  return state.documents.find((document) => document.id === state.selectedId) || null;
}

function setSelectedDocument(id) {
  state.selectedId = id;
  renderDocumentList();
  renderSelectedDocument();
}

function startDraftDocument() {
  state.selectedId = null;
  elements.documentTitle.value = '';
  elements.documentBody.value = '';
  elements.selectedMeta.textContent = '新建文档';
  elements.saveStatus.textContent = '正在编辑未保存草稿';
  renderDocumentList();
}

function renderSelectedDocument() {
  const selectedDocument = getSelectedDocument();

  if (!selectedDocument) {
    elements.selectedMeta.textContent = '新建文档';
    return;
  }

  elements.documentTitle.value = selectedDocument.title;
  elements.documentBody.value = selectedDocument.body;
  elements.selectedMeta.textContent = `最后更新：${formatDate(selectedDocument.updatedAt)}`;
}

function renderSources(sources) {
  elements.sources.innerHTML = '';

  if (!sources.length) {
    const empty = document.createElement('p');
    empty.className = 'status-text';
    empty.textContent = '这次回答没有命中引用文档。';
    elements.sources.appendChild(empty);
    return;
  }

  sources.forEach((source) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'source-chip';
    button.textContent = source.title;
    button.addEventListener('click', () => setSelectedDocument(source.id));
    elements.sources.appendChild(button);
  });
}

function renderDocumentList() {
  elements.documentCount.textContent = `${state.documents.length}`;
  elements.documentList.innerHTML = '';

  if (!state.documents.length) {
    const empty = document.createElement('div');
    empty.className = 'empty-state';
    empty.textContent = '还没有文档，先在右侧写第一篇。';
    elements.documentList.appendChild(empty);
    return;
  }

  state.documents.forEach((document) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = `doc-item${document.id === state.selectedId ? ' is-active' : ''}`;
    button.addEventListener('click', () => setSelectedDocument(document.id));

    const title = document.createElement('p');
    title.className = 'doc-item__title';
    title.textContent = document.title;

    const excerpt = document.createElement('p');
    excerpt.className = 'doc-item__excerpt';
    excerpt.textContent = document.excerpt || '暂无摘要';

    const meta = document.createElement('p');
    meta.className = 'doc-item__meta';
    meta.textContent = `更新于 ${formatDate(document.updatedAt)}`;

    button.append(title, excerpt, meta);
    elements.documentList.appendChild(button);
  });
}

async function refreshDocuments() {
  const documents = await window.knowledgeBase.listDocuments();
  state.documents = documents;

  if (state.selectedId && !documents.some((document) => document.id === state.selectedId)) {
    state.selectedId = null;
  }

  if (!state.selectedId && documents.length > 0) {
    state.selectedId = documents[0].id;
  }

  renderDocumentList();
  renderSelectedDocument();
}

async function bootstrap() {
  const info = await window.knowledgeBase.getDataInfo();
  elements.dataDir.textContent = info.dataDir;
  await refreshDocuments();
  elements.saveStatus.textContent = '已加载本地知识库';
}

elements.newDocumentButton.addEventListener('click', () => startDraftDocument());

elements.documentForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  elements.saveStatus.textContent = '正在保存...';

  try {
    const savedDocument = await window.knowledgeBase.saveDocument({
      id: state.selectedId,
      title: elements.documentTitle.value,
      body: elements.documentBody.value
    });

    state.selectedId = savedDocument.id;
    await refreshDocuments();
    elements.saveStatus.textContent = '已保存到本地数据目录';
  } catch (error) {
    elements.saveStatus.textContent = error.message;
  }
});

elements.questionForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  elements.questionStatus.textContent = '正在检索本地文档...';

  try {
    const response = await window.knowledgeBase.askQuestion(elements.questionInput.value);
    elements.answerOutput.textContent = response.answer;
    renderSources(response.sources);
    elements.questionStatus.textContent = '已生成回答';
  } catch (error) {
    elements.questionStatus.textContent = error.message;
  }
});

bootstrap().catch((error) => {
  elements.saveStatus.textContent = error.message;
  elements.questionStatus.textContent = '初始化失败';
  elements.answerOutput.textContent = error.message;
});
