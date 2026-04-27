# Dify 代理模式改造指南

本项目已根据 `dify_jetop.md` 文档改造为使用 Dify 代理服务模式。以下是改造的详细说明。

---

## 改造概述

### 改造前
- 直接调用 Dify API (`http://10.166.3.27:18380/v1`)
- 需要在前端硬编码 API Key
- 不支持多应用ID动态切换

### 改造后
- 通过代理服务器调用 Dify API (`https://test1.tepc.cn/jetopcms/KS/DifyWorkflowHandler.ashx`)
- 应用ID从URL参数动态传递，支持多应用灵活切换
- API Key 等敏感信息不再暴露在前端

---

## 新增文件

### 1. `assets/js/difyProxyService.js`
Dify 代理服务模块，提供以下核心函数：

- **`setCurrentUserID(userID)`** - 设置当前用户ID
- **`setCurrentAppId(appId)`** - 设置当前应用ID
- **`getAppParameters(overrideAppId?)`** - 获取应用配置参数
- **`fetchConversations(lastId?, limit?, overrideAppId?)`** - 获取会话列表
- **`fetchConversationMessages(conversationId, overrideAppId?)`** - 获取会话历史消息
- **`sendDifyMessage(...)`** - 发送消息并处理流式响应
- **`stopDifyMessage(taskId, userId, overrideAppId?)`** - 停止消息生成
- **`deleteConversation(conversationId, overrideAppId?)`** - 删除会话
- **`uploadFormFile(file, overrideAppId?)`** - 上传表单文件

### 2. `.env`
环境配置文件，包含：
- `DIFY_PROXY_URL` - 代理服务器地址
- `DIFY_APP_ID` - 应用ID（可选，也可通过URL传递）
- `REQUEST_TIMEOUT` - 请求超时时间

---

## 使用方式

### URL 参数传递应用ID

#### 方式1：路径参数
```
http://localhost:5173/AC07D709-2708-83A5-B733-886F97356C97
```

#### 方式2：查询参数
```
http://localhost:5173/?id=AC07D709-2708-83A5-B733-886F97356C97
```

应用启动时会自动从URL中提取应用ID，初始化代理服务。

---

## 代码改造详情

### index.js 的改动

#### 1. 配置变量变化
```javascript
// 改造前
const DIFY_API_KEY = 'app-L9lV1TkgzKSRFyJ8sEJ7VrhT';
const DIFY_API_BASE_URL = 'http://10.166.3.27:18380/v1';

// 改造后
let DIFY_APP_ID = '';
let currentUserID = '';
```

#### 2. 审核函数改造
- 移除了 API Key 的使用
- 改为调用代理服务器 URL
- 支持错误处理和用户ID传递

```javascript
// 关键改动：
const uploadResponse = await fetch(
  'https://test1.tepc.cn/jetopcms/KS/DifyWorkflowHandler.ashx',
  {
    method: 'POST',
    body: uploadFormData
  }
);

const workflowData = {
  workflow_id: DIFY_APP_ID,
  endpoint: '/workflows/run',
  http_method: 'POST',
  inputs: { /* ... */ },
  response_mode: 'blocking',
  user: currentUserID
};
```

#### 3. 初始化函数
在 `window.onload` 中添加了URL参数解析和服务初始化：

```javascript
window.onload = () => {
  // 从URL获取应用ID
  const urlPath = window.location.pathname;
  const urlParams = new URLSearchParams(window.location.search);
  
  // 方式1：路径参数
  if (urlPath && urlPath !== '/' && urlPath !== '/index.html') {
    DIFY_APP_ID = urlPath.split('/').filter(p => p && p !== 'index.html')[0];
  }
  
  // 方式2：查询参数
  if (urlParams.has('id')) {
    DIFY_APP_ID = urlParams.get('id');
  }
  
  // 生成用户ID
  const userId = 'user_' + Math.random().toString(36).substr(2, 9) + '_' + Date.now();
  setCurrentUserID(userId);
  
  if (DIFY_APP_ID) {
    setCurrentAppId(DIFY_APP_ID);
  }
};
```

### index.html 的改动

在HTML中新增代理服务脚本引用：

```html
<!-- 引入Dify代理服务 -->
<script src="./assets/js/difyProxyService.js"></script>

<!-- 引入提取的JavaScript文件 -->
<script src="./assets/js/index.js"></script>
```

---

## 代理服务请求格式

代理服务使用统一的请求格式：

```typescript
interface ProxyRequest {
  workflow_id: string;      // 应用/工作流ID
  endpoint: string;         // API端点路径（如 /chat-messages）
  http_method: string;      // HTTP方法（GET, POST, DELETE等）
  // ... 其他API参数
}
```

### 示例：发送聊天消息

```javascript
{
  workflow_id: "AC07D709-2708-83A5-B733-886F97356C97",
  endpoint: "/chat-messages",
  http_method: "POST",
  query: "你好",
  inputs: { param1: "value1" },
  response_mode: "streaming",
  user: "user_123456",
  stream: true
}
```

---

## 优势

1. **安全性** - API Key不再暴露在前端代码中
2. **灵活性** - 支持多应用ID动态切换，无需重新编译
3. **可维护性** - 代理服务集中管理，便于升级和维护
4. **可扩展性** - 代理服务可添加更多中间处理逻辑

---

## 调试建议

### 查看控制台日志
打开浏览器开发者工具，查看Console标签可以看到：

```
[DifyProxyService] 用户ID已设置: user_abc123
[App] 应用ID已设置: AC07D709-2708-83A5-B733-886F97356C97
[DifyProxyService] 发送消息: {...}
[DifyProxyService] 流事件: text_chunk
```

### 监控网络请求
在Network标签可以看到代理服务的请求：

- 上传文件请求
- 工作流执行请求
- 其他API请求

---

## 常见问题

### Q: 如何在生产环境中切换应用？

**A:** 在浏览器中访问对应的URL即可：

```javascript
// 切换到新应用
window.location.href = `http://app.example.com/?id=new_app_id`;
```

### Q: 如何处理代理服务不可用的情况？

**A:** 代理服务会返回HTTP错误，前端会捕获并显示相应的错误提示。

### Q: 是否支持流式处理？

**A:** 代理服务支持流式处理，在 `sendDifyMessage` 中通过 `onChunk` 回调接收流式数据。

---

## 下一步

如需进一步集成其他Dify功能，可参考 `dify_jetop.md` 文档中的详细API说明。

