import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm';

const config = window.SUPABASE_CONFIG;
const setupNotice = document.querySelector('#setup-notice');
const statusMessage = document.querySelector('#admin-status');
const loginPanel = document.querySelector('#login-panel');
const loginForm = document.querySelector('#login-form');
const dashboard = document.querySelector('#dashboard');
const guideForm = document.querySelector('#guide-form');
const guideList = document.querySelector('#guide-admin-list');

if (!config || !config.url || !config.anonKey) {
  setupNotice.hidden = false;
  setupNotice.textContent =
    'Dashboard setup is incomplete. Add your Supabase Project URL and anon/public key to supabase-config.js, then follow the setup steps in README.md.';
  loginPanel.hidden = true;
} else {
  const supabase = createClient(config.url, config.anonKey);

  loginForm.addEventListener('submit', signIn);
  document.querySelector('#sign-out').addEventListener('click', signOut);
  document.querySelector('#new-guide').addEventListener('click', () => openGuideForm());
  document.querySelector('#cancel-guide').addEventListener('click', closeGuideForm);
  guideForm.addEventListener('submit', saveGuide);
  guideList.addEventListener('click', handleGuideAction);

  restoreSession();

  async function restoreSession() {
    const { data, error } = await supabase.auth.getSession();
    if (error) {
      showError(`Could not restore the sign-in session: ${error.message}`);
      return;
    }

    if (data.session) {
      await authorizeAdmin();
    }
  }

  async function signIn(event) {
    event.preventDefault();
    clearError();
    const submitButton = loginForm.querySelector('button[type="submit"]');
    submitButton.disabled = true;

    const { error } = await supabase.auth.signInWithPassword({
      email: document.querySelector('#login-email').value.trim(),
      password: document.querySelector('#login-password').value,
    });

    submitButton.disabled = false;
    if (error) {
      showError(`Sign-in failed: ${error.message}`);
      return;
    }

    await authorizeAdmin();
  }

  async function authorizeAdmin() {
    clearError();
    const { data, error } = await supabase.rpc('is_site_admin');
    if (error) {
      showError(`Could not verify admin access: ${error.message}`);
      return;
    }

    if (data !== true) {
      await supabase.auth.signOut();
      showError('This account is not authorized to manage the site.');
      return;
    }

    loginPanel.hidden = true;
    dashboard.hidden = false;
    await loadGuides();
  }

  async function signOut() {
    const { error } = await supabase.auth.signOut();
    if (error) {
      showError(`Could not sign out: ${error.message}`);
      return;
    }

    dashboard.hidden = true;
    loginPanel.hidden = false;
    guideList.replaceChildren();
    closeGuideForm();
    loginForm.reset();
    clearError();
  }

  async function loadGuides() {
    clearError();
    guideList.replaceChildren();

    const { data, error } = await supabase
      .from('guides')
      .select('id, title, category, summary, amazon_url, sort_order, is_published')
      .order('sort_order', { ascending: true });

    if (error) {
      showError(`Could not load guides: ${error.message}`);
      return;
    }

    if (data.length === 0) {
      const empty = document.createElement('p');
      empty.className = 'admin-notice';
      empty.textContent = 'No guides yet. Add one to get started.';
      guideList.append(empty);
      return;
    }

    guideList.append(...data.map(createGuideRow));
  }

  function createGuideRow(guide) {
    const article = document.createElement('article');
    article.className = 'guide-admin-card';

    const copy = document.createElement('div');
    const title = document.createElement('h3');
    title.textContent = guide.title;
    const details = document.createElement('p');
    details.textContent =
      `${categoryLabel(guide.category)} · ${guide.is_published ? 'Published' : 'Draft'} · Order ${guide.sort_order}`;
    copy.append(title, details);

    const actions = document.createElement('div');
    actions.className = 'dashboard-actions';
    actions.append(
      makeActionButton('Edit', 'edit', guide.id, 'button-secondary'),
      makeActionButton(guide.is_published ? 'Unpublish' : 'Publish', 'toggle', guide.id, 'button-secondary'),
      makeActionButton('Delete', 'delete', guide.id, 'button-secondary')
    );

    article.append(copy, actions);
    return article;
  }

  function makeActionButton(label, action, id, className) {
    const button = document.createElement('button');
    button.className = `button ${className}`;
    button.type = 'button';
    button.dataset.action = action;
    button.dataset.id = id;
    button.textContent = label;
    return button;
  }

  async function handleGuideAction(event) {
    const button = event.target.closest('button[data-action]');
    if (!button) return;

    const guideId = button.dataset.id;
    if (button.dataset.action === 'edit') {
      const { data, error } = await supabase
        .from('guides')
        .select('id, title, category, summary, amazon_url, sort_order, is_published')
        .eq('id', guideId)
        .single();

      if (error) {
        showError(`Could not load this guide: ${error.message}`);
        return;
      }
      openGuideForm(data);
      return;
    }

    if (button.dataset.action === 'toggle') {
      const { data, error: loadError } = await supabase
        .from('guides')
        .select('is_published')
        .eq('id', guideId)
        .single();

      if (loadError) {
        showError(`Could not load this guide: ${loadError.message}`);
        return;
      }

      const { error } = await supabase
        .from('guides')
        .update({ is_published: !data.is_published })
        .eq('id', guideId);

      if (error) {
        showError(`Could not update publication status: ${error.message}`);
        return;
      }
      await loadGuides();
      return;
    }

    if (button.dataset.action === 'delete' && window.confirm('Delete this guide permanently?')) {
      const { error } = await supabase.from('guides').delete().eq('id', guideId);
      if (error) {
        showError(`Could not delete this guide: ${error.message}`);
        return;
      }
      await loadGuides();
    }
  }

  function openGuideForm(guide) {
    clearError();
    guideForm.reset();
    document.querySelector('#guide-id').value = guide ? guide.id : '';
    document.querySelector('#guide-title').value = guide ? guide.title : '';
    document.querySelector('#guide-category').value = guide ? guide.category : 'electronics';
    document.querySelector('#guide-summary').value = guide ? guide.summary : '';
    document.querySelector('#guide-amazon-url').value = guide ? guide.amazon_url : '';
    document.querySelector('#guide-order').value = guide ? guide.sort_order : '10';
    document.querySelector('#guide-published').checked = guide ? guide.is_published : true;
    document.querySelector('#form-heading').textContent = guide ? 'Edit guide' : 'Add a guide';
    guideForm.hidden = false;
    document.querySelector('#guide-title').focus();
  }

  function closeGuideForm() {
    guideForm.hidden = true;
    guideForm.reset();
    document.querySelector('#guide-id').value = '';
  }

  async function saveGuide(event) {
    event.preventDefault();
    clearError();

    const title = document.querySelector('#guide-title').value.trim();
    const amazonUrl = document.querySelector('#guide-amazon-url').value.trim();
    let parsedUrl;
    try {
      parsedUrl = new URL(amazonUrl);
    } catch {
      showError('Enter a valid Amazon product or search URL.');
      return;
    }

    const host = parsedUrl.hostname.toLowerCase();
    const amazonDomains = [
      'amazon.com',
      'amazon.ca',
      'amazon.co.uk',
      'amazon.de',
      'amazon.es',
      'amazon.fr',
      'amazon.in',
      'amazon.it',
      'amazon.nl',
      'amazon.pl',
      'amazon.se',
      'amazon.sg',
      'amazon.co.jp',
      'amazon.com.au',
      'amazon.com.mx',
      'amazon.com.br',
      'amzn.to',
    ];
    const isAmazonHost = amazonDomains.some((domain) => host === domain || host.endsWith(`.${domain}`));

    if (parsedUrl.protocol !== 'https:' || !isAmazonHost) {
      showError('The destination must be an HTTPS Amazon URL.');
      return;
    }

    const guideId = document.querySelector('#guide-id').value;
    const guide = {
      slug: slugify(title),
      title,
      category: document.querySelector('#guide-category').value,
      summary: document.querySelector('#guide-summary').value.trim(),
      amazon_url: amazonUrl,
      sort_order: Number(document.querySelector('#guide-order').value),
      is_published: document.querySelector('#guide-published').checked,
    };

    const result = guideId
      ? await supabase.from('guides').update(guide).eq('id', guideId)
      : await supabase.from('guides').insert(guide);

    if (result.error) {
      showError(`Could not save guide: ${result.error.message}`);
      return;
    }

    closeGuideForm();
    await loadGuides();
  }

  function slugify(value) {
    return value
      .toLowerCase()
      .normalize('NFKD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '');
  }

  function categoryLabel(category) {
    return {
      electronics: 'Home electronics',
      kitchen: 'Kitchen & appliances',
      lifestyle: 'Everyday living',
    }[category] || category;
  }

  function showError(message) {
    statusMessage.hidden = false;
    statusMessage.textContent = message;
  }

  function clearError() {
    statusMessage.hidden = true;
    statusMessage.textContent = '';
  }
}
