document.addEventListener("DOMContentLoaded", () => {
  const sidebar = document.getElementById("sidebar");
  const menuToggle = document.getElementById("menuToggle");
  const overlay = document.getElementById("overlay");
  const categoryList = document.getElementById("categoryList");
  const contentArea = document.getElementById("contentArea");
  const tagSearch = document.getElementById("tagSearch");
  const clearSearch = document.getElementById("clearSearch");
  const footer = document.querySelector('footer');

  // Helper: scroll a sidebar item so it sits above the fixed footer
  function scrollItemAboveFooter(itemEl){
    if (!itemEl || !sidebar) return;
    const sidebarRect = sidebar.getBoundingClientRect();
    const itemRect = itemEl.getBoundingClientRect();
    const footerHeight = footer ? footer.getBoundingClientRect().height : 48;

    // Visible bottom of the sidebar (accounts for its set height)
    const sidebarVisibleBottom = sidebarRect.top + sidebar.clientHeight;
    const sidebarVisibleTop = sidebarRect.top;

    // If the item's bottom is below the visible bottom, scroll down so it becomes visible
    const deltaDown = itemRect.bottom - sidebarVisibleBottom;
    // If the item's top is above the visible top, scroll up so it becomes visible
    const deltaUp = itemRect.top - sidebarVisibleTop;

    const padding = 12; // extra spacing above footer or top
    const maxScroll = Math.max(0, sidebar.scrollHeight - sidebar.clientHeight);

    if (deltaDown > 0) {
      let newScroll = Math.min(maxScroll, Math.round(sidebar.scrollTop + deltaDown + padding));
      sidebar.scrollTo({ top: newScroll, behavior: 'smooth' });
    } else if (deltaUp < 0) {
      // deltaUp is negative when item is above; move up enough to show it with padding
      let newScroll = Math.max(0, Math.round(sidebar.scrollTop + deltaUp - padding));
      sidebar.scrollTo({ top: newScroll, behavior: 'smooth' });
    }
  }

  // If the last category group is open, ensure its last visible child sits above footer
  function ensureLastGroupVisibleIfNeeded(){
    const lastGroup = categoryList.lastElementChild;
    if (!lastGroup) return;
    const itemsContainer = lastGroup.querySelector('.category-items');
    if (!itemsContainer) return;
    if (itemsContainer.style.display === 'block'){
      const visibleItems = Array.from(itemsContainer.querySelectorAll('li')).filter(li => li.style.display !== 'none');
      const lastVisible = visibleItems.length ? visibleItems[visibleItems.length - 1] : null;
      scrollItemAboveFooter(lastVisible);
    }
  }

  function toggleSidebar(show) { if (!show) window.closeCollectionDrawer?.(); }

  // ===== Group Data by Category =====
  const grouped = {};
  DATA.forEach(item => {
    if (!grouped[item.category]) grouped[item.category] = [];
    grouped[item.category].push(item);
  });

  let openCategory = null; // Track open accordion
  let activeItemEl = null; // Track highlighted TOC item

  // ===== Build Sidebar =====
  Object.keys(grouped).forEach(category => {
    const group = document.createElement("div");
    group.classList.add("category-group");

    const title = document.createElement("div");
    title.classList.add("category-title");
    title.textContent = category;
    title.tabIndex=0; title.setAttribute("role","button"); title.addEventListener("keydown",e=>{if(e.key==="Enter"||e.key===" "){e.preventDefault();title.click()}});

    const ul = document.createElement("ul");
    ul.classList.add("category-items");

    grouped[category].forEach(item => {
      const li = document.createElement("li");
      li.textContent = item.title;
      li.tabIndex=0; li.setAttribute("role","button"); li.addEventListener("keydown",e=>{if(e.key==="Enter"||e.key===" "){e.preventDefault();li.click()}});
      li.addEventListener("click", () => {
        showContent(item);

        // Close sidebar on mobile
        toggleSidebar(false);

        // Highlight selected item
        if (activeItemEl) { activeItemEl.classList.remove("active-item"); activeItemEl.removeAttribute("aria-current"); }
        li.classList.add("active-item"); li.setAttribute("aria-current","true");
        activeItemEl = li;
      });
      ul.appendChild(li);
    });

    // Accordion — only one open
    title.addEventListener("click", () => {
      if (openCategory && openCategory !== ul) {
        openCategory.style.display = "none";
      }
      ul.style.display = ul.style.display === "block" ? "none" : "block";
      openCategory = ul.style.display === "block" ? ul : null;

      // If this is the last group and it was opened, ensure last child is visible above footer
      if (group === categoryList.lastElementChild && ul.style.display === 'block'){
        const visibleItems = Array.from(ul.querySelectorAll('li')).filter(li => li.style.display !== 'none');
        const lastVisible = visibleItems.length ? visibleItems[visibleItems.length - 1] : null;
        // give the browser a moment to lay out before scrolling
        requestAnimationFrame(() => scrollItemAboveFooter(lastVisible));
      }
    });

    group.appendChild(title);
    group.appendChild(ul);
    categoryList.appendChild(group);
  });

  // ===== Show Content =====
  function showContent(item) {
    contentArea.innerHTML = `
      <article class="collection-reading">
        <h2>${item.title}</h2>
        ${item.content}
        ${
          item.refs?.length
            ? `<h4>References</h4><ul>${item.refs
                .map(
                  ref =>
                    `<li><strong>${ref.term}:</strong> ${ref.desc}</li>`
                )
                .join("")}</ul>`
            : ""
        }
      </article>
    `;

    // Ensure any modal/sidebar no-scroll is cleared so the page can scroll
    document.body.classList.remove('no-scroll');

    // Defer scrolling until the browser has laid out the new content
    requestAnimationFrame(() => {
      window.scrollTo({ top: 0, behavior: "smooth" });
    });
  }

  // ===== Default: Load "About Discover" =====
  const defaultItem = DATA.find(i => i.id === "discover-intro");
  if (defaultItem) {
    showContent(defaultItem);
  }

  // Live filter for tag/title search input
  if (tagSearch) {
    // move doFilter into outer scope so clearSearch can call it
    const empty=document.createElement("p"); empty.className="collection-empty"; empty.textContent="No matching topics."; empty.hidden=true; categoryList.after(empty);
    const doFilter = () => {
      const query = tagSearch.value.toLowerCase().trim();

      // If the query is empty, collapse all categories and reset item visibility
      if (!query) {
        empty.hidden=true;
        document.querySelectorAll('.category-group').forEach(group=>group.hidden=false);
        document.querySelectorAll('.category-items li').forEach(li => li.style.display = 'block');
        document.querySelectorAll('.category-items').forEach(ul => ul.style.display = 'none');
        if (clearSearch) clearSearch.style.display = 'none';
        return;
      }

      document.querySelectorAll(".category-items li").forEach(li => {
        const title = li.textContent.toLowerCase();
        const item = DATA.find(x => x.title === li.textContent);
        const tags = item?.tags?.join(" ").toLowerCase() || "";

        // Match either title or tags
        const match = title.includes(query) || tags.includes(query);
        li.style.display = match ? "block" : "none";
      });

      // Show/hide entire category groups based on whether any item is visible
      document.querySelectorAll(".category-group").forEach(group => {
        const items = group.querySelectorAll("li");
        const anyVisible = Array.from(items).some(li => li.style.display !== "none");
        group.hidden=!anyVisible;
        group.querySelector(".category-items").style.display = anyVisible ? "block" : "none";
      });

      empty.hidden=Array.from(categoryList.children).some(group=>!group.hidden);
      // Toggle clear button visibility
      if (clearSearch) clearSearch.style.display = tagSearch.value ? "block" : "none";

      // ensure last group's open state is respected and scrolled if needed
      ensureLastGroupVisibleIfNeeded();
    };

    tagSearch.addEventListener("input", doFilter);

    if (clearSearch) {
      clearSearch.addEventListener("click", () => {
        tagSearch.value = "";
        doFilter();
        tagSearch.focus();
      });
    }
  }
});
