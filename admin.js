import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm';

const config = window.SUPABASE_CONFIG;
const setupNotice = document.querySelector('#setup-notice');
const statusMessage = document.querySelector('#admin-status');
const loginPanel = document.querySelector('#login-panel');
const loginForm = document.querySelector('#login-form');
const dashboard = document.querySelector('#dashboard');
const guideForm = document.querySelector('#guide-form');
const guideList = document.querySelector('#guide-admin-list');
const productForm = document.querySelector('#product-form');
const productList = document.querySelector('#product-admin-list');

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
  document.querySelector('#new-product').addEventListener('click', () => openProductForm());
  document.querySelector('#cancel-guide').addEventListener('click', closeGuideForm);
  document.querySelector('#cancel-product').addEventListener('click', closeProductForm);
  guideForm.addEventListener('submit', saveGuide);
  productForm.addEventListener('submit', saveProduct);
  guideList.addEventListener('click', handleGuideAction);
  productList.addEventListener('click', handleProductAction);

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
    await loadProducts();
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
    productList.replaceChildren();
    closeGuideForm();
    closeProductForm();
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

  async function loadProducts() {
    productList.replaceChildren();

    const { data, error } = await supabase
      .from('products')
      .select('id, title, category, summary, amazon_url, sort_order, is_published')
      .order('sort_order', { ascending: true });

    if (error) {
      showError(`Could not load product picks: ${error.message}`);
      return;
    }

    if (data.length === 0) {
      const empty = document.createElement('p');
      empty.className = 'admin-notice';
      empty.textContent = 'No product picks yet. Add a manually selected item to feature it on the homepage.';
      productList.append(empty);
      return;
    }

    productList.append(...data.map(createProductRow));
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

  function createProductRow(product) {
    const article = document.createElement('article');
    article.className = 'guide-admin-card';

    const copy = document.createElement('div');
    const title = document.createElement('h3');
    title.textContent = product.title;
    const details = document.createElement('p');
    details.textContent =
      `${categoryLabel(product.category)} · ${product.is_published ? 'Published' : 'Draft'} · Order ${product.sort_order}`;
    copy.append(title, details);

    const actions = document.createElement('div');
    actions.className = 'dashboard-actions';
    actions.append(
      makeActionButton('Edit', 'product-edit', product.id, 'button-secondary'),
      makeActionButton(product.is_published ? 'Unpublish' : 'Publish', 'product-toggle', product.id, 'button-secondary'),
      makeActionButton('Delete', 'product-delete', product.id, 'button-secondary')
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

  async function handleProductAction(event) {
    const button = event.target.closest('button[data-action]');
    if (!button) return;

    clearError();
    const productId = button.dataset.id;
    if (button.dataset.action === 'product-edit') {
      const { data, error } = await supabase
        .from('products')
        .select('id, title, category, summary, amazon_url, sort_order, is_published')
        .eq('id', productId)
        .single();

      if (error) {
        showError(`Could not load this product pick: ${error.message}`);
        return;
      }
      openProductForm(data);
      return;
    }

    if (button.dataset.action === 'product-toggle') {
      const { data, error: loadError } = await supabase
        .from('products')
        .select('is_published')
        .eq('id', productId)
        .single();

      if (loadError) {
        showError(`Could not load this product pick: ${loadError.message}`);
        return;
      }

      const { error } = await supabase
        .from('products')
        .update({ is_published: !data.is_published })
        .eq('id', productId);

      if (error) {
        showError(`Could not update product publication status: ${error.message}`);
        return;
      }
      await loadProducts();
      return;
    }

    if (button.dataset.action === 'product-delete' && window.confirm('Delete this product pick permanently?')) {
      const { error } = await supabase.from('products').delete().eq('id', productId);
      if (error) {
        showError(`Could not delete this product pick: ${error.message}`);
        return;
      }
      await loadProducts();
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
    if (!isAmazonUrl(amazonUrl)) {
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

  function openProductForm(product) {
    clearError();
    productForm.reset();
    document.querySelector('#product-id').value = product ? product.id : '';
    document.querySelector('#product-title').value = product ? product.title : '';
    document.querySelector('#product-category').value = product ? product.category : 'electronics';
    document.querySelector('#product-summary').value = product ? product.summary : '';
    document.querySelector('#product-amazon-url').value = product ? product.amazon_url : '';
    document.querySelector('#product-order').value = product ? product.sort_order : '10';
    document.querySelector('#product-published').checked = product ? product.is_published : true;
    document.querySelector('#product-form-heading').textContent =
      product ? 'Edit product pick' : 'Add a product pick';
    productForm.hidden = false;
    document.querySelector('#product-title').focus();
  }

  function closeProductForm() {
    productForm.hidden = true;
    productForm.reset();
    document.querySelector('#product-id').value = '';
  }

  async function saveProduct(event) {
    event.preventDefault();
    clearError();

    const title = document.querySelector('#product-title').value.trim();
    const amazonUrl = document.querySelector('#product-amazon-url').value.trim();
    if (!isAmazonUrl(amazonUrl)) {
      showError('The destination must be an HTTPS Amazon URL.');
      return;
    }

    const productId = document.querySelector('#product-id').value;
    const product = {
      slug: slugify(title),
      title,
      category: document.querySelector('#product-category').value,
      summary: document.querySelector('#product-summary').value.trim(),
      amazon_url: amazonUrl,
      sort_order: Number(document.querySelector('#product-order').value),
      is_published: document.querySelector('#product-published').checked,
    };

    const result = productId
      ? await supabase.from('products').update(product).eq('id', productId)
      : await supabase.from('products').insert(product);

    if (result.error) {
      showError(`Could not save product pick: ${result.error.message}`);
      return;
    }

    closeProductForm();
    await loadProducts();
  }

  function isAmazonUrl(value) {
    let parsedUrl;
    try {
      parsedUrl = new URL(value);
    } catch {
      return false;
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
    return parsedUrl.protocol === 'https:' && isAmazonHost;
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
