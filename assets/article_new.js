(() => {
  const initArticleNew = (root) => {
    if (!root || root.dataset.articleNewInitialized === 'true') return;
    root.dataset.articleNewInitialized = 'true';

    // Add any article_new-specific interactions strictly scoped to `root`.
  };

  document.addEventListener('DOMContentLoaded', () => {
    document.querySelectorAll('[data-article-new-root]').forEach(initArticleNew);
  });

  document.addEventListener('shopify:section:load', (event) => {
    const root = event.target.querySelector('[data-article-new-root]');
    if (root) initArticleNew(root);
  });
})();
