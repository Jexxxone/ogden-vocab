/**
 * Ogden 词汇 PWA — 词库模块
 * 职责：单词列表渲染、搜索过滤、分类筛选、卡片展开/收起
 */

// ==================== 模块状态 ====================

/** 词库模块内部状态 */
const WordbankState = {
  searchQuery: '',        // 当前搜索关键词
  category: 'all',        // 当前分类筛选
  expandedCard: null,     // 当前展开的卡片 word 值（同时只能展开一个）
  pageSize: 50,           // 虚拟滚动每页数量
  currentPage: 1          // 当前页码
};

// ==================== 渲染入口 ====================

/** 渲染词库列表（由 app.js switchTab 调用） */
function renderWordbank() {
  WordbankState.currentPage = 1;
  WordbankState.expandedCard = null;
  const filtered = getFilteredWords();
  renderWordList(filtered);
  updateWordCount(filtered);
}

// ==================== 过滤逻辑 ====================

/** 获取按搜索词和分类过滤后的单词列表 */
function getFilteredWords() {
  let words = AppState.wordbank;

  // 分类筛选
  if (WordbankState.category !== 'all') {
    words = words.filter(w => w.category === WordbankState.category);
  }

  // 搜索过滤（大小写不敏感，匹配单词或释义）
  if (WordbankState.searchQuery.trim()) {
    const q = WordbankState.searchQuery.trim().toLowerCase();
    words = words.filter(w =>
      w.word.toLowerCase().includes(q) ||
      w.definitions.some(d => d.includes(q))
    );
  }

  return words;
}

// ==================== 渲染函数 ====================

/** 渲染单词卡片列表 */
function renderWordList(words) {
  const container = document.getElementById('wordList');
  if (!container) return;

  const start = 0;
  const end = Math.min(WordbankState.pageSize * WordbankState.currentPage, words.length);
  const visible = words.slice(start, end);

  if (visible.length === 0) {
    container.innerHTML = `
      <div class="empty-state">
        <div class="empty-icon">🔍</div>
        <div class="empty-text">没有找到匹配的单词</div>
      </div>`;
    return;
  }

  container.innerHTML = visible.map(word => {
    const known = isKnown(word.word);
    const isExpanded = WordbankState.expandedCard === word.word;
    const inWB = isInWordbook(word.word);

    return `
      <div class="word-card${known ? ' known' : ''}" data-word="${word.word}">
        <div class="word-row" onclick="toggleCardExpand('${word.word}')">
          <span class="word-text">${word.word}</span>
          <span class="word-phonetic">${word.phonetic}</span>
        </div>
        <div class="word-def">${word.pos_cn} ${word.definitions[0]}</div>
        <div class="word-detail${isExpanded ? ' open' : ''}" id="detail-${word.word}">
          <ul class="def-list">
            ${word.definitions.map((d, i) => `<li>${i + 1}. ${d}</li>`).join('')}
          </ul>
          ${word.examples.map(ex => `<div class="example-box">📝 ${ex}</div>`).join('')}
          <div style="display:flex;gap:8px;margin-top:10px;">
            <button class="wordbook-btn" onclick="event.stopPropagation();handleWordbookClick('${word.word}')">
              ${inWB ? '✓ 已在生词本' : '+ 加入生词本'}
            </button>
            <button class="wordbook-btn" style="background:rgba(0,0,0,0.05);color:var(--blue);flex:0;min-width:44px;" onclick="event.stopPropagation();speakWord('${word.word}')">
              🔊
            </button>
          </div>
        </div>
      </div>
    `;
  }).join('');

  // 如果还有更多数据，显示加载更多标记
  if (end < words.length) {
    const loadMore = document.createElement('div');
    loadMore.id = 'loadMore';
    loadMore.style.cssText = 'text-align:center;padding:20px;color:var(--placeholder);font-size:var(--font-small);';
    loadMore.textContent = `显示 ${end} / ${words.length} 词 · 滚动加载更多`;
    container.appendChild(loadMore);
  }
}

/** 更新词数统计 */
function updateWordCount(filtered) {
  const el = document.getElementById('wordCount');
  if (el) {
    el.innerHTML = `显示 <strong>${filtered.length}</strong> / ${AppState.wordbank.length} 词`;
  }
}

// ==================== 交互处理 ====================

/** 展开/收起单词详情卡片 */
function toggleCardExpand(word) {
  const prev = WordbankState.expandedCard;
  if (prev && prev !== word) {
    // 收起上一个展开的卡片
    const prevDetail = document.getElementById(`detail-${prev}`);
    if (prevDetail) prevDetail.classList.remove('open');
  }
  // 切换当前卡片
  WordbankState.expandedCard = (prev === word) ? null : word;
  const detail = document.getElementById(`detail-${word}`);
  if (detail) detail.classList.toggle('open', WordbankState.expandedCard === word);
}

/** 生词本按钮点击 */
function handleWordbookClick(word) {
  toggleWordbook(word);
  const inWB = isInWordbook(word);
  showToast(inWB ? '已加入生词本' : '已移出生词本');
  // 刷新当前卡片按钮文字（局部更新）
  const card = document.querySelector(`.word-card[data-word="${word}"]`);
  if (card) {
    const btn = card.querySelector('.wordbook-btn');
    if (btn) btn.textContent = inWB ? '✓ 已在生词本' : '+ 加入生词本';
  }
}

// ==================== 事件绑定 ====================

document.addEventListener('DOMContentLoaded', () => {
  // 搜索输入（防抖 300ms）
  const searchInput = document.getElementById('searchInput');
  if (searchInput) {
    let searchTimer;
    searchInput.addEventListener('input', (e) => {
      clearTimeout(searchTimer);
      searchTimer = setTimeout(() => {
        WordbankState.searchQuery = e.target.value;
        WordbankState.currentPage = 1;
        WordbankState.expandedCard = null;
        renderWordbank();
      }, 300);
    });
  }

  // 分类筛选标签点击
  const filterTags = document.getElementById('filterTags');
  if (filterTags) {
    filterTags.addEventListener('click', (e) => {
      const tag = e.target.closest('.filter-tag');
      if (!tag) return;
      // 更新 active 状态
      filterTags.querySelectorAll('.filter-tag').forEach(t => t.classList.remove('active'));
      tag.classList.add('active');
      WordbankState.category = tag.dataset.category;
      WordbankState.currentPage = 1;
      WordbankState.expandedCard = null;
      renderWordbank();
    });
  }

  // 虚拟滚动加载更多（IntersectionObserver 监听 loadMore 元素）
  const wordList = document.getElementById('wordList');
  if (wordList) {
    const loadMoreObserver = new IntersectionObserver((entries) => {
      entries.forEach(entry => {
        if (entry.isIntersecting && entry.target.id === 'loadMore') {
          WordbankState.currentPage++;
          const filtered = getFilteredWords();
          renderWordList(filtered);
          updateWordCount(filtered);
        }
      });
    }, { rootMargin: '200px' });

    // 监听 wordList 的 DOM 变化以重新观察 loadMore
    const domObserver = new MutationObserver(() => {
      const loadMore = document.getElementById('loadMore');
      if (loadMore) loadMoreObserver.observe(loadMore);
    });
    domObserver.observe(wordList, { childList: true, subtree: true });
  }
});
