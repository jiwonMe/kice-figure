// Classic script so the gallery and analysis pages also work over file://.
function referenceSelect(trigger, choices = []) {
  const label = trigger.getAttribute("aria-label");
  const title = document.createElement("span");
  title.id = trigger.id + "-selection";
  trigger.append(title);
  trigger.dataset.selectTrigger = "";
  trigger.setAttribute("role", "combobox");
  trigger.setAttribute("aria-expanded", "false");
  trigger.setAttribute("aria-haspopup", "listbox");
  trigger.setAttribute("aria-describedby", title.id);

  const normalize = text => text.normalize("NFKC").toLowerCase();
  let items, dismiss;
  function set(value) {
    const item = items.find(row => row.value === value) ?? items[0];
    trigger.value = trigger.dataset.value = item?.value ?? "";
    trigger.title = title.textContent = item?.label ?? "항목 없음";
  }
  function replace(options, value = trigger.value) {
    dismiss?.();
    items = options.map(({label, value}) => {
      const text = normalize(label + " " + value).replace(/\s+/g, "");
      const initials = text.replace(/[가-힣]/g, syllable => syllable.normalize("NFD")[0]);
      return {label, value, text, initials};
    });
    trigger.disabled = !items.length;
    set(value);
  }
  replace(choices);

  function open(query = "") {
    if (dismiss || trigger.disabled) return;
    const popup = document.createElement("div");
    popup.dataset.selectPopup = "";
    popup.innerHTML = `<div class="ref-filter">
        <input type="text" role="searchbox" autocomplete="off" spellcheck="false">
        <button type="button" aria-label="검색어 지우기" tabindex="-1" hidden>×</button>
      </div><div role="listbox"></div><div role="status"></div>`;
    const input = popup.querySelector("input");
    const clear = popup.querySelector("button");
    const list = popup.querySelector('[role="listbox"]');
    const count = popup.querySelector('[role="status"]');
    list.id = trigger.id + "-options";
    list.setAttribute("aria-label", label);
    input.setAttribute("aria-label", label + " 검색");
    input.placeholder = label + " 검색";
    input.value = query;
    input.setAttribute("aria-controls", list.id);
    trigger.setAttribute("aria-controls", list.id);
    trigger.setAttribute("aria-expanded", "true");
    document.body.append(popup);

    const controller = new AbortController();
    const {signal} = controller;
    let active;
    function close(restore = false) {
      controller.abort();
      popup.remove();
      trigger.setAttribute("aria-expanded", "false");
      trigger.removeAttribute("aria-controls");
      dismiss = undefined;
      if (restore) trigger.focus({preventScroll: true});
    }
    dismiss = close;
    function position() {
      const view = window.visualViewport;
      const x = view?.offsetLeft ?? 0, y = view?.offsetTop ?? 0;
      const width = view?.width ?? document.documentElement.clientWidth;
      const height = view?.height ?? window.innerHeight;
      const box = trigger.getBoundingClientRect();
      const below = y + height - box.bottom - 12, above = box.top - y - 12;
      const flip = below < 340 && above > below;
      popup.style.width = Math.min(width - 16, Math.max(box.width, 280)) + "px";
      popup.style.maxHeight = Math.min(height - 16, 340, Math.max(144, flip ? above : below)) + "px";
      const top = flip ? box.top - 4 - popup.offsetHeight : box.bottom + 4;
      popup.style.left = Math.max(x + 8, Math.min(box.left, x + width - popup.offsetWidth - 8)) + "px";
      popup.style.top = Math.max(y + 8, Math.min(top, y + height - popup.offsetHeight - 8)) + "px";
    }
    function highlight(option, scroll = true) {
      if (active) delete active.dataset.active;
      active = option;
      if (!active) return input.removeAttribute("aria-activedescendant");
      active.dataset.active = "";
      input.setAttribute("aria-activedescendant", active.id);
      if (scroll) active.scrollIntoView({block: "nearest"});
    }
    function filter() {
      const terms = normalize(input.value).trim().split(/\s+/);
      const matches = items.filter(row => terms.every(term => row.text.includes(term) || row.initials.includes(term)));
      const options = matches.map(({label, value}, index) => {
        const option = document.createElement("div");
        option.setAttribute("role", "option");
        option.setAttribute("aria-selected", value === trigger.value);
        option.id = list.id + "-" + index;
        option.dataset.value = value;
        option.dataset.index = index;
        option.textContent = label;
        return option;
      });
      list.replaceChildren(...options);
      clear.hidden = !input.value;
      count.classList.toggle("ref-sr-only", !!options.length);
      count.textContent = options.length ? options.length + "개 항목" : "검색 결과가 없습니다";
      position();
      const selected = !terms[0] && list.querySelector('[aria-selected="true"]');
      highlight(selected || options[0]);
    }
    function choose(option) {
      if (!option) return;
      const changed = option.dataset.value !== trigger.value;
      set(option.dataset.value);
      close(true);
      if (changed) trigger.dispatchEvent(new Event("change", {bubbles: true}));
    }
    input.oninput = filter;
    clear.onmousedown = e => e.preventDefault();
    clear.onclick = () => {
      input.value = "";
      filter();
      input.focus({preventScroll: true});
    };
    input.onkeydown = e => {
      if (e.isComposing || e.keyCode === 229) return;
      if (e.key === "Tab") return close(true);
      if (e.key === "Escape" || e.key === "Enter") {
        e.preventDefault();
        return e.key === "Escape" ? close(true) : choose(active);
      }
      if (!active || e.ctrlKey || e.metaKey || e.altKey) return;
      switch (e.key) {
        case "ArrowDown": highlight(active.nextElementSibling || list.firstElementChild); break;
        case "ArrowUp": highlight(active.previousElementSibling || list.lastElementChild); break;
        case "PageUp":
        case "PageDown": {
          const page = Math.max(1, Math.floor(list.clientHeight / active.offsetHeight));
          const index = Number(active.dataset.index) + (e.key === "PageUp" ? -page : page);
          highlight(list.children[Math.max(0, Math.min(list.childElementCount - 1, index))]);
          break;
        }
        case "Home": if (input.value) return; highlight(list.firstElementChild); break;
        case "End": if (input.value) return; highlight(list.lastElementChild); break;
        default: return;
      }
      e.preventDefault();
    };
    list.onpointermove = e => {
      if (e.pointerType === "mouse" && e.target !== list && e.target !== active) highlight(e.target, false);
    };
    list.onmousedown = e => e.preventDefault();
    list.onclick = e => choose(e.target.closest('[role="option"]'));
    const outside = e => {
      if (!trigger.contains(e.target) && !popup.contains(e.target)) close();
    };
    document.addEventListener("pointerdown", outside, {signal, capture: true});
    document.addEventListener("focusin", outside, {signal});
    for (const target of [window, window.visualViewport]) {
      target?.addEventListener("resize", position, {signal});
      target?.addEventListener("scroll", position, {signal});
    }
    filter();
    input.focus({preventScroll: true});
  }

  trigger.onclick = () => dismiss ? dismiss(true) : open();
  trigger.onkeydown = e => {
    if (e.ctrlKey || e.altKey || e.metaKey || e.isComposing) return;
    const arrow = e.key === "ArrowDown" || e.key === "ArrowUp";
    if (!arrow && (e.key.length !== 1 || e.key === " ")) return;
    e.preventDefault();
    open(arrow ? "" : e.key);
  };
  return {set, replace};
}
