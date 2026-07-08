const express = require('express');
const multer = require('multer');
const cors = require('cors');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const app = express();
const PORT = process.env.PORT || 3000;

// ==================== 中间件配置 ====================
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(express.static(path.join(__dirname, 'public')));

// ==================== 数据存储 ====================
const DB_PATH = path.join(__dirname, 'data', 'db.json');
const UPLOAD_DIR = path.join(__dirname, 'public', 'uploads');

// 确保上传目录存在
if (!fs.existsSync(UPLOAD_DIR)) {
  fs.mkdirSync(UPLOAD_DIR, { recursive: true });
}

// 初始化数据库
function initDB() {
  if (!fs.existsSync(DB_PATH)) {
    const initialData = {
      categories: [
        { id: 'cat_001', name: '热菜', sort: 1 },
        { id: 'cat_002', name: '凉菜', sort: 2 },
        { id: 'cat_003', name: '主食', sort: 3 },
        { id: 'cat_004', name: '饮品', sort: 4 }
      ],
      dishes: [
        {
          id: 'dish_001',
          name: '红烧肉',
          price: 38,
          category: 'cat_001',
          description: '经典家常菜，肥而不腻，入口即化',
          image: '',
          available: true,
          createdAt: new Date().toISOString()
        },
        {
          id: 'dish_002',
          name: '宫保鸡丁',
          price: 32,
          category: 'cat_001',
          description: '麻辣鲜香，花生酥脆',
          image: '',
          available: true,
          createdAt: new Date().toISOString()
        },
        {
          id: 'dish_003',
          name: '凉拌黄瓜',
          price: 12,
          category: 'cat_002',
          description: '清脆爽口，开胃小菜',
          image: '',
          available: true,
          createdAt: new Date().toISOString()
        },
        {
          id: 'dish_004',
          name: '蛋炒饭',
          price: 15,
          category: 'cat_003',
          description: '粒粒分明，蛋香四溢',
          image: '',
          available: true,
          createdAt: new Date().toISOString()
        },
        {
          id: 'dish_005',
          name: '鲜榨橙汁',
          price: 18,
          category: 'cat_004',
          description: '新鲜橙子现榨，维C满满',
          image: '',
          available: true,
          createdAt: new Date().toISOString()
        }
      ],
      orders: []
    };
    fs.writeFileSync(DB_PATH, JSON.stringify(initialData, null, 2), 'utf-8');
  }
}

// 读取数据库
function readDB() {
  const raw = fs.readFileSync(DB_PATH, 'utf-8');
  return JSON.parse(raw);
}

// 写入数据库
function writeDB(data) {
  fs.writeFileSync(DB_PATH, JSON.stringify(data, null, 2), 'utf-8');
}

// 生成唯一ID
function generateId(prefix) {
  return `${prefix}_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`;
}

// ==================== 文件上传配置 ====================
const storage = multer.diskStorage({
  destination: function (req, file, cb) {
    cb(null, UPLOAD_DIR);
  },
  filename: function (req, file, cb) {
    const ext = path.extname(file.originalname);
    const filename = `img_${Date.now()}_${crypto.randomBytes(4).toString('hex')}${ext}`;
    cb(null, filename);
  }
});

const upload = multer({
  storage: storage,
  limits: { fileSize: 5 * 1024 * 1024 }, // 5MB
  fileFilter: function (req, file, cb) {
    const allowedTypes = ['image/jpeg', 'image/png', 'image/gif', 'image/webp'];
    if (allowedTypes.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error('仅支持 JPG/PNG/GIF/WebP 格式的图片'));
    }
  }
});

initDB();

// ==================== API 路由 ====================

// ---------- 分类管理 ----------
// 获取所有分类
app.get('/api/categories', (req, res) => {
  const db = readDB();
  const categories = db.categories.sort((a, b) => a.sort - b.sort);
  res.json({ success: true, data: categories });
});

// 创建分类
app.post('/api/categories', (req, res) => {
  const { name, sort } = req.body;
  if (!name) {
    return res.status(400).json({ success: false, message: '分类名称不能为空' });
  }
  const db = readDB();
  const newCategory = {
    id: generateId('cat'),
    name: name,
    sort: sort || db.categories.length + 1
  };
  db.categories.push(newCategory);
  writeDB(db);
  res.json({ success: true, data: newCategory, message: '分类创建成功' });
});

// 更新分类
app.put('/api/categories/:id', (req, res) => {
  const { id } = req.params;
  const { name, sort } = req.body;
  const db = readDB();
  const cat = db.categories.find(c => c.id === id);
  if (!cat) {
    return res.status(404).json({ success: false, message: '分类不存在' });
  }
  if (name !== undefined) cat.name = name;
  if (sort !== undefined) cat.sort = sort;
  writeDB(db);
  res.json({ success: true, data: cat, message: '分类更新成功' });
});

// 删除分类
app.delete('/api/categories/:id', (req, res) => {
  const { id } = req.params;
  const db = readDB();
  db.categories = db.categories.filter(c => c.id !== id);
  // 将该分类下的菜品设为未分类
  db.dishes.forEach(d => {
    if (d.category === id) d.category = '';
  });
  writeDB(db);
  res.json({ success: true, message: '分类删除成功' });
});

// ---------- 菜品管理 ----------
// 获取所有菜品（支持按分类筛选和搜索）
app.get('/api/dishes', (req, res) => {
  const { category, search, available } = req.query;
  const db = readDB();
  let dishes = db.dishes;

  if (category) {
    dishes = dishes.filter(d => d.category === category);
  }
  if (search) {
    const kw = search.toLowerCase();
    dishes = dishes.filter(d =>
      d.name.toLowerCase().includes(kw) ||
      (d.description && d.description.toLowerCase().includes(kw))
    );
  }
  if (available !== undefined) {
    dishes = dishes.filter(d => d.available === (available === 'true'));
  }

  res.json({ success: true, data: dishes });
});

// 获取单个菜品
app.get('/api/dishes/:id', (req, res) => {
  const { id } = req.params;
  const db = readDB();
  const dish = db.dishes.find(d => d.id === id);
  if (!dish) {
    return res.status(404).json({ success: false, message: '菜品不存在' });
  }
  res.json({ success: true, data: dish });
});

// 创建菜品（含图片上传）
app.post('/api/dishes', upload.single('image'), (req, res) => {
  const { name, price, category, description, available } = req.body;
  if (!name || !price) {
    return res.status(400).json({ success: false, message: '菜品名称和价格不能为空' });
  }
  const db = readDB();
  const newDish = {
    id: generateId('dish'),
    name: name,
    price: parseFloat(price),
    category: category || '',
    description: description || '',
    image: req.file ? `/uploads/${req.file.filename}` : '',
    available: available !== undefined ? available === 'true' || available === true : true,
    createdAt: new Date().toISOString()
  };
  db.dishes.push(newDish);
  writeDB(db);
  res.json({ success: true, data: newDish, message: '菜品创建成功' });
});

// 更新菜品
app.put('/api/dishes/:id', upload.single('image'), (req, res) => {
  const { id } = req.params;
  const { name, price, category, description, available } = req.body;
  const db = readDB();
  const dish = db.dishes.find(d => d.id === id);
  if (!dish) {
    return res.status(404).json({ success: false, message: '菜品不存在' });
  }
  if (name !== undefined) dish.name = name;
  if (price !== undefined) dish.price = parseFloat(price);
  if (category !== undefined) dish.category = category;
  if (description !== undefined) dish.description = description;
  if (available !== undefined) dish.available = available === 'true' || available === true;
  if (req.file) {
    // 删除旧图片
    if (dish.image) {
      const oldPath = path.join(__dirname, 'public', dish.image);
      if (fs.existsSync(oldPath)) {
        fs.unlinkSync(oldPath);
      }
    }
    dish.image = `/uploads/${req.file.filename}`;
  }
  writeDB(db);
  res.json({ success: true, data: dish, message: '菜品更新成功' });
});

// 删除菜品
app.delete('/api/dishes/:id', (req, res) => {
  const { id } = req.params;
  const db = readDB();
  const dish = db.dishes.find(d => d.id === id);
  if (!dish) {
    return res.status(404).json({ success: false, message: '菜品不存在' });
  }
  // 删除图片文件
  if (dish.image) {
    const imgPath = path.join(__dirname, 'public', dish.image);
    if (fs.existsSync(imgPath)) {
      fs.unlinkSync(imgPath);
    }
  }
  db.dishes = db.dishes.filter(d => d.id !== id);
  writeDB(db);
  res.json({ success: true, message: '菜品删除成功' });
});

// 切换菜品上架/下架状态
app.patch('/api/dishes/:id/toggle', (req, res) => {
  const { id } = req.params;
  const db = readDB();
  const dish = db.dishes.find(d => d.id === id);
  if (!dish) {
    return res.status(404).json({ success: false, message: '菜品不存在' });
  }
  dish.available = !dish.available;
  writeDB(db);
  res.json({ success: true, data: { available: dish.available }, message: dish.available ? '已上架' : '已下架' });
});

// ---------- 订单管理 ----------
// 获取所有订单
app.get('/api/orders', (req, res) => {
  const { status } = req.query;
  const db = readDB();
  let orders = db.orders;
  if (status) {
    orders = orders.filter(o => o.status === status);
  }
  orders = orders.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  res.json({ success: true, data: orders });
});

// 创建订单
app.post('/api/orders', (req, res) => {
  const { items, tableNumber, remark, customerName } = req.body;
  if (!items || !Array.isArray(items) || items.length === 0) {
    return res.status(400).json({ success: false, message: '订单不能为空' });
  }
  const db = readDB();

  // 计算总价并验证菜品
  let totalAmount = 0;
  const orderItems = [];
  for (const item of items) {
    const dish = db.dishes.find(d => d.id === item.dishId);
    if (!dish) {
      return res.status(400).json({ success: false, message: `菜品不存在: ${item.dishId}` });
    }
    if (!dish.available) {
      return res.status(400).json({ success: false, message: `菜品已下架: ${dish.name}` });
    }
    const qty = parseInt(item.quantity);
    if (qty <= 0) {
      return res.status(400).json({ success: false, message: `数量必须大于0: ${dish.name}` });
    }
    const subtotal = dish.price * qty;
    totalAmount += subtotal;
    orderItems.push({
      dishId: dish.id,
      name: dish.name,
      price: dish.price,
      quantity: qty,
      subtotal: subtotal,
      image: dish.image
    });
  }

  const orderNumber = `${new Date().getFullYear()}${String(new Date().getMonth() + 1).padStart(2, '0')}${String(new Date().getDate()).padStart(2, '0')}${String(Date.now()).slice(-6)}`;

  const newOrder = {
    id: generateId('order'),
    orderNumber: orderNumber,
    items: orderItems,
    totalAmount: totalAmount,
    tableNumber: tableNumber || '',
    remark: remark || '',
    customerName: customerName || '顾客',
    status: 'pending', // pending(待处理) / confirmed(已确认) / preparing(制作中) / completed(已完成) / cancelled(已取消)
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  };

  db.orders.push(newOrder);
  writeDB(db);
  res.json({ success: true, data: newOrder, message: '下单成功' });
});

// 更新订单状态
app.patch('/api/orders/:id/status', (req, res) => {
  const { id } = req.params;
  const { status } = req.body;
  const validStatuses = ['pending', 'confirmed', 'preparing', 'completed', 'cancelled'];
  if (!validStatuses.includes(status)) {
    return res.status(400).json({ success: false, message: '无效的订单状态' });
  }
  const db = readDB();
  const order = db.orders.find(o => o.id === id);
  if (!order) {
    return res.status(404).json({ success: false, message: '订单不存在' });
  }
  order.status = status;
  order.updatedAt = new Date().toISOString();
  writeDB(db);
  const statusMap = {
    pending: '待处理',
    confirmed: '已确认',
    preparing: '制作中',
    completed: '已完成',
    cancelled: '已取消'
  };
  res.json({ success: true, data: order, message: `订单状态已更新为: ${statusMap[status]}` });
});

// 删除订单
app.delete('/api/orders/:id', (req, res) => {
  const { id } = req.params;
  const db = readDB();
  const order = db.orders.find(o => o.id === id);
  if (!order) {
    return res.status(404).json({ success: false, message: '订单不存在' });
  }
  db.orders = db.orders.filter(o => o.id !== id);
  writeDB(db);
  res.json({ success: true, message: '订单删除成功' });
});

// ---------- 统计数据 ----------
app.get('/api/stats', (req, res) => {
  const db = readDB();
  const today = new Date().toISOString().split('T')[0];

  const todayOrders = db.orders.filter(o => o.createdAt.startsWith(today));
  const totalRevenue = db.orders
    .filter(o => o.status !== 'cancelled')
    .reduce((sum, o) => sum + o.totalAmount, 0);
  const todayRevenue = todayOrders
    .filter(o => o.status !== 'cancelled')
    .reduce((sum, o) => sum + o.totalAmount, 0);
  const pendingOrders = db.orders.filter(o => o.status === 'pending').length;

  // 热销菜品统计
  const dishSales = {};
  db.orders.filter(o => o.status !== 'cancelled').forEach(order => {
    order.items.forEach(item => {
      if (!dishSales[item.dishId]) {
        dishSales[item.dishId] = { name: item.name, quantity: 0, revenue: 0 };
      }
      dishSales[item.dishId].quantity += item.quantity;
      dishSales[item.dishId].revenue += item.subtotal;
    });
  });
  const topDishes = Object.values(dishSales).sort((a, b) => b.quantity - a.quantity).slice(0, 5);

  res.json({
    success: true,
    data: {
      totalDishes: db.dishes.length,
      availableDishes: db.dishes.filter(d => d.available).length,
      totalOrders: db.orders.length,
      todayOrders: todayOrders.length,
      totalRevenue: totalRevenue,
      todayRevenue: todayRevenue,
      pendingOrders: pendingOrders,
      topDishes: topDishes
    }
  });
});

// ---------- 页面路由 ----------
app.get('/admin', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'admin.html'));
});

// 启动服务
app.listen(PORT, '0.0.0.0', () => {
  console.log('========================================');
  console.log('  菜单点单小程序已启动');
  console.log('========================================');
  console.log(`  顾客端:  http://localhost:${PORT}`);
  console.log(`  管理端:  http://localhost:${PORT}/admin`);
  console.log(`  监听地址: 0.0.0.0:${PORT}`);
  console.log('========================================');
});
