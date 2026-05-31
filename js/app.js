/**
 * Ogden 词汇 PWA — 应用入口
 * 职责：全局数据管理、Tab 路由、PWA 注册、localStorage 读写
 * 注意：学习进度一旦写入，不可从应用内清除或重置（不留后路）
 */

// ==================== 全局状态 ====================

/** @type {Object} 全局应用状态 */
const AppState = {
  currentTab: 'wordbank',       // 当前活跃 Tab
  wordbank: [],                 // 完整词库数据（从 JSON 加载）
  articles: [],                 // 文章数据（从 JSON 加载）
  /** 学习进度 { [word]: { known: boolean, reviewedAt: number } } —— 不可重置 */
  progress: {},
  /** 生词本 string[] */
  wordbook: [],
  /** 文章阅读进度 { [articleId]: number } 上次阅读位置 */
  articleProgress: {}
};

// ==================== 数据加载 ====================

/**
 * 从 JSON 文件加载词库和文章数据
 * 支持 HTTP 和 file:// 协议
 */
async function loadData() {
  try {
    const [wordsRes, articlesRes] = await Promise.all([
      fetch('./data/ogden-850.json'),
      fetch('./data/articles.json')
    ]);
    if (!wordsRes.ok || !articlesRes.ok) {
      throw new Error('数据文件加载失败');
    }
    AppState.wordbank = await wordsRes.json();
    AppState.articles = await articlesRes.json();
    console.log(`[Ogden] 数据加载完成: ${AppState.wordbank.length} 词, ${AppState.articles.length} 篇文章`);
  } catch (err) {
    console.error('[Ogden] 数据加载失败:', err);
    showToast('数据加载失败，请检查文件完整性');
  }
}

// ==================== 存储（不可重置） ====================

/** 从 localStorage 恢复学习进度（仅读取，不提供清除入口） */
function loadProgress() {
  try {
    const raw = localStorage.getItem('ogden_progress');
    if (raw) AppState.progress = JSON.parse(raw);
    const wb = localStorage.getItem('ogden_wordbook');
    if (wb) AppState.wordbook = JSON.parse(wb);
    const ap = localStorage.getItem('ogden_article_progress');
    if (ap) AppState.articleProgress = JSON.parse(ap);
  } catch (e) {
    // 数据损坏时静默重置为空（极少发生）
    console.warn('[Ogden] 进度数据读取异常');
  }
}

/** 保存学习进度到 localStorage */
function saveProgress() {
  try {
    localStorage.setItem('ogden_progress', JSON.stringify(AppState.progress));
  } catch (e) {
    console.warn('[Ogden] 进度保存失败（存储可能已满）');
  }
}

/** 保存生词本 */
function saveWordbook() {
  try {
    localStorage.setItem('ogden_wordbook', JSON.stringify(AppState.wordbook));
  } catch (e) {
    console.warn('[Ogden] 生词本保存失败');
  }
}

/**
 * 标记单词为已掌握
 * 注意：此操作不可撤销，不提供"取消标记"或"重置进度"功能
 */
function markKnown(word) {
  AppState.progress[word] = { known: true, reviewedAt: Date.now() };
  saveProgress();
}

/**
 * 标记单词为不认识
 * 注意：此操作不可撤销
 */
function markUnknown(word) {
  AppState.progress[word] = { known: false, reviewedAt: Date.now() };
  saveProgress();
}

/** 检查单词是否已掌握 */
function isKnown(word) {
  return AppState.progress[word]?.known === true;
}

/**
 * 切换生词本状态（添加/移除）
 * 注意：可在生词本中反复添加和移除，这是唯一允许"撤销"的操作
 */
function toggleWordbook(word) {
  const idx = AppState.wordbook.indexOf(word);
  if (idx > -1) {
    AppState.wordbook.splice(idx, 1);
  } else {
    AppState.wordbook.push(word);
  }
  saveWordbook();
}

/** 检查单词是否在生词本中 */
function isInWordbook(word) {
  return AppState.wordbook.includes(word);
}

/** 获取学习进度统计 */
function getProgressStats() {
  const total = AppState.wordbank.length;
  const known = Object.values(AppState.progress).filter(p => p.known).length;
  return { total, known, percent: total > 0 ? Math.round((known / total) * 100) : 0 };
}

// ==================== Tab 路由 ====================

/** 切换到指定 Tab */
function switchTab(tabName) {
  if (tabName === AppState.currentTab) return;
  AppState.currentTab = tabName;

  // 更新 Tab 栏高亮
  document.querySelectorAll('.tab-item').forEach(el => {
    el.classList.toggle('active', el.dataset.tab === tabName);
  });

  // 切换内容区
  document.querySelectorAll('.tab-content').forEach(el => {
    el.classList.toggle('active', el.id === `tab-${tabName}`);
  });

  // 触发对应模块渲染
  if (tabName === 'wordbank' && AppState.wordbank.length > 0) {
    renderWordbank();
  } else if (tabName === 'flashcard' && AppState.wordbank.length > 0) {
    renderFlashcard();
  } else if (tabName === 'reader' && AppState.articles.length > 0) {
    renderArticleList();
  }

  // 滚动到顶部
  window.scrollTo(0, 0);
}

// ==================== Toast 提示 ====================

/** 显示轻提示 */
function showToast(message, duration = 2000) {
  const container = document.getElementById('toastContainer');
  if (!container) return;
  const toast = document.createElement('div');
  toast.className = 'toast';
  toast.textContent = message;
  container.appendChild(toast);
  setTimeout(() => {
    toast.style.opacity = '0';
    toast.style.transition = 'opacity 0.3s ease';
    setTimeout(() => toast.remove(), 300);
  }, duration);
}

// ==================== 发音 ====================

/** 使用 Web Speech API 朗读单词 */
function speakWord(word) {
  if (!('speechSynthesis' in window)) {
    showToast('您的浏览器不支持发音功能');
    return;
  }
  // 取消当前正在播放的语音，避免重叠
  window.speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(word);
  utterance.lang = 'en-US';
  utterance.rate = 0.85;
  utterance.pitch = 1;
  window.speechSynthesis.speak(utterance);
}

// ==================== PWA 注册 ====================

/** 注册 Service Worker（仅 HTTP/HTTPS 环境，file:// 协议不支持） */
function registerSW() {
  if (!('serviceWorker' in navigator)) return;
  if (location.protocol === 'file:') {
    console.log('[Ogden] file:// 协议不支持 Service Worker，跳过注册');
    return;
  }
  navigator.serviceWorker.register('./sw.js', { scope: './' })
    .then(reg => console.log('[Ogden] SW 注册成功:', reg.scope))
    .catch(err => console.warn('[Ogden] SW 注册失败（非关键）:', err));
}

// ==================== 初始化 ====================

/** 应用启动入口 */
async function init() {
  // 先恢复本地进度（不依赖网络）
  loadProgress();

  // 加载词库和文章数据
  await loadData();

  // 渲染默认 Tab（词库）
  if (AppState.wordbank.length > 0) {
    renderWordbank();
  }

  // 注册 PWA Service Worker
  registerSW();

  console.log('[Ogden] 应用初始化完成');
}

// ==================== 事件绑定 ====================

document.addEventListener('DOMContentLoaded', () => {
  // Tab 栏点击事件
  const tabBar = document.getElementById('tabBar');
  if (tabBar) {
    tabBar.addEventListener('click', (e) => {
      const tabItem = e.target.closest('.tab-item');
      if (!tabItem) return;
      const tabName = tabItem.dataset.tab;
      if (tabName) {
        switchTab(tabName);
      }
    });
  }

  // 启动应用
  init();
});
