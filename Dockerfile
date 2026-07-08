FROM node:18-alpine

WORKDIR /app

# 复制 package.json 并安装依赖
COPY package.json ./
RUN npm install --production --registry=https://registry.npmmirror.com

# 复制源码
COPY . .

# 创建数据目录和上传目录
RUN mkdir -p data public/uploads

# 暴露端口
EXPOSE 3000

# 数据持久化挂载点
VOLUME ["/app/data", "/app/public/uploads"]

# 启动命令
CMD ["node", "server.js"]
