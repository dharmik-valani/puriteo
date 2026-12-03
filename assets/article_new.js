/**
 * Standalone JavaScript for Article New Template (article_new).
 * Scoped strictly to [data-an-root] elements so it never interferes with
 * existing theme blog/article sections or global theme.js hooks.
 */
(function () {
  'use strict';

  function slugify(text, usedIds) {
    var base = (text || '')
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9\s-]/g, '')
      .replace(/\s+/g, '-')
      .replace(/-+/g, '-')
      .replace(/^-|-$/g, '') || 'section';

    var candidate = 'an-' + base;
    var index = 2;
    while (usedIds[candidate] || document.getElementById(candidate)) {
      candidate = 'an-' + base + '-' + index;
      index += 1;
    }
    usedIds[candidate] = true;
    return candidate;
  }

  function wrapTables(contentEl) {
    if (!contentEl) return;
    var tables = contentEl.querySelectorAll('table');
    tables.forEach(function (table) {
      var wrap = table.closest('.an-table-wrap, .pt-tw');
      if (!wrap) {
        wrap = document.createElement('div');
        wrap.className = 'an-table-wrap';
        table.parentNode.insertBefore(wrap, table);
        wrap.appendChild(table);
      }

      var firstRow = table.querySelector('tr');
      var colCount = firstRow ? firstRow.children.length : 0;
      if (colCount >= 4 || table.scrollWidth > wrap.clientWidth) {
        wrap.classList.add('is-wide');
      }
    });
  }

  function convertHeadingGroupToAccordion(h3List) {
    h3List.forEach(function (h3) {
      if (!h3.parentNode || h3.closest('details')) return;

      var details = document.createElement('details');
      details.className = 'an-faq-item';

      var summary = document.createElement('summary');
      summary.innerHTML = h3.innerHTML;
      details.appendChild(summary);

      var body = document.createElement('div');
      body.className = 'an-faq-body';

      var cursor = h3.nextElementSibling;
      while (cursor && !/^H[1-3]$/.test(cursor.tagName) && cursor.tagName !== 'SECTION' && cursor.tagName !== 'FOOTER' && cursor.tagName !== 'ASIDE' && cursor.tagName !== 'DETAILS') {
        var next = cursor.nextElementSibling;
        body.appendChild(cursor);
        cursor = next;
      }

      if (body.children.length) {
        details.appendChild(body);
        h3.parentNode.replaceChild(details, h3);
      }
    });
  }

  function transformFaqAccordions(contentEl) {
    if (!contentEl) return;

    // 1. Convert any explicit .pt-faq or .an-faq containers
    contentEl.querySelectorAll('.pt-faq, .an-faq').forEach(function (faqContainer) {
      var headings = [].slice.call(faqContainer.querySelectorAll('h3'));
      convertHeadingGroupToAccordion(headings);
    });

    // 2. Convert standard Shopify rich-text FAQ sections (<h2>Frequently asked questions</h2> + <h3>/<p>)
    contentEl.querySelectorAll('h2').forEach(function (h2) {
      if (h2.closest('.pt-faq, .an-faq')) return;
      var text = (h2.textContent || '').toLowerCase();
      if (text.indexOf('frequently asked') === -1 && text.indexOf('faq') === -1) return;

      var parentSection = h2.closest('section');
      if (parentSection) {
        convertHeadingGroupToAccordion([].slice.call(parentSection.querySelectorAll('h3')));
        return;
      }

      var headings = [];
      var cursor = h2.nextElementSibling;
      while (cursor && cursor.tagName !== 'H2' && cursor.tagName !== 'SECTION' && cursor.tagName !== 'FOOTER' && cursor.tagName !== 'ASIDE') {
        if (cursor.tagName === 'H3') {
          headings.push(cursor);
        }
        cursor = cursor.nextElementSibling;
      }
      convertHeadingGroupToAccordion(headings);
    });
  }

  function buildTableOfContents(root) {
    var tocNav = root.querySelector('[data-an-toc]');
    var tocList = root.querySelector('[data-an-toc-list]');
    var contentEl = root.querySelector('[data-an-content]');
    if (!tocNav || !tocList || !contentEl) return;

    var usedIds = {};
    var targets = [];

    var contentHeadings = contentEl.querySelectorAll('h2');
    contentHeadings.forEach(function (h2) {
      if (h2.closest('.an-refs') || h2.dataset.anTocIgnore === 'true') return;
      var text = (h2.textContent || '').trim();
      if (!text) return;

      var parentSection = h2.closest('section[id]');
      var targetEl = parentSection || h2;
      if (!targetEl.id) {
        targetEl.id = slugify(text, usedIds);
      } else {
        usedIds[targetEl.id] = true;
      }

      targets.push({ id: targetEl.id, label: text, el: targetEl });
    });

    var extraHeadings = root.querySelectorAll('[data-an-toc-heading]');
    extraHeadings.forEach(function (heading) {
      var text = (heading.textContent || '').trim();
      if (!text) return;
      var parentSection = heading.closest('section[id]');
      var targetEl = parentSection || heading;
      if (!targetEl.id) {
        targetEl.id = slugify(text, usedIds);
      } else {
        usedIds[targetEl.id] = true;
      }
      targets.push({ id: targetEl.id, label: text, el: targetEl });
    });

    if (!targets.length) {
      tocNav.setAttribute('hidden', '');
      return;
    }

    tocList.innerHTML = '';
    var linkMap = {};

    targets.forEach(function (item, idx) {
      var li = document.createElement('li');
      var a = document.createElement('a');
      a.href = '#' + item.id;
      a.textContent = item.label;
      if (idx === 0) a.classList.add('is-active');
      li.appendChild(a);
      tocList.appendChild(li);
      linkMap[item.id] = a;
    });

    tocNav.removeAttribute('hidden');

    if ('IntersectionObserver' in window) {
      var links = Object.keys(linkMap).map(function (key) {
        return linkMap[key];
      });

      var io = new IntersectionObserver(
        function (entries) {
          entries.forEach(function (entry) {
            if (!entry.isIntersecting) return;
            var activeId = entry.target.id;
            links.forEach(function (link) {
              link.classList.toggle('is-active', link.getAttribute('href') === '#' + activeId);
            });
          });
        },
        { rootMargin: '0px 0px -70% 0px' }
      );

      targets.forEach(function (item) {
        io.observe(item.el);
      });
    }
  }

  function handleAddToCart(root) {
    root.addEventListener('click', function (event) {
      var btn = event.target.closest('[data-an-add-to-cart]');
      if (!btn || btn.disabled) return;

      var variantId = btn.getAttribute('data-variant-id');
      if (!variantId) return;

      event.preventDefault();
      var originalText = btn.textContent;
      var addedLabel = btn.getAttribute('data-added-text') || 'Added!';
      var productUrl = btn.getAttribute('data-product-url');

      btn.classList.add('is-loading');
      btn.setAttribute('aria-busy', 'true');

      var rootPath = (window.Shopify && window.Shopify.routes && window.Shopify.routes.root) || '/';

      fetch(rootPath + 'cart/add.js', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json'
        },
        body: JSON.stringify({
          id: Number(variantId),
          quantity: 1
        })
      })
        .then(function (res) {
          if (!res.ok) throw new Error('Add to cart failed');
          return res.json();
        })
        .then(function () {
          return fetch(rootPath + 'cart.js', { headers: { Accept: 'application/json' } }).then(function (r) {
            return r.json();
          });
        })
        .then(function (cart) {
          document.querySelectorAll('[data-cart-count]').forEach(function (el) {
            el.textContent = cart.item_count;
          });

          if (window.quick_cart && window.quick_cart.show && window.halo && typeof window.halo.updateSidebarCart === 'function') {
            document.body.classList.add('cart-sidebar-show');
            window.halo.updateSidebarCart(cart);
          }

          btn.textContent = addedLabel;
          setTimeout(function () {
            btn.textContent = originalText;
          }, 1800);
        })
        .catch(function () {
          if (productUrl) {
            window.location.href = productUrl;
          }
        })
        .finally(function () {
          btn.classList.remove('is-loading');
          btn.removeAttribute('aria-busy');
        });
    });
  }

  function initRoot(root) {
    if (!root || root.dataset.anInitialized === 'true') return;
    root.dataset.anInitialized = 'true';

    var contentEl = root.querySelector('[data-an-content]');
    transformFaqAccordions(contentEl);
    wrapTables(contentEl);
    buildTableOfContents(root);
    handleAddToCart(root);
  }

  function initAll() {
    document.querySelectorAll('[data-an-root]').forEach(initRoot);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initAll);
  } else {
    initAll();
  }

  document.addEventListener('shopify:section:load', function (event) {
    if (!event.target) return;
    event.target.querySelectorAll('[data-an-root]').forEach(function (root) {
      root.dataset.anInitialized = 'false';
      initRoot(root);
    });
  });
})();
