// ==================== 全局状态 ====================
let allCategories = [];
let allDishes = [];
let currentEditingDish = null;
let selectedImageFile = null;
let currentEditingCategory = null;

// ==================== API 封装 ====================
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
  },
  async postForm(url, formData) {
    const res = await fetch(url, {
      method: 'POST',
      body: formData
    });
    return res.json();
  },
  async putForm(url, formData) {
    const res = await fetch(url, {
      method: 'PUT',
      body: formData
    });
    return res.json();
  },
  async put(url, data) {
    const res = await fetch(url, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data)
    });
    return res.json();
  },
  async del(url) {
    const res = await fetch(url, { method: 'DELETE' });
    return res.json();
  },
  async patch(url, data) {
    const res = await fetch(url, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data)
    });
    return res.json();
  }
};

// ==================== 页面切换 ====================
function switchPage(pageName) {
  document.querySelectorAll('.nav-item').forEach(item => item.classList.remove('active'));
  document.querySelector(`.nav-item[data-page="${pageName}"]`).classList.add('active');

  document.querySelectorAll('.page').forEach(page => page.classList.remove('active'));
  document.getElementById(`page-${pageName}`).classList.add('active');

  // 按需加载数据
  if (pageName === 'dashboard') loadDashboard();
  if (pageName === 'dishes') loadDishes();
  if (pageName === 'categories') loadCategories();
  if (pageName === 'orders') loadOrders();
}

// ==================== Toast 通知 ====================
function showToast(message, type = 'success') {
  const container = document.getElementById('toastContainer');
  const toast = document.createElement('div');
  toast.className = `toast ${type}`;
  toast.textContent = message;
  container.appendChild(toast);
  setTimeout(() => {
    toast.style.animation = 'toastIn 0.3s ease reverse';
    setTimeout(() => toast.remove(), 300);
  }, 2500);
}

// ==================== 数据看板 ====================
async function loadDashboard() {
  const res = await API.get('/api/stats');
  if (!res.success) return;

  const d = res.data;
  document.getElementById('statTotalDishes').textContent = d.totalDishes;
  document.getElementById('statAvailableDishes').textContent = d.availableDishes;
  document.getElementById('statTotalOrders').textContent = d.totalOrders;
  document.getElementById('statPendingOrders').textContent = d.pendingOrders;
  document.getElementById('statTotalRevenue').textContent = `￥${d.totalRevenue.toFixed(2)}`;
  document.getElementById('statTodayRevenue').textContent = `￥${d.todayRevenue.toFixed(2)}`;

  // 热销榜
  const topPanel = document.getElementById('topDishesPanel');
  if (d.topDishes.length === 0) {
    topPanel.innerHTML = '<div class="empty-state"><p>暂无销售数据</p></div>';
    return;
  }

  let html = '';
  d.topDishes.forEach((dish, i) => {
    const rank = i + 1;
    const rankClass = rank <= 3 ? `rank-${rank}` : 'rank-other';
    html += `
      <div class="top-dish-row">
        <div class="top-rank ${rankClass}">${rank}</div>
        <div class="top-dish-name">${escapeHtml(dish.name)}</div>
        <div class="top-dish-qty">售出 ${dish.quantity} 份</div>
        <div class="top-dish-revenue">￥${dish.revenue.toFixed(2)}</div>
      </div>`;
  });
  topPanel.innerHTML = html;
}

// ==================== 菜品管理 ====================
async function loadDishes() {
  const filterCat = document.getElementById('dishFilterCategory')?.value || '';
  const searchInput = document.getElementById('dishSearchInput')?.value || '';

  // 确保分类已加载
  if (allCategories.length === 0) {
    await loadCategoriesData();
  }
  updateDishFilterSelect();

  const params = new URLSearchParams();
  if (filterCat) params.set('category', filterCat);
  if (searchInput) params.set('search', searchInput);

  const res = await API.get('/api/dishes?' + params.toString());
  const tbody = document.getElementById('dishTableBody');

  if (!res.success || res.data.length === 0) {
    tbody.innerHTML = '<tr><td colspan="7" class="empty-state">暂无菜品数据</td></tr>';
    return;
  }

  allDishes = res.data;
  let html = '';
  res.data.forEach(dish => {
    const cat = allCategories.find(c => c.id === dish.category);
    const catName = cat ? cat.name : '未分类';

    let imgHtml;
    if (dish.image) {
      imgHtml = `<img class="dish-thumb" src="${dish.image}" alt="" onerror="this.style.display='none';this.nextElementSibling.style.display='flex';">
      <div class="dish-thumb-placeholder" style="display:none;"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.5"><rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><path d="m21 15-5-5L5 21"/></svg></div>`;
    } else {
      imgHtml = `<div class="dish-thumb-placeholder"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.5"><rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><path d="m21 15-5-5L5 21"/></svg></div>`;
    }

    html += `
      <tr>
        <td>${imgHtml}</td>
        <td><strong>${escapeHtml(dish.name)}</strong></td>
        <td>${escapeHtml(catName)}</td>
        <td style="color:var(--primary);font-weight:600;">￥${dish.price.toFixed(2)}</td>
        <td style="color:var(--text-secondary);max-width:200px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${escapeHtml(dish.description || '-')}</td>
        <td><span class="status-badge ${dish.available ? 'available' : 'unavailable'}">${dish.available ? '上架' : '下架'}</span></td>
        <td>
          <div class="action-group">
            <button class="btn-sm btn-edit" onclick="editDish('${dish.id}')">编辑</button>
            <button class="btn-sm btn-toggle" onclick="toggleDish('${dish.id}')">${dish.available ? '下架' : '上架'}</button>
            <button class="btn-sm btn-delete" onclick="deleteDish('${dish.id}')">删除</button>
          </div>
        </td>
      </tr>`;
  });
  tbody.innerHTML = html;
}

function updateDishFilterSelect() {
  const select = document.getElementById('dishFilterCategory');
  if (!select) return;
  const currentVal = select.value;
  select.innerHTML = '<option value="">全部分类</option>';
  allCategories.forEach(cat => {
    select.innerHTML += `<option value="${cat.id}">${escapeHtml(cat.name)}</option>`;
  });
  select.value = currentVal;
}

// ==================== 菜品弹窗 ====================
function openDishModal() {
  currentEditingDish = null;
  selectedImageFile = null;
  document.getElementById('dishModalTitle').textContent = '添加菜品';
  document.getElementById('dishForm').reset();
  document.getElementById('dishId').value = '';
  document.getElementById('dishAvailable').value = 'true';

  // 填充分类选项
  const catSelect = document.getElementById('dishCategory');
  catSelect.innerHTML = '<option value="">未分类</option>';
  allCategories.forEach(cat => {
    catSelect.innerHTML += `<option value="${cat.id}">${escapeHtml(cat.name)}</option>`;
  });

  // 重置图片预览
  resetImagePreview();

  document.getElementById('dishModal').style.display = 'flex';
}

async function editDish(dishId) {
  const res = await API.get(`/api/dishes/${dishId}`);
  if (!res.success) {
    showToast('获取菜品信息失败', 'error');
    return;
  }

  const dish = res.data;
  currentEditingDish = dish;
  selectedImageFile = null;

  document.getElementById('dishModalTitle').textContent = '编辑菜品';
  document.getElementById('dishId').value = dish.id;
  document.getElementById('dishName').value = dish.name;
  document.getElementById('dishPrice').value = dish.price;
  document.getElementById('dishDescription').value = dish.description || '';
  document.getElementById('dishAvailable').value = dish.available ? 'true' : 'false';

  // 填充分类
  const catSelect = document.getElementById('dishCategory');
  catSelect.innerHTML = '<option value="">未分类</option>';
  allCategories.forEach(cat => {
    const selected = cat.id === dish.category ? 'selected' : '';
    catSelect.innerHTML += `<option value="${cat.id}" ${selected}>${escapeHtml(cat.name)}</option>`;
  });

  // 显示已有图片
  const preview = document.getElementById('imagePreview');
  if (dish.image) {
    preview.innerHTML = `<img src="${dish.image}" alt="" /><div style="position:absolute;bottom:4px;right:4px;background:rgba(0,0,0,0.6);color:#fff;font-size:10px;padding:2px 6px;border-radius:4px;">点击更换</div>`;
    preview.style.position = 'relative';
  } else {
    resetImagePreview();
  }

  document.getElementById('dishModal').style.display = 'flex';
}

function closeDishModal() {
  document.getElementById('dishModal').style.display = 'none';
}

function resetImagePreview() {
  const preview = document.getElementById('imagePreview');
  preview.innerHTML = `
    <div class="upload-placeholder">
      <svg viewBox="0 0 24 24" width="32" height="32" fill="none" stroke="#ccc" stroke-width="1.5">
        <rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><path d="m21 15-5-5L5 21"/>
      </svg>
      <span>点击或拖拽上传图片</span>
    </div>`;
  preview.style.position = 'relative';
}

// 图片上传点击
document.getElementById('imageUpload').addEventListener('click', function(e) {
  if (e.target.tagName !== 'INPUT') {
    document.getElementById('dishImage').click();
  }
});

// 图片预览
function previewImage(input) {
  const file = input.files[0];
  if (!file) return;

  // 验证文件类型
  if (!file.type.startsWith('image/')) {
    showToast('请选择图片文件', 'error');
    return;
  }

  // 验证文件大小 (5MB)
  if (file.size > 5 * 1024 * 1024) {
    showToast('图片大小不能超过5MB', 'error');
    return;
  }

  selectedImageFile = file;
  const reader = new FileReader();
  reader.onload = function(e) {
    const preview = document.getElementById('imagePreview');
    preview.innerHTML = `<img src="${e.target.result}" alt="" /><div style="position:absolute;bottom:4px;right:4px;background:rgba(0,0,0,0.6);color:#fff;font-size:10px;padding:2px 6px;border-radius:4px;">点击更换</div>`;
    preview.style.position = 'relative';
  };
  reader.readAsDataURL(file);
}

// 保存菜品
async function saveDish() {
  const name = document.getElementById('dishName').value.trim();
  const price = document.getElementById('dishPrice').value;
  const category = document.getElementById('dishCategory').value;
  const description = document.getElementById('dishDescription').value.trim();
  const available = document.getElementById('dishAvailable').value;

  if (!name) {
    showToast('请输入菜品名称', 'error');
    return;
  }
  if (!price || parseFloat(price) < 0) {
    showToast('请输入有效的价格', 'error');
    return;
  }

  const formData = new FormData();
  formData.append('name', name);
  formData.append('price', price);
  formData.append('category', category);
  formData.append('description', description);
  formData.append('available', available);
  if (selectedImageFile) {
    formData.append('image', selectedImageFile);
  }

  const btn = document.querySelector('#dishModal .modal-footer .btn-primary');
  btn.disabled = true;
  btn.textContent = '保存中...';

  try {
    let res;
    if (currentEditingDish) {
      // 编辑
      res = await API.putForm(`/api/dishes/${currentEditingDish.id}`, formData);
    } else {
      // 新增
      res = await API.postForm('/api/dishes', formData);
    }

    if (res.success) {
      showToast(res.message, 'success');
      closeDishModal();
      loadDishes();
    } else {
      showToast(res.message || '保存失败', 'error');
    }
  } catch (err) {
    showToast('网络错误，请重试', 'error');
  } finally {
    btn.disabled = false;
    btn.textContent = '保存';
  }
}

// 上架/下架
async function toggleDish(dishId) {
  const res = await API.patch(`/api/dishes/${dishId}/toggle`);
  if (res.success) {
    showToast(res.message, 'success');
    loadDishes();
  } else {
    showToast(res.message || '操作失败', 'error');
  }
}

// 删除菜品
async function deleteDish(dishId) {
  if (!confirm('确定要删除这个菜品吗？此操作不可撤销。')) return;

  const res = await API.del(`/api/dishes/${dishId}`);
  if (res.success) {
    showToast('菜品已删除', 'success');
    loadDishes();
  } else {
    showToast(res.message || '删除失败', 'error');
  }
}

// ==================== 分类管理 ====================
async function loadCategoriesData() {
  const res = await API.get('/api/categories');
  if (res.success) {
    allCategories = res.data;
  }
}

async function loadCategories() {
  await loadCategoriesData();
  const tbody = document.getElementById('categoryTableBody');

  if (allCategories.length === 0) {
    tbody.innerHTML = '<tr><td colspan="4" class="empty-state">暂无分类</td></tr>';
    return;
  }

  // 获取每个分类的菜品数量
  const dishRes = await API.get('/api/dishes');
  const dishCountMap = {};
  if (dishRes.success) {
    dishRes.data.forEach(d => {
      dishCountMap[d.category] = (dishCountMap[d.category] || 0) + 1;
    });
  }

  let html = '';
  allCategories.forEach(cat => {
    html += `
      <tr>
        <td>${cat.sort}</td>
        <td><strong>${escapeHtml(cat.name)}</strong></td>
        <td>${dishCountMap[cat.id] || 0} 个菜品</td>
        <td>
          <div class="action-group">
            <button class="btn-sm btn-edit" onclick="editCategory('${cat.id}')">编辑</button>
            <button class="btn-sm btn-delete" onclick="deleteCategory('${cat.id}')">删除</button>
          </div>
        </td>
      </tr>`;
  });
  tbody.innerHTML = html;
}

function openCategoryModal() {
  currentEditingCategory = null;
  document.getElementById('categoryModalTitle').textContent = '添加分类';
  document.getElementById('categoryId').value = '';
  document.getElementById('categoryName').value = '';
  document.getElementById('categorySort').value = '';
  document.getElementById('categoryModal').style.display = 'flex';
}

function editCategory(catId) {
  const cat = allCategories.find(c => c.id === catId);
  if (!cat) return;

  currentEditingCategory = cat;
  document.getElementById('categoryModalTitle').textContent = '编辑分类';
  document.getElementById('categoryId').value = cat.id;
  document.getElementById('categoryName').value = cat.name;
  document.getElementById('categorySort').value = cat.sort;
  document.getElementById('categoryModal').style.display = 'flex';
}

function closeCategoryModal() {
  document.getElementById('categoryModal').style.display = 'none';
}

async function saveCategory() {
  const name = document.getElementById('categoryName').value.trim();
  const sort = document.getElementById('categorySort').value;

  if (!name) {
    showToast('请输入分类名称', 'error');
    return;
  }

  const data = { name, sort: sort ? parseInt(sort) : undefined };

  const btn = document.querySelector('#categoryModal .modal-footer .btn-primary');
  btn.disabled = true;
  btn.textContent = '保存中...';

  try {
    let res;
    if (currentEditingCategory) {
      res = await API.put(`/api/categories/${currentEditingCategory.id}`, data);
    } else {
      res = await API.post('/api/categories', data);
    }

    if (res.success) {
      showToast(res.message, 'success');
      closeCategoryModal();
      loadCategories();
    } else {
      showToast(res.message || '保存失败', 'error');
    }
  } catch (err) {
    showToast('网络错误，请重试', 'error');
  } finally {
    btn.disabled = false;
    btn.textContent = '保存';
  }
}

async function deleteCategory(catId) {
  const cat = allCategories.find(c => c.id === catId);
  if (!cat) return;

  if (!confirm(`确定要删除分类"${cat.name}"吗？该分类下的菜品将变为未分类。`)) return;

  const res = await API.del(`/api/categories/${catId}`);
  if (res.success) {
    showToast('分类已删除', 'success');
    loadCategories();
  } else {
    showToast(res.message || '删除失败', 'error');
  }
}

// ==================== 订单管理 ====================
const ORDER_STATUS = {
  pending: { label: '待处理', class: 'pending' },
  confirmed: { label: '已确认', class: 'confirmed' },
  preparing: { label: '制作中', class: 'preparing' },
  completed: { label: '已完成', class: 'completed' },
  cancelled: { label: '已取消', class: 'cancelled' }
};

async function loadOrders() {
  const filterStatus = document.getElementById('orderFilterStatus')?.value || '';
  const params = new URLSearchParams();
  if (filterStatus) params.set('status', filterStatus);

  const res = await API.get('/api/orders?' + params.toString());
  const container = document.getElementById('orderList');

  if (!res.success || res.data.length === 0) {
    container.innerHTML = `
      <div class="empty-state">
        <svg viewBox="0 0 24 24" width="48" height="48" fill="none" stroke="#ccc" stroke-width="1.5">
          <path d="M9 11H3v10h6V11zM21 3h-6v18h6V3z"/>
        </svg>
        <p>暂无订单</p>
      </div>`;
    return;
  }

  let html = '';
  res.data.forEach(order => {
    const status = ORDER_STATUS[order.status] || ORDER_STATUS.pending;
    const time = new Date(order.createdAt).toLocaleString('zh-CN', {
      year: 'numeric', month: '2-digit', day: '2-digit',
      hour: '2-digit', minute: '2-digit'
    });

    let itemsHtml = '';
    order.items.forEach(item => {
      itemsHtml += `
        <div class="order-item-row">
          <span class="item-name">${escapeHtml(item.name)}</span>
          <span class="item-qty">x${item.quantity}</span>
          <span class="item-subtotal">￥${item.subtotal.toFixed(2)}</span>
        </div>`;
    });

    let statusOptions = '';
    Object.entries(ORDER_STATUS).forEach(([val, info]) => {
      const selected = val === order.status ? 'selected' : '';
      statusOptions += `<option value="${val}" ${selected}>${info.label}</option>`;
    });

    html += `
      <div class="order-card">
        <div class="order-card-header">
          <div>
            <span class="order-no">${order.orderNumber}</span>
            <span class="status-badge ${status.class}" style="margin-left:8px;">${status.label}</span>
          </div>
          <span class="order-time">${time}</span>
        </div>
        <div class="order-info">
          ${order.tableNumber ? `<div class="order-info-item"><span class="label">桌号:</span>${escapeHtml(order.tableNumber)}</div>` : ''}
          ${order.customerName ? `<div class="order-info-item"><span class="label">联系人:</span>${escapeHtml(order.customerName)}</div>` : ''}
          ${order.remark ? `<div class="order-info-item"><span class="label">备注:</span>${escapeHtml(order.remark)}</div>` : ''}
        </div>
        <div class="order-items-list">
          ${itemsHtml}
        </div>
        <div class="order-card-footer">
          <div class="order-total">合计: ￥${order.totalAmount.toFixed(2)}</div>
          <div class="order-actions">
            <select class="order-status-select" onchange="updateOrderStatus('${order.id}', this.value)">
              ${statusOptions}
            </select>
            <button class="btn-sm btn-delete" onclick="deleteOrder('${order.id}')">删除</button>
          </div>
        </div>
      </div>`;
  });
  container.innerHTML = html;
}

async function updateOrderStatus(orderId, status) {
  const res = await API.patch(`/api/orders/${orderId}/status`, { status });
  if (res.success) {
    showToast(res.message, 'success');
    loadOrders();
  } else {
    showToast(res.message || '更新失败', 'error');
    loadOrders();
  }
}

async function deleteOrder(orderId) {
  if (!confirm('确定要删除这个订单吗？')) return;
  const res = await API.del(`/api/orders/${orderId}`);
  if (res.success) {
    showToast('订单已删除', 'success');
    loadOrders();
  } else {
    showToast(res.message || '删除失败', 'error');
  }
}

// ==================== 工具函数 ====================
function escapeHtml(text) {
  if (!text) return '';
  const map = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#039;' };
  return text.replace(/[&<>"']/g, m => map[m]);
}

// ==================== 初始化 ====================
(async function init() {
  await loadCategoriesData();
  loadDashboard();
})();
