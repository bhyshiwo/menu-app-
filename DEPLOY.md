# 菜单点单小程序 - 部署指南

## 目录

- [方式一：Docker 部署（推荐）](#方式一docker-部署推荐)
- [方式二：VPS + PM2 部署](#方式二vps--pm2-部署)
- [方式三：Railway 部署（免费）](#方式三railway-部署免费)
- [方式四：Render 部署（免费）](#方式四render-部署免费)
- [Nginx 反向代理配置](#nginx-反向代理配置)
- [数据备份与恢复](#数据备份与恢复)

---

## 方式一：Docker 部署（推荐）

### 前提条件
- 服务器已安装 Docker 和 Docker Compose

### 步骤

```bash
# 1. 将源码上传到服务器
scp menu-app.zip user@your-server:/opt/
ssh user@your-server
cd /opt && unzip menu-app.zip && cd menu-app

# 2. 一键启动
docker-compose up -d

# 3. 查看运行状态
docker-compose ps
docker-compose logs -f

# 4. 停止/重启
docker-compose stop       # 停止
docker-compose restart    # 重启
docker-compose down       # 停止并删除容器
```

### 访问
- 顾客端：`http://your-server-ip:3000`
- 管理端：`http://your-server-ip:3000/admin`

### 数据持久化
- 菜品/订单数据：`./data/db.json`
- 上传图片：`./uploads/`

---

## 方式二：VPS + PM2 部署

### 前提条件
- 一台 Linux 服务器（如阿里云/腾讯云轻量服务器）
- 已安装 Node.js 18+

### 步骤

```bash
# 1. 上传源码到服务器
scp menu-app.zip user@your-server:/opt/
ssh user@your-server
cd /opt && unzip menu-app.zip && cd menu-app

# 2. 安装依赖
npm install --registry=https://registry.npmmirror.com

# 3. 安装 PM2 进程管理器
npm install -g pm2

# 4. 启动应用
pm2 start server.js --name menu-app

# 5. 设置开机自启
pm2 save
pm2 startup

# 6. 查看状态
pm2 status
pm2 logs menu-app
```

### 常用 PM2 命令
```bash
pm2 restart menu-app    # 重启
pm2 stop menu-app       # 停止
pm2 delete menu-app     # 删除
pm2 monit               # 监控面板
```

---

## 方式三：Railway 部署（免费）

Railway 提供每月 $5 免费额度，适合自用。

### 步骤

1. **注册账号**：访问 [railway.app](https://railway.app)，用 GitHub 账号登录

2. **推送代码到 GitHub**：
   ```bash
   cd menu-app
   git init
   git add .
   git commit -m "menu app"
   git remote add origin https://github.com/yourname/menu-app.git
   git push -u origin main
   ```

3. **在 Railway 创建项目**：
   - 点击 "New Project" → "Deploy from GitHub repo"
   - 选择你的 menu-app 仓库
   - Railway 会自动检测 Node.js 项目并安装依赖

4. **配置环境变量**：
   - 在 Variables 页面添加：`PORT` = `3000`
   - Railway 也会自动注入 `PORT` 变量

5. **配置持久化存储**：
   - 点击 "New" → "Volume" 创建两个 Volume：
     - 挂载路径 `/app/data`（存储数据库）
     - 挂载路径 `/app/public/uploads`（存储图片）

6. **获取访问地址**：
   - 在 Settings → Networking → Generate Domain
   - 得到类似 `menu-app-production.up.railway.app` 的地址

### 访问
- 顾客端：`https://menu-app-production.up.railway.app`
- 管理端：`https://menu-app-production.up.railway.app/admin`

---

## 方式四：Render 部署（免费）

Render 提供免费 Web Service，适合自用。

### 步骤

1. **注册账号**：访问 [render.com](https://render.com)，用 GitHub 登录

2. **推送代码到 GitHub**（同 Railway 步骤 2）

3. **创建 Web Service**：
   - Dashboard → New → Web Service
   - 连接 GitHub 仓库
   - 配置：
     ```
     Name:         menu-app
     Runtime:      Node
     Build Command: npm install --registry=https://registry.npmmirror.com
     Start Command: node server.js
     ```

4. **添加持久化磁盘**（付费功能，免费版无持久化）：
   - 如需持久化，升级到 Starter 套餐（$7/月）
   - 添加 Disk：Mount Path = `/app/data`

5. **部署完成**：
   - Render 会自动构建并部署
   - 得到类似 `menu-app.onrender.com` 的地址

---

## Nginx 反向代理配置

如果需要使用域名 + HTTPS，在服务器上配置 Nginx：

```nginx
server {
    listen 80;
    server_name menu.yourdomain.com;

    # 文件上传大小限制
    client_max_body_size 10M;

    location / {
        proxy_pass http://127.0.0.1:3000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_cache_bypass $http_upgrade;
    }
}
```

### 配置 HTTPS（使用 Let's Encrypt）

```bash
# 安装 certbot
sudo apt install certbot python3-certbot-nginx

# 自动配置 SSL
sudo certbot --nginx -d menu.yourdomain.com

# 自动续期（已自动配置定时任务）
sudo certbot renew --dry-run
```

---

## 数据备份与恢复

### 备份
```bash
# 备份数据库和图片
cp data/db.json data/db.backup.$(date +%Y%m%d).json
tar -czf uploads-backup-$(date +%Y%m%d).tar.gz public/uploads/

# 或使用 Docker
docker cp menu-app:/app/data/db.json ./db.backup.json
docker cp menu-app:/app/public/uploads ./uploads-backup
```

### 恢复
```bash
# 恢复数据库
cp db.backup.json data/db.json

# 恢复图片
cp -r uploads-backup/* public/uploads/

# 重启服务
pm2 restart menu-app
# 或
docker-compose restart
```

### 自动备份（Cron）
```bash
# 每天凌晨 3 点自动备份
crontab -e
# 添加以下内容：
0 3 * * * cd /opt/menu-app && cp data/db.json data/db.$(date +\%Y\%m\%d).json && find data/ -name "db.2*.json" -mtime +30 -delete
```

---

## 常见问题

### Q: 端口被占用怎么办？
```bash
# 修改 docker-compose.yml 中的端口映射
ports:
  - "8080:3000"  # 改为 8080 端口
```

### Q: 如何修改管理员地址？
修改 `server.js` 中的路由：
```javascript
app.get('/your-secret-admin', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'admin.html'));
});
```

### Q: 图片上传失败？
- 检查 `public/uploads` 目录是否有写入权限
- Docker 方式确认 Volume 挂载正确
- Nginx 确认 `client_max_body_size` 设置足够大

### Q: 数据丢失？
- 检查是否配置了持久化存储（Volume/Disk）
- Docker 方式确认 volume 挂载路径正确
- Railway/Render 免费版可能无持久化，需配置 Volume
