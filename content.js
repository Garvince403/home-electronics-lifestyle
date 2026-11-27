import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm';

const config = window.SUPABASE_CONFIG;
const guideGrid = document.querySelector('#guide-grid');
const contentStatus = document.querySelector('#content-status');
const categoryLabels = {
  electronics: 'Home electronics',
  kitchen: 'Kitchen & appliances',
  lifestyle: 'Everyday living',
};

if (config && config.url && config.anonKey && guideGrid) {
  const supabase = createClient(config.url, config.anonKey);

  loadPublishedGuides();

  async function loadPublishedGuides() {
    try {
      const { data, error } = await supabase
        .from('guides')
        .select('id, title, category, summary, amazon_url')
        .eq('is_published', true)
        .order('sort_order', { ascending: true });

      if (error) {
        throw error;
      }

      guideGrid.replaceChildren(...data.map(createGuideCard));
      if (contentStatus) {
        contentStatus.hidden = data.length > 0;
        contentStatus.textContent = data.length > 0
          ? ''
          : 'There are no published guides yet. Add and publish guides in the admin dashboard.';
      }
      document.dispatchEvent(new CustomEvent('guides:updated'));
    } catch (error) {
      console.error('Unable to load published guides from Supabase.', error);
      if (contentStatus) {
        contentStatus.hidden = false;
        contentStatus.textContent =
          'Live guides could not be loaded from Supabase. Showing the starter guides instead; check the project settings, database schema, and access policies.';
      }
    }
  }

  function createGuideCard(guide, index) {
    const article = document.createElement('article');
    article.className = 'guide-card';
    article.dataset.category = guide.category;
    article.dataset.search = `${guide.title} ${guide.category} ${guide.summary}`.toLowerCase();

    const visual = document.createElement('div');
    visual.className = `card-visual managed-visual visual-${guide.category}`;

    const kicker = document.createElement('span');
    kicker.className = 'card-kicker';
    kicker.textContent = `A THOUGHTFUL PICK  ${String(index + 1).padStart(2, '0')}`;

    const symbol = document.createElement('span');
    symbol.className = 'managed-symbol';
    symbol.setAttribute('aria-hidden', 'true');
    symbol.textContent = guide.category === 'electronics' ? '⌁' : guide.category === 'kitchen' ? '✳' : '◉';

    const caption = document.createElement('span');
    caption.className = 'visual-caption';
    caption.textContent = 'A PRACTICAL PLACE TO START';
    visual.append(kicker, symbol, caption);

    const copy = document.createElement('div');
    copy.className = 'card-copy';

    const category = document.createElement('p');
    category.className = 'card-meta';
    category.textContent = categoryLabels[guide.category] || guide.category;

    const title = document.createElement('h3');
    title.textContent = guide.title;

    const summary = document.createElement('p');
    summary.textContent = guide.summary;

    const link = document.createElement('a');
    link.className = 'card-link amazon-link';
    link.href = guide.amazon_url;
    link.target = '_blank';
    link.rel = 'sponsored nofollow noopener noreferrer';
    link.append(document.createTextNode('Explore on Amazon '));

    const arrow = document.createElement('span');
    arrow.setAttribute('aria-hidden', 'true');
    arrow.textContent = '↗';
    link.append(arrow);

    copy.append(category, title, summary, link);
    article.append(visual, copy);
    return article;
  }
}
