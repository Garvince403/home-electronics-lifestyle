const navToggle = document.querySelector('.nav-toggle');
const siteNav = document.querySelector('.site-nav');
const searchInput = document.querySelector('#guide-search');
const filterButtons = document.querySelectorAll('.filter-chip');
const noResults = document.querySelector('#no-results');
const year = document.querySelector('#year');

let activeFilter = 'all';

if (year) {
  year.textContent = new Date().getFullYear();
}

if (navToggle && siteNav) {
  navToggle.addEventListener('click', () => {
    const isOpen = siteNav.classList.toggle('is-open');
    navToggle.setAttribute('aria-expanded', String(isOpen));
    navToggle.setAttribute('aria-label', isOpen ? 'Close menu' : 'Open menu');
  });

  siteNav.querySelectorAll('a').forEach((link) => {
    link.addEventListener('click', () => {
      siteNav.classList.remove('is-open');
      navToggle.setAttribute('aria-expanded', 'false');
      navToggle.setAttribute('aria-label', 'Open menu');
    });
  });
}

function updateGuides() {
  const query = searchInput ? searchInput.value.trim().toLowerCase() : '';
  const guideCards = document.querySelectorAll('.guide-card[data-category]');
  let visibleCount = 0;

  guideCards.forEach((card) => {
    const matchesCategory = activeFilter === 'all' || card.dataset.category === activeFilter;
    const matchesSearch = !query || card.dataset.search.includes(query) ||
      card.textContent.toLowerCase().includes(query);
    const isVisible = matchesCategory && matchesSearch;

    card.hidden = !isVisible;
    if (isVisible) visibleCount += 1;
  });

  if (noResults) {
    noResults.hidden = visibleCount > 0;
  }
}

document.addEventListener('guides:updated', updateGuides);

filterButtons.forEach((button) => {
  button.addEventListener('click', () => {
    activeFilter = button.dataset.filter;

    filterButtons.forEach((filterButton) => {
      const isActive = filterButton === button;
      filterButton.classList.toggle('is-active', isActive);
      filterButton.setAttribute('aria-pressed', String(isActive));
    });

    updateGuides();
  });
});

document.querySelectorAll('[data-category-link]').forEach((link) => {
  link.addEventListener('click', () => {
    const category = link.dataset.categoryLink;
    const matchingButton = document.querySelector(`.filter-chip[data-filter="${category}"]`);

    if (matchingButton) {
      matchingButton.click();
    }
  });
});

if (searchInput) {
  searchInput.addEventListener('input', updateGuides);

  document.addEventListener('keydown', (event) => {
    if (event.key === '/' && document.activeElement !== searchInput) {
      event.preventDefault();
      searchInput.focus();
    }

    if (event.key === 'Escape' && document.activeElement === searchInput) {
      searchInput.value = '';
      updateGuides();
      searchInput.blur();
    }
  });
}
