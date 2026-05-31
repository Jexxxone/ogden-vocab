/**
 * Ogden 词汇 PWA — 阅读模块
 * 职责：文章列表渲染、正文 Ogden 词汇高亮、长按弹窗、阅读理解测试
 */

// ==================== 模块状态 ====================

const ReaderState = {
  currentArticleId: null,       // 当前阅读的文章 ID
  longPressTimer: null,         // 长按计时器
  longPressTarget: null,        // 长按目标元素
  quizAnswers: {}               // 用户答题记录 { questionIndex: selectedOption }
};

// ==================== Ogden 词汇集合（快速查找） ====================

/** 构建 Ogden 词表 Set（小写）供快速匹配 */
function getOgdenWordSet() {
  if (!getOgdenWordSet._cache) {
    getOgdenWordSet._cache = new Set(
      AppState.wordbank.map(w => w.word.toLowerCase())
    );
  }
  return getOgdenWordSet._cache;
}

// 当词库数据更新时清除缓存
function clearOgdenWordSetCache() {
  getOgdenWordSet._cache = null;
}

// ==================== 文章列表 ====================

/** 渲染文章列表视图 */
function renderArticleList() {
  const container = document.getElementById('articleList');
  const reader = document.getElementById('articleReader');
  if (!container) return;

  // 隐藏阅读视图，显示列表
  if (reader) reader.classList.add('hidden');
  container.classList.remove('hidden');
  ReaderState.currentArticleId = null;

  if (AppState.articles.length === 0) {
    container.innerHTML = `
      <div class="empty-state">
        <div class="empty-icon">📰</div>
        <div class="empty-text">暂无文章</div>
      </div>`;
    return;
  }

  container.innerHTML = AppState.articles.map(article => {
    const wordCount = article.paragraphs.flat().filter(t => /^[a-zA-Z]+$/.test(t)).length;
    // 不同话题用不同渐变色
    const gradients = {
      science: 'linear-gradient(135deg, #007AFF, #5856D6)',
      environment: 'linear-gradient(135deg, #34C759, #30B0C7)',
      education: 'linear-gradient(135deg, #FF9500, #FF6B35)',
      society: 'linear-gradient(135deg, #AF52DE, #8944AB)',
      health: 'linear-gradient(135deg, #FF3B30, #FF6B6B)'
    };
    const gradient = gradients[article.topic] || gradients.science;

    return `
      <div class="article-card" onclick="openArticle(${article.id})">
        <div class="article-banner" style="background:${gradient};">
          <div class="article-topic">雅思 · ${article.ielts_topic}</div>
          <div class="article-title">${article.title}</div>
          <div class="article-meta">${wordCount} 词 · Ogden 覆盖率 ${article.ogden_coverage}%</div>
        </div>
      </div>`;
  }).join('');
}

/** 打开文章进入阅读视图 */
function openArticle(articleId) {
  const article = AppState.articles.find(a => a.id === articleId);
  if (!article) return;

  ReaderState.currentArticleId = articleId;
  ReaderState.quizAnswers = {};

  // 切换视图
  document.getElementById('articleList').classList.add('hidden');
  const reader = document.getElementById('articleReader');
  reader.classList.remove('hidden');

  const wordCount = article.paragraphs.flat().filter(t => /^[a-zA-Z]+$/.test(t)).length;

  // 渲染文章正文
  let contentHTML = '';
  article.paragraphs.forEach(paragraph => {
    contentHTML += '<p style="margin-bottom:14px;">';
    paragraph.forEach(token => {
      const isWord = /^[a-zA-Z]+$/.test(token);
      const isOgden = isWord && getOgdenWordSet().has(token.toLowerCase());
      if (isOgden) {
        contentHTML += `<span class="word-ogden" data-word="${token.toLowerCase()}"
          ontouchstart="startLongPress(event, '${token.toLowerCase()}')"
          ontouchend="cancelLongPress()"
          ontouchmove="cancelLongPress()"
          onmousedown="startLongPress(event, '${token.toLowerCase()}')"
          onmouseup="cancelLongPress()"
          onmouseleave="cancelLongPress()">${token}</span>`;
      } else {
        contentHTML += token;
      }
      // 空格（标点后不加空格）
      if (!/[.,!?;:'")\]}]/.test(token) && token !== '(' && token !== '[' && token !== '{') {
        contentHTML += ' ';
      }
    });
    contentHTML += '</p>';
  });

  // 渲染理解测试题
  let questionsHTML = '';
  if (article.questions && article.questions.length > 0) {
    questionsHTML = `
      <div class="article-questions">
        <h3>📋 理解测试</h3>
        ${article.questions.map((q, qi) => `
          <div class="quiz-item" id="quiz-${qi}">
            <div class="quiz-q">${qi + 1}. ${q.question}</div>
            ${q.options.map((opt, oi) => `
              <button class="quiz-option" data-q="${qi}" data-o="${oi}" onclick="selectQuizOption(${qi}, ${oi}, ${q.answer})">
                ${String.fromCharCode(65 + oi)}. ${opt}
              </button>
            `).join('')}
          </div>
        `).join('')}
      </div>`;
  }

  reader.innerHTML = `
    <button class="back-btn" onclick="closeArticle()">← 返回列表</button>
    <h2 style="margin-bottom:4px;">${article.title}</h2>
    <p class="text-secondary" style="font-size:var(--font-small);margin-bottom:20px;">
      ${article.ielts_topic} · ${wordCount} 词
    </p>
    <div class="article-content" id="articleContent">
      ${contentHTML}
    </div>
    ${questionsHTML}
  `;

  window.scrollTo(0, 0);
}

/** 关闭文章返回列表 */
function closeArticle() {
  ReaderState.currentArticleId = null;
  ReaderState.quizAnswers = {};
  renderArticleList();
  window.scrollTo(0, 0);
}

// ==================== 长按查词弹窗 ====================

/** 开始长按检测（800ms） */
function startLongPress(event, word) {
  // 注意：不调用 preventDefault()，否则会阻止 iOS 页面滚动
  ReaderState.longPressTarget = event.target;

  ReaderState.longPressTimer = setTimeout(() => {
    // 触觉振动反馈
    if (navigator.vibrate) navigator.vibrate(15);
    showWordPopup(word);
  }, 800);
}

/** 取消长按 */
function cancelLongPress() {
  if (ReaderState.longPressTimer) {
    clearTimeout(ReaderState.longPressTimer);
    ReaderState.longPressTimer = null;
  }
}

/** 显示单词详情弹窗 */
function showWordPopup(word) {
  const entry = AppState.wordbank.find(w => w.word.toLowerCase() === word.toLowerCase());
  if (!entry) {
    // 非 Ogden 词表词汇，提示
    showToast(`"${word}" 不在 Ogden 词表中`);
    return;
  }

  const inWB = isInWordbook(entry.word);

  const popupHTML = `
    <div class="popup-overlay" id="popupOverlay" onclick="closePopup(event)">
      <div class="popup-sheet" onclick="event.stopPropagation()">
        <div class="popup-handle"></div>
        <div class="popup-word-row">
          <span class="popup-word">${entry.word}</span>
          <span class="popup-level">${entry.level}</span>
        </div>
        <div class="popup-phonetic">${entry.phonetic}</div>
        <div class="popup-pos-tags">
          <span class="popup-pos-tag">${entry.pos}</span>
          <span class="popup-pos-tag">${entry.pos_cn}</span>
        </div>
        <div class="popup-defs">
          ${entry.definitions.map((d, i) => `<div class="popup-def-item">${i + 1}. ${d}</div>`).join('')}
        </div>
        ${entry.examples.map(ex => `
          <div class="popup-example-box">
            <div class="example-label">📝 例句</div>
            <div class="example-text">${ex}</div>
          </div>
        `).join('')}
        <div class="popup-actions">
          <button class="popup-btn primary" onclick="handlePopupWordbook('${entry.word}')">
            ${inWB ? '✓ 已在生词本' : '+ 加入生词本'}
          </button>
          <button class="popup-btn speak" onclick="speakWord('${entry.word}')">🔊</button>
        </div>
      </div>
    </div>
  `;

  document.getElementById('popupContainer').innerHTML = popupHTML;
  document.body.style.overflow = 'hidden';
}

/** 关闭弹窗 */
function closePopup(event) {
  if (event && event.target !== event.target.closest('#popupOverlay')) return;
  // 只响应 overlay 点击（sheet 内部阻止冒泡）
  if (event && event.target.id !== 'popupOverlay') return;
  document.getElementById('popupContainer').innerHTML = '';
  document.body.style.overflow = '';
}

/** 弹窗内点击生词本按钮 */
function handlePopupWordbook(word) {
  toggleWordbook(word);
  const inWB = isInWordbook(word);
  showToast(inWB ? '已加入生词本' : '已移出生词本');
  // 更新弹窗内按钮文字
  const btn = document.querySelector('.popup-btn.primary');
  if (btn) btn.textContent = inWB ? '✓ 已在生词本' : '+ 加入生词本';
}

// ==================== 阅读理解测试 ====================

/** 选择测试选项 */
function selectQuizOption(qIndex, oIndex, correctAnswer) {
  // 已经答过这道题就不再响应
  if (ReaderState.quizAnswers[qIndex] !== undefined) return;

  ReaderState.quizAnswers[qIndex] = oIndex;

  const quizItem = document.getElementById(`quiz-${qIndex}`);
  if (!quizItem) return;

  const buttons = quizItem.querySelectorAll('.quiz-option');
  buttons.forEach(btn => {
    btn.classList.remove('selected', 'correct', 'wrong');
    btn.disabled = true;
  });

  // 标记正确和错误
  buttons[correctAnswer].classList.add('correct');
  if (oIndex !== correctAnswer) {
    buttons[oIndex].classList.add('wrong');
  }

  // 检查是否全部完成
  const article = AppState.articles.find(a => a.id === ReaderState.currentArticleId);
  if (article && Object.keys(ReaderState.quizAnswers).length === article.questions.length) {
    const correctCount = Object.entries(ReaderState.quizAnswers)
      .filter(([qi, oi]) => oi === article.questions[parseInt(qi)].answer).length;
    const total = article.questions.length;
    setTimeout(() => {
      showToast(`测试完成：${correctCount}/${total} 正确 ${correctCount === total ? '🎉' : ''}`);
    }, 500);
  }
}

// ==================== 事件绑定 ====================

// 全局：点击 overlay 关闭弹窗
document.addEventListener('click', (e) => {
  if (e.target.id === 'popupOverlay') {
    closePopup(e);
  }
});

// 全局：ESC 键关闭弹窗（桌面调试用）
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    const overlay = document.getElementById('popupOverlay');
    if (overlay) {
      document.getElementById('popupContainer').innerHTML = '';
      document.body.style.overflow = '';
    }
  }
});
