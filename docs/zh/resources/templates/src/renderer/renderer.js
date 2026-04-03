const state = {
  documents: [],
  selectedDocumentId: null
};

const elements = {
  dataPath: document.getElementById('dataPath'),
  documentForm: document.getElementById('documentForm'),
  docTitle: document.getElementById('docTitle'),
  docBody: document.getElementById('docBody'),
  documentList: document.getElementById('documentList'),
  selectedTitle: document.getElementById('selectedTitle'),
  selectedBody: document.getElementById('selectedBody'),
  qaForm: document.getElementById('qaForm'),
  questionInput: document.getElementById('questionInput'),
  conversation: document.getElementById('conversation'),
  documentItemTemplate: document.getElementById('documentItemTemplate'),
  messageTemplate: document.getElementById('messageTemplate')
};

function formatTimestamp(value) {
  return new Intl.DateTimeFormat('zh-CN', {
    dateStyle: 'medium',
    timeStyle: 'short'
  }).format(new Date(value));
}

function renderSelectedDocument() {
  const selected = state.documents.find((doc) => doc.id === state.selectedDocumentId);

  if (!selected) {
    elements.selectedTitle.textContent = '请选择左侧文档';
    elements.selectedBody.textContent = '文档内容会显示在这里，问答面板会基于本地文档做回答。';
    return;
  }

  elements.selectedTitle.textContent = selected.title;
  elements.selectedBody.textContent = selected.body;
}

function renderDocumentList() {
  elements.documentList.innerHTML = '';

  state.documents.forEach((doc) => {
    const fragment = elements.documentItemTemplate.content.cloneNode(true);
    const button = fragment.querySelector('.document-item');

    if (doc.id === state.selectedDocumentId) {
      button.classList.add('is-active');
    }

    fragment.querySelector('.document-item__title').textContent = doc.title;
    fragment.querySelector('.document-item__meta').textContent = `更新于 ${formatTimestamp(doc.updatedAt)}`;
    fragment.querySelector('.document-item__excerpt').textContent = doc.excerpt;

    button.addEventListener('click', () => {
      state.selectedDocumentId = doc.id;
      renderDocumentList();
      renderSelectedDocument();
    });

    elements.documentList.appendChild(fragment);
  });
}

function appendMessage(role, body) {
  const fragment = elements.messageTemplate.content.cloneNode(true);
  fragment.querySelector('.message__role').textContent = role;
  fragment.querySelector('.message__body').textContent = body;
  elements.conversation.appendChild(fragment);
  elements.conversation.scrollTop = elements.conversation.scrollHeight;
}

async function refreshDocuments() {
  state.documents = await window.knowledgeBase.listDocuments();

  if (!state.selectedDocumentId && state.documents.length > 0) {
    state.selectedDocumentId = state.documents[0].id;
  }

  renderDocumentList();
  renderSelectedDocument();
}

elements.documentForm.addEventListener('submit', async (event) => {
  event.preventDefault();

  const title = elements.docTitle.value.trim();
  const body = elements.docBody.value.trim();

  if (!title || !body) {
    return;
  }

  await window.knowledgeBase.saveDocument({ title, body });
  elements.documentForm.reset();
  await refreshDocuments();
});

elements.qaForm.addEventListener('submit', async (event) => {
  event.preventDefault();

  const question = elements.questionInput.value.trim();

  if (!question) {
    return;
  }

  appendMessage('You', question);
  elements.questionInput.value = '';

  const result = await window.knowledgeBase.askQuestion(question);
  const sources =
    result.sources.length > 0
      ? `\n\n参考文档：${result.sources.map((source) => source.title).join('、')}`
      : '';

  appendMessage('Assistant', `${result.answer}${sources}`);
});

async function bootstrap() {
  const dataInfo = await window.knowledgeBase.getDataInfo();
  elements.dataPath.textContent = `本地数据目录：${dataInfo.dataDir}`;
  appendMessage(
    'System',
    '应用已连接到本地知识库目录。你可以先新增文档，再在这里基于文档内容提问。'
  );
  await refreshDocuments();
}

bootstrap().catch((error) => {
  appendMessage('System', `初始化失败：${error.message}`);
});
