// ==================== 全局状态 ====================
let allDishes = [];
let categories = [];
let currentCategory = '';
let searchKeyword = '';
let cart = {}; // { dishId: quantity }

// ==================== API 请求封装 ====================
const API = {
  async get(url) {
    const res = await fetch(url);
    return res.json();
  },
  async post(url, data) {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data)
    });
    return res.json();
  }
};

// ==================== 初始化 ====================
async function init() {
  await Promise.all([loadCategories(), loadDishes()]);
  renderCategories();
  renderDishes();
  updateCartUI();
}

// ==================== 加载数据 ====================
async function loadCategories() {
  const res = await API.get('/api/categories');
  if (res.success) {
    categories = res.data;
  }
}

async function loadDishes() {
  const params = new URLSearchParams();
  if (currentCategory) params.set('category', currentCategory);
  if (searchKeyword) params.set('search', searchKeyword);
  params.set('available', 'true');

  const res = await API.get('/api/dishes?' + params.toString());
  if (res.success) {
    allDishes = res.data;
  }
}

// ==================== 渲染分类 ====================
function renderCategories() {
  const nav = document.getElementById('categoryNav');
  let html = `<div class="category-item ${currentCategory === '' ? 'active' : ''}" data-category="" onclick="selectCategory('')">
    <span>全部</span>
  </div>`;

  categories.forEach(cat => {
    html += `<div class="category-item ${currentCategory === cat.id ? 'active' : ''}" data-category="${cat.id}" onclick="selectCategory('${cat.id}')">
      <span>${escapeHtml(cat.name)}</span>
    </div>`;
  });

  nav.innerHTML = html;
}

// ==================== 渲染菜品列表 ====================
function renderDishes() {
  const list = document.getElementById('dishList');

  if (allDishes.length === 0) {
    list.innerHTML = `
      <div class="empty-state">
        <svg viewBox="0 0 24 24" width="48" height="48" fill="none" stroke="#ccc" stroke-width="1.5">
          <path d="M18 8h1a4 4 0 0 1 0 8h-1"/><path d="M2 8h16v9a4 4 0 0 1-4 4H6a4 4 0 0 1-4-4V8z"/>
          <line x1="6" y1="1" x2="6" y2="4"/><line x1="10" y1="1" x2="10" y2="4"/><line x1="14" y1="1" x2="14" y2="4"/>
        </svg>
        <p>暂无菜品</p>
      </div>`;
    return;
  }

  let html = '';
  allDishes.forEach(dish => {
    const qty = cart[dish.id] || 0;
    const isUnavailable = !dish.available;

    let imageHtml;
    if (dish.image) {
      imageHtml = `<img class="dish-image" src="${dish.image}" alt="${escapeHtml(dish.name)}" onerror="this.style.display='none';this.nextElementSibling.style.display='flex';">
      <div class="dish-image-placeholder" style="display:none;">
        <svg viewBox="0 0 24 24" width="32" height="32" fill="none" stroke="currentColor" stroke-width="1.5">
          <rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><path d="m21 15-5-5L5 21"/>
        </svg>
      </div>`;
    } else {
      imageHtml = `<div class="dish-image-placeholder">
        <svg viewBox="0 0 24 24" width="32" height="32" fill="none" stroke="currentColor" stroke-width="1.5">
          <rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><path d="m21 15-5-5L5 21"/>
        </svg>
      </div>`;
    }

    let actionHtml;
    if (isUnavailable) {
      actionHtml = `<span class="unavailable-tag">已售完</span>`;
    } else if (qty > 0) {
      actionHtml = `<div class="qty-control">
        <button class="qty-btn" onclick="changeQty('${dish.id}', -1)">
          <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="3"><line x1="5" y1="12" x2="19" y2="12"/></svg>
        </button>
        <span class="qty-num">${qty}</span>
        <button class="qty-btn" onclick="changeQty('${dish.id}', 1)" style="background:var(--primary);color:#fff;">
          <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="3"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
        </button>
      </div>`;
    } else {
      actionHtml = `<button class="add-btn" onclick="changeQty('${dish.id}', 1)">
        <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="3"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
      </button>`;
    }

    html += `
      <div class="dish-card ${isUnavailable ? 'dish-unavailable' : ''}">
        ${imageHtml}
        <div class="dish-info">
          <div>
            <div class="dish-name">${escapeHtml(dish.name)}${isUnavailable ? '<span class="unavailable-tag">已售完</span>' : ''}</div>
            <div class="dish-desc">${escapeHtml(dish.description || '暂无描述')}</div>
          </div>
          <div class="dish-bottom">
            <div class="dish-price"><span class="currency">￥</span>${dish.price.toFixed(2)}</div>
            ${isUnavailable ? '' : actionHtml}
          </div>
        </div>
      </div>`;
  });

  list.innerHTML = html;
}

// ==================== 分类选择 ====================
async function selectCategory(catId) {
  currentCategory = catId;
  await loadDishes();
  renderCategories();
  renderDishes();
}

// ==================== 搜索 ====================
let searchTimer = null;
document.getElementById('searchInput').addEventListener('input', function(e) {
  clearTimeout(searchTimer);
  searchTimer = setTimeout(async () => {
    searchKeyword = e.target.value.trim();
    await loadDishes();
    renderDishes();
  }, 300);
});

// ==================== 购物车操作 ====================
function changeQty(dishId, delta) {
  const current = cart[dishId] || 0;
  const newVal = current + delta;
  if (newVal <= 0) {
    delete cart[dishId];
  } else {
    cart[dishId] = newVal;
  }
  renderDishes();
  updateCartUI();
  renderCartItems();
}

function clearCart() {
  cart = {};
  renderDishes();
  updateCartUI();
  renderCartItems();
}

function getCartCount() {
  return Object.values(cart).reduce((sum, qty) => sum + qty, 0);
}

function getCartTotal() {
  let total = 0;
  for (const [dishId, qty] of Object.entries(cart)) {
    const dish = allDishes.find(d => d.id === dishId);
    if (dish) total += dish.price * qty;
  }
  return total;
}

function updateCartUI() {
  const count = getCartCount();
  const total = getCartTotal();
  const badge = document.getElementById('cartBadge');
  const totalEl = document.getElementById('cartTotal');
  const hintEl = document.getElementById('cartHint');
  const checkoutBtn = document.getElementById('checkoutBtn');

  if (count > 0) {
    badge.style.display = 'flex';
    badge.textContent = count;
    totalEl.textContent = `￥${total.toFixed(2)}`;
    hintEl.textContent = `已选${count}件商品`;
    checkoutBtn.disabled = false;
  } else {
    badge.style.display = 'none';
    totalEl.textContent = '￥0';
    hintEl.textContent = '购物车是空的';
    checkoutBtn.disabled = true;
  }
}

// ==================== 购物车弹窗 ====================
function toggleCart() {
  const popup = document.getElementById('cartPopup');
  if (popup.style.display === 'none' || !popup.style.display) {
    renderCartItems();
    popup.style.display = 'block';
  } else {
    popup.style.display = 'none';
  }
}

function renderCartItems() {
  const container = document.getElementById('cartItems');
  const cartDishIds = Object.keys(cart);

  if (cartDishIds.length === 0) {
    container.innerHTML = '<div class="empty-cart">购物车空空如也~</div>';
    return;
  }

  let html = '';
  // 需要获取所有菜品（不受当前筛选影响）
  cartDishIds.forEach(dishId => {
    const qty = cart[dishId];
    // 从 allDishes 或重新加载获取
    const dish = allDishes.find(d => d.id === dishId);
    if (!dish) return;

    let imgHtml;
    if (dish.image) {
      imgHtml = `<img class="cart-item-img" src="${dish.image}" alt="" onerror="this.style.display='none';this.nextElementSibling.style.display='flex';">
      <div class="cart-item-img-placeholder" style="display:none;"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.5"><rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><path d="m21 15-5-5L5 21"/></svg></div>`;
    } else {
      imgHtml = `<div class="cart-item-img-placeholder"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.5"><rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><path d="m21 15-5-5L5 21"/></svg></div>`;
    }

    html += `
      <div class="cart-item">
        ${imgHtml}
        <div class="cart-item-info">
          <div class="cart-item-name">${escapeHtml(dish.name)}</div>
          <div class="cart-item-price">￥${dish.price.toFixed(2)}</div>
        </div>
        <div class="cart-item-qty">
          <div class="qty-control">
            <button class="qty-btn" onclick="changeQty('${dish.id}', -1)">
              <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="3"><line x1="5" y1="12" x2="19" y2="12"/></svg>
            </button>
            <span class="qty-num">${qty}</span>
            <button class="qty-btn" onclick="changeQty('${dish.id}', 1)" style="background:var(--primary);color:#fff;">
              <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="3"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
            </button>
          </div>
        </div>
      </div>`;
  });

  container.innerHTML = html;
}

// ==================== 结算 ====================
function openCheckout() {
  if (getCartCount() === 0) return;
  toggleCart(); // 关闭购物车弹窗

  const summary = document.getElementById('orderSummary');
  let html = '';
  for (const [dishId, qty] of Object.entries(cart)) {
    const dish = allDishes.find(d => d.id === dishId);
    if (!dish) continue;
    html += `
      <div class="summary-item">
        <span class="summary-item-name">${escapeHtml(dish.name)}</span>
        <span class="summary-item-qty">x${qty}</span>
        <span class="summary-item-price">￥${(dish.price * qty).toFixed(2)}</span>
      </div>`;
  }
  summary.innerHTML = html;
  document.getElementById('checkoutTotal').textContent = `￥${getCartTotal().toFixed(2)}`;
  document.getElementById('checkoutModal').style.display = 'flex';
}

function closeCheckout() {
  document.getElementById('checkoutModal').style.display = 'none';
}

// ==================== 提交订单 ====================
async function submitOrder() {
  const btn = document.querySelector('.submit-order-btn');
  btn.disabled = true;
  btn.textContent = '提交中...';

  const items = Object.entries(cart).map(([dishId, quantity]) => ({
    dishId,
    quantity
  }));

  const orderData = {
    items,
    tableNumber: document.getElementById('tableInput').value.trim(),
    customerName: document.getElementById('nameInput').value.trim(),
    remark: document.getElementById('remarkInput').value.trim()
  };

  try {
    const res = await API.post('/api/orders', orderData);
    if (res.success) {
      closeCheckout();
      // 显示成功弹窗
      document.getElementById('successOrderNo').textContent = `订单号: ${res.data.orderNumber}`;
      document.getElementById('successAmount').textContent = `￥${res.data.totalAmount.toFixed(2)}`;
      document.getElementById('successModal').style.display = 'flex';
      // 清空购物车
      cart = {};
      renderDishes();
      updateCartUI();
    } else {
      alert(res.message || '下单失败，请重试');
    }
  } catch (err) {
    alert('网络错误，请重试');
  } finally {
    btn.disabled = false;
    btn.textContent = '提交订单';
  }
}

function closeSuccess() {
  document.getElementById('successModal').style.display = 'none';
  // 清空表单
  document.getElementById('tableInput').value = '';
  document.getElementById('nameInput').value = '';
  document.getElementById('remarkInput').value = '';
}

// ==================== 我的订单 ====================
async function openMyOrders() {
  const res = await API.get('/api/orders');
  if (!res.success) return;

  if (res.data.length === 0) {
    alert('暂无订单');
    return;
  }

  // 简单展示最近5个订单
  const recentOrders = res.data.slice(0, 5);
  let msg = '';
  const statusMap = {
    pending: '待处理',
    confirmed: '已确认',
    preparing: '制作中',
    completed: '已完成',
    cancelled: '已取消'
  };
  recentOrders.forEach(o => {
    const time = new Date(o.createdAt).toLocaleString('zh-CN', { month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' });
    msg += `[${statusMap[o.status] || o.status}] ${o.orderNumber}\n`;
    msg += `${o.items.map(i => `${i.name}x${i.quantity}`).join(', ')}\n`;
    msg += `合计: ￥${o.totalAmount.toFixed(2)}  ${time}\n\n`;
  });

  alert(msg);
}

// ==================== 工具函数 ====================
function escapeHtml(text) {
  if (!text) return '';
  const map = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#039;' };
  return text.replace(/[&<>"']/g, m => map[m]);
}

// ==================== 启动 ====================
init();
