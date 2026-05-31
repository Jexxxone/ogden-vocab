/**
 * Ogden 词汇 PWA — 闪卡模块
 * 职责：闪卡渲染、3D 翻转动画、学习进度追踪、模式切换
 * 注意：标记操作不可撤销，无"重置进度"功能
 */

// ==================== 模块状态 ====================

const FlashcardState = {
  mode: 'sequential',       // 'sequential' | 'random' | 'wordbook'
  currentIndex: 0,          // 当前单词在队列中的索引
  isFlipped: false,         // 卡片是否翻转
  wordQueue: [],            // 当前学习队列
  transitioning: false      // 是否正在切换卡片动画中
};

// ==================== 渲染入口 ====================

/** 渲染闪卡界面（由 app.js switchTab 调用） */
function renderFlashcard() {
  buildWordQueue();
  if (FlashcardState.wordQueue.length === 0) {
    document.getElementById('flashcardContainer').innerHTML = `
      <div class="empty-state">
        <div class="empty-icon">📭</div>
        <div class="empty-text">生词本为空</div>
        <p class="text-secondary" style="margin-top:8px;">去词库添加单词到生词本吧</p>
      </div>`;
    return;
  }
  FlashcardState.currentIndex = 0;
  FlashcardState.isFlipped = false;
  FlashcardState.transitioning = false;
  renderCard();
}

/** 生成学习队列 */
function buildWordQueue() {
  let words;
  switch (FlashcardState.mode) {
    case 'random':
      // Fisher-Yates 洗牌
      words = [...AppState.wordbank];
      for (let i = words.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [words[i], words[j]] = [words[j], words[i]];
      }
      break;
    case 'wordbook':
      words = AppState.wordbank.filter(w => isInWordbook(w.word));
      break;
    default: // sequential
      words = [...AppState.wordbank];
  }
  FlashcardState.wordQueue = words;
}

/** 渲染单张闪卡 */
function renderCard() {
  const container = document.getElementById('flashcardContainer');
  if (!container) return;

  const total = FlashcardState.wordQueue.length;
  const current = FlashcardState.currentIndex;

  // 一轮学习完成
  if (current >= total) {
    const stats = getProgressStats();
    container.innerHTML = `
      <div class="empty-state">
        <div class="empty-icon">🎉</div>
        <div class="empty-text">本轮学习完成！</div>
        <p class="text-secondary" style="margin-top:8px;">已掌握 ${stats.known}/${stats.total} 词 (${stats.percent}%)</p>
        <button class="popup-btn primary" style="margin-top:20px;width:200px;" onclick="resetFlashcardRound()">再学一轮</button>
      </div>`;
    return;
  }

  const word = FlashcardState.wordQueue[current];
  const stats = getProgressStats();

  container.innerHTML = `
    <!-- 进度信息 -->
    <div class="flashcard-progress">
      <div class="progress-text">进度 ${current + 1}/${total} · 已掌握 ${stats.known}/${stats.total}</div>
      <div class="progress-bar">
        <div class="progress-fill" style="width:${stats.percent}%"></div>
      </div>
    </div>

    <!-- 模式选择 -->
    <div class="flashcard-mode">
      <button class="mode-btn${FlashcardState.mode === 'sequential' ? ' active' : ''}" onclick="setFlashcardMode('sequential')">顺序</button>
      <button class="mode-btn${FlashcardState.mode === 'random' ? ' active' : ''}" onclick="setFlashcardMode('random')">随机</button>
      <button class="mode-btn${FlashcardState.mode === 'wordbook' ? ' active' : ''}" onclick="setFlashcardMode('wordbook')">生词本</button>
    </div>

    <!-- 闪卡本体 -->
    <div class="flip-card" onclick="flipCard()">
      <div class="flip-card-inner${FlashcardState.isFlipped ? ' flipped' : ''}" id="flipCardInner">
        <!-- 正面：单词 -->
        <div class="flip-card-front">
          <div class="fc-word">${word.word}</div>
          <div class="fc-phonetic">${word.phonetic}</div>
          <div class="fc-hint">点击翻转查看释义</div>
        </div>
        <!-- 背面：释义 -->
        <div class="flip-card-back">
          <div class="fc-pos">${word.pos} ${word.pos_cn}</div>
          <div class="fc-def">${word.definitions.join('；')}</div>
          ${word.examples[0] ? `<div class="fc-example">${word.examples[0]}</div>` : ''}
        </div>
      </div>
    </div>

    <!-- 操作按钮 -->
    <div class="flashcard-actions">
      <button class="fc-btn no" onclick="handleFlashcardResult(false)" title="不认识">✕</button>
      <button class="fc-btn yes" onclick="handleFlashcardResult(true)" title="已掌握">✓</button>
    </div>
  `;
}

// ==================== 交互处理 ====================

/** 翻转卡片（3D CSS 动画） */
function flipCard() {
  FlashcardState.isFlipped = !FlashcardState.isFlipped;
  const inner = document.getElementById('flipCardInner');
  if (inner) inner.classList.toggle('flipped', FlashcardState.isFlipped);
  // 触觉反馈
  if (navigator.vibrate) navigator.vibrate(10);
}

/** 处理闪卡结果（认识/不认识）—— 标记不可撤销 */
function handleFlashcardResult(known) {
  if (FlashcardState.transitioning) return;
  FlashcardState.transitioning = true;

  const word = FlashcardState.wordQueue[FlashcardState.currentIndex];

  if (known) {
    markKnown(word.word);
    showToast(`✓ 已掌握: ${word.word}`);
  } else {
    markUnknown(word.word);
    showToast(`✕ 不认识: ${word.word}`);
  }

  // 300ms 后切换到下一词
  setTimeout(() => {
    FlashcardState.currentIndex++;
    FlashcardState.isFlipped = false;
    FlashcardState.transitioning = false;
    renderCard();
  }, 300);
}

/** 设置闪卡学习模式 */
function setFlashcardMode(mode) {
  FlashcardState.mode = mode;
  FlashcardState.currentIndex = 0;
  FlashcardState.isFlipped = false;
  FlashcardState.transitioning = false;
  buildWordQueue();

  if (FlashcardState.wordQueue.length === 0 && mode === 'wordbook') {
    showToast('生词本为空，请先添加单词');
    FlashcardState.mode = 'sequential';
    buildWordQueue();
  }

  renderCard();
}

/** 重新开始一轮学习 */
function resetFlashcardRound() {
  buildWordQueue();
  FlashcardState.currentIndex = 0;
  FlashcardState.isFlipped = false;
  FlashcardState.transitioning = false;
  renderCard();
}
