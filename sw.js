/**
 * Ogden 词汇 PWA — Service Worker
 * 策略：安装时全量缓存所有静态资源（Cache-First）
 * 确保离线状态下全部功能可用
 */

// 缓存名称（含版本号）
const CACHE_NAME = 'ogden-vocab-v1';

// 需要缓存的所有文件列表
const CACHE_FILES = [
  './',
  './index.html',
  './manifest.json',
  './css/style.css',
  './css/components.css',
  './js/app.js',
  './js/wordbank.js',
  './js/flashcard.js',
  './js/reader.js',
  './data/ogden-850.json',
  './data/articles.json',
  './assets/icon-192.png',
  './assets/icon-512.png'
];

// ==================== 安装事件：预缓存所有文件 ====================

self.addEventListener('install', (event) => {
  console.log('[SW] 安装中...');
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(cache => {
        console.log('[SW] 开始缓存所有文件');
        return cache.addAll(CACHE_FILES);
      })
      .then(() => {
        console.log('[SW] 安装完成，所有文件已缓存');
        return self.skipWaiting();
      })
      .catch(err => {
        console.warn('[SW] 部分文件缓存失败（可能尚未创建）:', err);
      })
  );
});

// ==================== 激活事件：清理旧缓存 ====================

self.addEventListener('activate', (event) => {
  console.log('[SW] 激活');
  event.waitUntil(
    caches.keys().then(cacheNames => {
      return Promise.all(
        cacheNames
          .filter(name => name !== CACHE_NAME)
          .map(name => {
            console.log('[SW] 清理旧缓存:', name);
            return caches.delete(name);
          })
      );
    }).then(() => self.clients.claim())
  );
});

// ==================== 请求拦截：Cache-First ====================

self.addEventListener('fetch', (event) => {
  event.respondWith(
    caches.match(event.request).then(cachedResponse => {
      if (cachedResponse) {
        return cachedResponse;
      }
      return fetch(event.request).then(response => {
        if (!response || response.status !== 200 || response.type !== 'basic') {
          return response;
        }
        const responseClone = response.clone();
        caches.open(CACHE_NAME).then(cache => {
          cache.put(event.request, responseClone);
        });
        return response;
      }).catch(() => {
        // 网络不可用且无缓存——对 HTML 请求返回默认页面
        if (event.request.mode === 'navigate') {
          return caches.match('./index.html');
        }
      });
    })
  );
});
