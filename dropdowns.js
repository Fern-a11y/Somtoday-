/* Som++ stable dropdowns: a button-driven listbox instead of native select popups.
   SOMtoday's focus/overlay handling can dismiss native popups on pointer release.
   Keep the original select as the value/change source for existing module code. */
(() => {
  'use strict';
  if (window.__SCE_DROPDOWNS__) return;

  const mounted = new WeakMap();
  const byTrigger = new WeakMap();
  let openInstance = null;
  let nextId = 0;
  const esc = (s) => String(s == null ? '' : s)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');

  function close(instance = openInstance) {
    if (!instance || !instance.open) return;
    instance.open = false;
    instance.menu.hidden = true;
    instance.trigger.setAttribute('aria-expanded', 'false');
    instance.trigger.classList.remove('is-open');
    if (openInstance === instance) openInstance = null;
  }

  function place(instance) {
    if (!instance.open || !instance.menu.isConnected) return;
    const r = instance.trigger.getBoundingClientRect();
    const gap = 5;
    const maxHeight = Math.min(280, Math.max(140, window.innerHeight - 24));
    instance.menu.style.maxHeight = `${maxHeight}px`;
    instance.menu.style.minWidth = `${Math.min(Math.max(r.width, 150), window.innerWidth - 24)}px`;
    instance.menu.style.width = `${Math.min(Math.max(r.width, 190), window.innerWidth - 24)}px`;
    const menuHeight = Math.min(instance.menu.scrollHeight || maxHeight, maxHeight);
    const below = window.innerHeight - r.bottom - gap;
    const above = r.top - gap;
    const top = below >= Math.min(menuHeight, 180) || below >= above
      ? Math.min(window.innerHeight - menuHeight - 12, r.bottom + gap)
      : Math.max(12, r.top - menuHeight - gap);
    const left = Math.max(12, Math.min(r.left, window.innerWidth - instance.menu.offsetWidth - 12));
    instance.menu.style.left = `${Math.round(left)}px`;
    instance.menu.style.top = `${Math.round(top)}px`;
  }

  function selectedLabel(select) {
    const opt = select.options[select.selectedIndex] || select.options[0];
    return opt ? opt.textContent.trim() : 'Kies…';
  }

  function refresh(instance) {
    if (!instance) return;
    const { select, menu, trigger } = instance;
    const options = [...select.options];
    const labelNode = trigger.querySelector('.sce-dd-value');
    if (labelNode) labelNode.textContent = selectedLabel(select);
    trigger.disabled = select.disabled || !options.length;
    trigger.setAttribute('aria-label', select.getAttribute('aria-label') || selectedLabel(select));
    menu.innerHTML = options.map((option, i) => {
      const value = esc(option.value);
      const label = esc(option.textContent.trim());
      const selected = option.value === select.value;
      return `<button type="button" class="sce-dd-option" role="option" aria-selected="${selected}" data-index="${i}" data-value="${value}"${option.disabled ? ' disabled' : ''}>${label}${selected ? '<span aria-hidden="true">✓</span>' : ''}</button>`;
    }).join('');
    if (instance.open) {
      place(instance);
      const current = menu.querySelector('[aria-selected="true"]');
      if (current && instance.keyboardOpen) current.focus({ preventScroll: true });
    }
  }

  function mount(select) {
    if (!select || select.tagName !== 'SELECT') return null;
    if (mounted.has(select)) return mounted.get(select);
    const parent = select.parentNode;
    if (!parent) return null;

    const wrapper = document.createElement('span');
    wrapper.className = 'sce-dd';
    wrapper.dataset.sceDropdown = '1';
    wrapper.style.maxWidth = getComputedStyle(select).maxWidth || '';
    parent.insertBefore(wrapper, select);
    wrapper.appendChild(select);

    const trigger = document.createElement('button');
    trigger.type = 'button';
    trigger.className = 'sce-dd-trigger';
    trigger.setAttribute('aria-haspopup', 'listbox');
    trigger.setAttribute('aria-expanded', 'false');
    trigger.setAttribute('aria-label', select.getAttribute('aria-label') || 'Keuze');
    trigger.setAttribute('aria-controls', `sce-dd-menu-${++nextId}`);
    trigger.innerHTML = `<span class="sce-dd-value"></span><svg viewBox="0 0 20 20" aria-hidden="true"><path d="m5 7 5 5 5-5"/></svg>`;
    const value = trigger.querySelector('.sce-dd-value');
    trigger.replaceChildren(value, (() => {
      const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      svg.setAttribute('viewBox', '0 0 20 20');
      svg.setAttribute('aria-hidden', 'true');
      svg.innerHTML = '<path d="m5 7 5 5 5-5"/>';
      return svg;
    })());

    const menu = document.createElement('div');
    menu.className = 'sce-dd-menu';
    menu.id = trigger.getAttribute('aria-controls');
    menu.setAttribute('role', 'listbox');
    menu.setAttribute('aria-label', select.getAttribute('aria-label') || 'Kies een optie');
    menu.hidden = true;
    document.body.appendChild(menu);

    select.classList.add('sce-dd-source');
    select.tabIndex = -1;
    select.setAttribute('aria-hidden', 'true');
    select.setAttribute('data-sce-dropdown-source', '1');
    wrapper.insertBefore(trigger, select);

    const instance = { select, wrapper, trigger, menu, open: false, keyboardOpen: false };
    mounted.set(select, instance);
    byTrigger.set(trigger, instance);
    refresh(instance);

    const open = (keyboard = false) => {
      if (trigger.disabled) return;
      if (openInstance && openInstance !== instance) close(openInstance);
      instance.open = true;
      instance.keyboardOpen = keyboard;
      openInstance = instance;
      /* Give the popup the topmost stacking position even if its source
         control was mounted before the containing dialog was appended. */
      document.body.appendChild(menu);
      refresh(instance);
      menu.hidden = false;
      trigger.setAttribute('aria-expanded', 'true');
      trigger.classList.add('is-open');
      place(instance);
      if (keyboard) {
        const current = menu.querySelector('[aria-selected="true"]') || menu.querySelector('[role="option"]:not(:disabled)');
        current?.focus({ preventScroll: true });
      }
    };

    trigger.addEventListener('keydown', (event) => {
      if (event.key === 'Escape' && instance.open) {
        event.preventDefault();
        event.stopPropagation();
        close(instance);
        return;
      }
      if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
        event.preventDefault();
        open(true);
      }
    });
    menu.addEventListener('keydown', (event) => {
      const options = [...menu.querySelectorAll('[role="option"]:not(:disabled)')];
      const index = options.indexOf(document.activeElement);
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        close(instance);
        trigger.focus({ preventScroll: true });
      } else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
        event.preventDefault();
        const delta = event.key === 'ArrowDown' ? 1 : -1;
        options[(index + delta + options.length) % options.length]?.focus({ preventScroll: true });
      } else if (event.key === 'Home' || event.key === 'End') {
        event.preventDefault();
        (event.key === 'Home' ? options[0] : options[options.length - 1])?.focus({ preventScroll: true });
      } else if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        document.activeElement?.click();
      } else if (event.key === 'Tab') {
        close(instance);
      }
    });

    const observer = new MutationObserver(() => refresh(instance));
    observer.observe(select, { childList: true, subtree: true, attributes: true, attributeFilter: ['disabled', 'selected', 'label', 'value'] });
    instance.refresh = () => refresh(instance);
    instance.isOpen = () => instance.open;
    instance.openMenu = open;
    instance.close = () => close(instance);
    return instance;
  }

  /* Own trigger and option clicks at window capture: this runs before
     SOMtoday's document-level click/focus handlers can swallow or rerender
     them. It still responds to the completed click event, never to press/hold. */
  window.addEventListener('click', (event) => {
    const path = typeof event.composedPath === 'function' ? event.composedPath() : [];
    const trigger = path.find((node) => node && node.nodeType === 1 && node.classList?.contains('sce-dd-trigger'));
    const triggerInstance = trigger && byTrigger.get(trigger);
    if (triggerInstance) {
      event.stopImmediatePropagation();
      if (triggerInstance.open) close(triggerInstance);
      else triggerInstance.openMenu(false);
      return;
    }

    const instance = openInstance;
    if (!instance) return;
    const option = path.find((node) => node && node.nodeType === 1 && node.classList?.contains('sce-dd-option'));
    if (!option || !instance.menu.contains(option)) return;
    event.stopImmediatePropagation();
    if (option.disabled) return;
    const selected = instance.select.options[Number(option.dataset.index)];
    if (!selected) return;
    instance.select.value = selected.value;
    refresh(instance);
    close(instance);
    instance.select.dispatchEvent(new Event('input', { bubbles: true }));
    instance.select.dispatchEvent(new Event('change', { bubbles: true }));
    instance.trigger.focus({ preventScroll: true });
  }, true);

  /* Dismiss only after a complete outside click, in the bubble phase. The
     composed path also covers shadow-DOM retargeting. */
  document.addEventListener('click', (event) => {
    if (!openInstance) return;
    const path = typeof event.composedPath === 'function' ? event.composedPath() : [];
    if (
      openInstance.wrapper.contains(event.target) ||
      openInstance.menu.contains(event.target) ||
      path.includes(openInstance.wrapper) ||
      path.includes(openInstance.menu)
    ) return;
    close(openInstance);
  });
  window.addEventListener('resize', () => openInstance && place(openInstance), { passive: true });
  window.addEventListener('scroll', () => openInstance && place(openInstance), { passive: true, capture: true });

  window.__SCE_DROPDOWNS__ = {
    mount,
    refresh(select) { return refresh(mounted.get(select)); },
    closeAll: () => close(openInstance),
    status: () => ({ open: !!openInstance, label: openInstance ? openInstance.select.getAttribute('aria-label') : '' }),
  };
})();
