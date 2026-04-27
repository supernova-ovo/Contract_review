# Dify Jetop API 使用文档

## 项目概述

本项目是一个基于 React + TypeScript 的智能问答应用，通过代理服务器调用 Dify API，支持多应用ID动态切换。

---

## 架构设计

### 整体流程图

```
┌─────────────────────────────────┐
│       React 前端应用             │
│   (App.tsx / Components)         │
└────────────┬────────────────────┘
             │
             ▼
┌──────────────────────────────────┐
│   difyProxyService (代理服务)    │
└────────────┬─────────────────────┘
             │
             ▼
    代理服务器
  (https://test1.tepc.cn/jetopcms/KS/DifyWorkflowHandler.ashx)
             │
             ▼
       Dify 后端服务
```

---



## 环境配置

### 1. 环境变量配置（`.env` 文件）

```bash
# Dify 代理服务器配置
REACT_APP_DIFY_PROXY_URL=https://test1.tepc.cn/jetopcms/KS/DifyWorkflowHandler.ashx
REACT_APP_DIFY_APP_ID=your_app_id_here
```

### 2. 应用ID传递方式

支持以下两种 URL 格式传递应用ID：

```bash
# 方式1：路径参数
http://localhost:5173/AC07D709-2708-83A5-B733-886F97356C97

# 方式2：查询参数
http://localhost:5173/?id=AC07D709-2708-83A5-B733-886F97356C97
```

---

## 服务导出函数

### 公共接口

#### 1. `setCurrentUserID(userID: string)`

设置当前用户ID，用于所有API请求。

```typescript
import { setCurrentUserID } from './services/difyProxyService';

// 设置用户ID
setCurrentUserID('user_123456');
```

**参数说明：**
- `userID` (string): 用户唯一标识符

---

#### 2. `setCurrentAppId(appId: string)`

设置当前应用ID。

```typescript
import { setCurrentAppId } from './services/difyProxyService';

// 设置应用ID
setCurrentAppId('AC07D709-2708-83A5-B733-886F97356C97');
```

**参数说明：**
- `appId` (string): Dify应用唯一标识符

---

#### 3. `getAppParameters(overrideAppId?: string): Promise<DifyConfig>`

获取应用配置参数，包括开场白、建议问题、文件上传配置等。

```typescript
import { getAppParameters } from './services/difyProxyService';

// 获取应用参数
try {
  const config = await getAppParameters();
  console.log('应用参数:', config);
  
  // 或使用指定的应用ID
  const customConfig = await getAppParameters('custom_app_id');
} catch (error) {
  console.error('获取参数失败:', error);
}
```

**返回值类型：**
```typescript
interface DifyConfig {
  opening_statement: string;           // 开场白
  suggested_questions: string[];       // 建议问题列表
  suggested_questions_after_answer: { enabled: boolean };
  speech_to_text: { enabled: boolean };
  retriever_resource: { enabled: boolean };
  annotation_reply: { enabled: boolean };
  user_input_form: FormField[];        // 用户输入表单
  file_upload: {
    image: { 
      enabled: boolean; 
      number_limits: number;
      transfer_methods: string[];
    };
  };
  system_parameters: Record<string, any>;
  title: string;                       // 应用标题
  description: string;                 // 应用描述
  icon: string;                        // 应用图标
  icon_type: string;                   // 图标类型 ('emoji' 或 'url')
  icon_background: string;             // 图标背景色
}
```

---

#### 4. `fetchConversations(lastId?: string, limit: number = 20, overrideAppId?: string): Promise<{data, has_more}>`

获取会话列表。

```typescript
import { fetchConversations } from './services/difyProxyService';

try {
  // 获取最新20条会话
  const result = await fetchConversations();
  console.log('会话列表:', result.data);
  console.log('还有更多:', result.has_more);
  
  // 分页获取
  const result2 = await fetchConversations('last_conversation_id', 20);
  
  // 指定应用ID获取
  const result3 = await fetchConversations(undefined, 20, 'custom_app_id');
} catch (error) {
  console.error('获取会话列表失败:', error);
}
```

**参数说明：**
- `lastId` (string, 可选): 上一页最后一条记录的ID，用于分页
- `limit` (number): 返回记录数量，默认20
- `overrideAppId` (string, 可选): 指定应用ID，覆盖默认配置

**返回值：**
```typescript
{
  data: DifyConversationItem[],  // 会话列表
  has_more: boolean              // 是否还有更多记录
}
```

**会话项类型：**
```typescript
interface DifyConversationItem {
  id: string;                   // 会话ID
  name: string;                 // 会话名称
  inputs: Record<string, any>;  // 会话输入参数
  introduction: string;         // 会话介绍
  created_at: number;           // 创建时间（毫秒）
}
```

---

#### 5. `fetchConversationMessages(conversationId: string, overrideAppId?: string): Promise<{data}>`

获取指定会话的历史消息。

```typescript
import { fetchConversationMessages } from './services/difyProxyService';

try {
  const result = await fetchConversationMessages('conversation_id_123');
  const messages = result.data;
  
  messages.forEach(msg => {
    console.log('用户问题:', msg.query);
    console.log('AI回答:', msg.answer);
  });
  
  // 指定应用ID
  const result2 = await fetchConversationMessages('conversation_id_123', 'custom_app_id');
} catch (error) {
  console.error('获取历史消息失败:', error);
}
```

**参数说明：**
- `conversationId` (string): 会话ID
- `overrideAppId` (string, 可选): 指定应用ID

**返回值：**
```typescript
{
  data: DifyHistoryMessage[]
}

interface DifyHistoryMessage {
  id: string;                   // 消息ID
  conversation_id: string;      // 所属会话ID
  inputs: Record<string, any>;  // 消息输入参数
  query: string;                // 用户问题
  answer: string;               // AI回答
  created_at: number;           // 创建时间（毫秒）
}
```

---

#### 6. `sendDifyMessage(...): Promise<void>`

发送消息给AI并处理流式响应。

```typescript
import { sendDifyMessage } from './services/difyProxyService';

// 创建中止控制器
const controller = new AbortController();

try {
  await sendDifyMessage(
    query: "你好，请介绍一下你是谁",
    inputs: { 
      param1: "value1",
      file_param: {
        transfer_method: 'local_file',
        upload_file_id: 'file_id_123',
        type: 'document'
      }
    },
    conversationId: "conv_123" || null,  // 新对话时传null
    files: [file1, file2],                // File对象数组
    controller.signal,                    // 中止信号
    
    // 流式回调 - 每个数据块到达时调用
    (chunk, conversationId, thinkingProcess) => {
      console.log('数据块:', chunk);
      console.log('会话ID:', conversationId);
      console.log('思考过程:', thinkingProcess);
    },
    
    // 完成回调 - 消息发送完成时调用
    (finalConvId, retrieverResources) => {
      console.log('最终会话ID:', finalConvId);
      console.log('引用资源:', retrieverResources);
    },
    
    // 错误回调 - 发生错误时调用
    (error) => {
      console.error('发送失败:', error);
    },
    
    overrideAppId: "custom_app_id"  // 可选的应用ID
  );
} catch (error) {
  console.error('异常:', error);
}

// 中止消息生成
controller.abort();
```

**参数说明：**

| 参数 | 类型 | 说明 |
|------|------|------|
| `query` | string | 用户问题 |
| `inputs` | Record<string, any> | 用户输入参数 |
| `conversationId` | string \| null | 会话ID，新建对话时为null |
| `files` | File[] | 聊天附件文件数组 |
| `signal` | AbortSignal | 用于中止请求的信号 |
| `onChunk` | function | 流式数据回调 |
| `onCompleted` | function | 完成回调 |
| `onError` | function | 错误回调 |
| `overrideAppId` | string \| undefined | 应用ID覆盖 |

**回调函数签名：**

```typescript
// 流式回调
onChunk(
  chunk: string,                          // 本次回复增量内容
  conversationId?: string,                // 会话ID（首次出现时）
  thinkingProcess?: string                // 思考过程（如果模型有思考）
): void

// 完成回调
onCompleted(
  conversationId: string,                 // 最终会话ID
  retrieverResources?: any[]              // 引用的知识库资源
): void

// 错误回调
onError(error: Error): void
```

**流式处理说明：**
- `onChunk` 会被多次调用，每次传递新增的内容片段
- `thinkingProcess` 用于显示模型的思考过程（使用 `<think>` 标签包装）
- 思考过程以 `[THINK_COMPLETE]` 结尾表示完成

---

#### 7. `stopDifyMessage(taskId: string, userId: string, overrideAppId?: string): Promise<void>`

中止正在生成的消息。

```typescript
import { stopDifyMessage } from './services/difyProxyService';

try {
  // task_id 在 sendDifyMessage 的 onChunk 回调中获取
  await stopDifyMessage('task_id_123', 'user_123');
} catch (error) {
  console.error('中止失败:', error);
}
```

**参数说明：**
- `taskId` (string): 任务ID，从流式响应的 `task_id` 字段获取
- `userId` (string): 用户ID
- `overrideAppId` (string, 可选): 应用ID

---

#### 8. `deleteConversation(conversationId: string, overrideAppId?: string): Promise<void>`

删除指定会话（仅代理模式可用）。

```typescript
import { deleteConversation } from './services/difyProxyService';

try {
  await deleteConversation('conversation_id_123');
  console.log('会话已删除');
  
  // 指定应用ID
  await deleteConversation('conversation_id_123', 'custom_app_id');
} catch (error) {
  console.error('删除失败:', error);
}
```

**参数说明：**
- `conversationId` (string): 会话ID
- `overrideAppId` (string, 可选): 应用ID

---

#### 9. `uploadFormFile(file: File, overrideAppId?: string): Promise<string>`

上传表单中的文件到Dify（仅代理模式）。

```typescript
import { uploadFormFile } from './services/difyProxyService';

try {
  const file = document.getElementById('fileInput').files[0];
  const uploadId = await uploadFormFile(file);
  console.log('文件上传成功，ID:', uploadId);
  
  // 使用上传ID构造文件参数
  const inputs = {
    file_field: {
      transfer_method: 'local_file',
      upload_file_id: uploadId,
      type: 'document'  // 或 'image', 'audio', 'video'
    }
  };
} catch (error) {
  console.error('上传失败:', error);
}
```

**参数说明：**
- `file` (File): 要上传的文件
- `overrideAppId` (string, 可选): 应用ID

**返回值：** 文件在服务器的唯一ID

---

## 代理服务特殊请求体格式

代理模式下的请求体格式（由服务内部自动处理）：

```typescript
interface ProxyRequest {
  workflow_id: string;      // 应用/工作流ID
  endpoint: string;         // API端点路径（如 /chat-messages）
  http_method: string;      // HTTP方法（GET, POST, DELETE等）
  // ... 其他API参数
}
```

### 示例：发送聊天消息

```typescript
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

### 示例：获取会话列表

```typescript
{
  workflow_id: "AC07D709-2708-83A5-B733-886F97356C97",
  endpoint: "/conversations?user=user_123456&limit=20",
  http_method: "GET"
}
```

---



## 使用示例

### 完整的聊天流程

```typescript
import { 
  setCurrentUserID, 
  setCurrentAppId,
  getAppParameters, 
  fetchConversations, 
  sendDifyMessage 
} from './services/difyProxyService';

async function initializeChat() {
  // 1. 设置用户ID
  const userId = 'user_' + Math.random().toString(36).substr(2, 9);
  setCurrentUserID(userId);
  
  // 2. 从URL获取应用ID
  const appId = new URLSearchParams(window.location.search).get('id');
  if (appId) {
    setCurrentAppId(appId);
  }
  
  // 3. 获取应用配置
  try {
    const config = await getAppParameters(appId);
    console.log('应用标题:', config.title);
    console.log('开场白:', config.opening_statement);
    console.log('建议问题:', config.suggested_questions);
  } catch (error) {
    console.error('配置获取失败:', error);
  }
  
  // 4. 获取会话历史
  try {
    const { data: conversations } = await fetchConversations(undefined, 20, appId);
    console.log('会话列表:', conversations);
  } catch (error) {
    console.error('会话列表获取失败:', error);
  }
}

async function sendMessage(question: string) {
  const controller = new AbortController();
  let fullResponse = '';
  
  try {
    await sendDifyMessage(
      question,
      {},  // 空inputs
      null,  // 新对话
      [],  // 无文件
      controller.signal,
      
      // 处理流式数据
      (chunk, convId, thinking) => {
        fullResponse += chunk;
        console.log('实时回复:', chunk);
        if (thinking) {
          console.log('思考过程:', thinking);
        }
      },
      
      // 完成处理
      (finalConvId, resources) => {
        console.log('完整回复:', fullResponse);
        console.log('会话ID:', finalConvId);
        console.log('引用资源:', resources);
      },
      
      // 错误处理
      (error) => {
        console.error('发送失败:', error.message);
      }
    );
  } catch (error) {
    console.error('异常:', error);
  }
}
```

### React 组件集成示例

```typescript
import React, { useState, useRef } from 'react';
import { sendDifyMessage, setCurrentUserID } from './services/difyProxyService';

export function ChatComponent() {
  const [messages, setMessages] = useState<Array<{role: 'user' | 'assistant', content: string}>>([]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const abortRef = useRef<AbortController>();
  
  React.useEffect(() => {
    setCurrentUserID('user_' + Date.now());
  }, []);
  
  const handleSend = async () => {
    if (!input.trim()) return;
    
    // 添加用户消息
    setMessages(prev => [...prev, { role: 'user', content: input }]);
    setInput('');
    setIsLoading(true);
    
    const controller = new AbortController();
    abortRef.current = controller;
    
    let aiResponse = '';
    
    try {
      await sendDifyMessage(
        input,
        {},
        null,
        [],
        controller.signal,
        (chunk) => {
          aiResponse += chunk;
          setMessages(prev => [
            ...prev.slice(0, -1),
            { role: 'assistant', content: aiResponse }
          ]);
        },
        () => {
          setIsLoading(false);
        },
        (error) => {
          setMessages(prev => [...prev, { 
            role: 'assistant', 
            content: `错误: ${error.message}` 
          }]);
          setIsLoading(false);
        }
      );
    } catch (error) {
      console.error('异常:', error);
      setIsLoading(false);
    }
  };
  
  const handleStop = () => {
    abortRef.current?.abort();
  };
  
  return (
    <div>
      <div className="messages">
        {messages.map((msg, idx) => (
          <div key={idx} className={msg.role}>
            {msg.content}
          </div>
        ))}
      </div>
      <input 
        value={input} 
        onChange={(e) => setInput(e.target.value)}
        disabled={isLoading}
      />
      <button onClick={handleSend} disabled={isLoading}>
        发送
      </button>
      {isLoading && <button onClick={handleStop}>停止</button>}
    </div>
  );
}
```

---

## 错误处理

### 常见错误及处理

```typescript
try {
  await sendDifyMessage(...);
} catch (error) {
  if (error.message.includes('502')) {
    console.log('代理服务器连接失败');
  } else if (error.message.includes('超时')) {
    console.log('请求超时，请稍后重试');
  } else if (error.name === 'AbortError') {
    console.log('用户已取消请求');
  } else {
    console.log('其他错误:', error.message);
  }
}
```

### 错误类型

| 错误 | 原因 | 解决方案 |
|------|------|----------|
| 502 Bad Gateway | 代理服务器无法连接 | 检查代理服务器配置和网络 |
| 超时 | 请求耗时过长 | 增加超时时间或检查网络 |
| AbortError | 用户中止请求 | 正常，无需处理 |

---

## 调试建议

### 启用日志

服务文件中已包含注释掉的 `console.log`，可取消注释以查看详细日志：

```typescript
// 取消注释这些行来启用调试
// console.log("[Dify Service] 发送消息...", { query, inputs, conversationId, files });
// console.log("[Dify Stream Event]", json.event, json);
```

### 监控网络请求

使用浏览器开发者工具的 Network 标签查看：

1. **GET /parameters** - 获取配置
2. **GET /conversations** - 获取会话列表
3. **POST /chat-messages** - 发送消息（Server-Sent Events）
4. **POST /files/upload** - 上传文件
5. **POST /chat-messages/{taskId}/stop** - 停止任务

### 检查控制台输出

```typescript
// 在 App.tsx 中的日志输出：
[App] 用户信息获取成功，用户ID: user_abc123
[App] URL中包含应用ID，将使用该ID: AC07D709-2708-83A5-B733-886F97356C97
[App] 会话列表获取成功: [...]
```

---

## 性能优化

### 1. 请求超时控制

```typescript
// 服务中已配置30秒超时
const controller = new AbortController();
const timeoutId = setTimeout(() => controller.abort(), 30000);
```

### 2. 缓冲区管理

```typescript
// 流式处理时限制缓冲区大小
if (buffer.length > 100000) { // 100KB限制
  buffer = buffer.substring(buffer.length - 10000); // 只保留最后10KB
}
```

### 3. 分页获取

```typescript
// 分页加载会话列表
let lastId = undefined;
while (hasMore) {
  const { data, has_more } = await fetchConversations(lastId, 20);
  // 处理数据...
  lastId = data[data.length - 1].id;
  hasMore = has_more;
}
```

---

## 常见问题

### Q1: 如何在多个应用间切换？

**A:** 通过URL参数传递应用ID：

```javascript
// 编程方式
navigate(`/?id=${newAppId}`);

// 或直接访问
window.location.href = `http://app.example.com/?id=new_app_id`;
```

### Q2: 思考过程（CoT）如何显示？

**A:** Dify 会在回复中包含 `<think>` 标签：

```typescript
(chunk, convId, thinking) => {
  // thinking 包含思考过程内容
  if (thinking && thinking.endsWith('[THINK_COMPLETE]')) {
    console.log('思考过程已完成:', thinking);
  }
}
```

### Q3: 如何处理大文件上传？

**A:** 文件大小限制在系统参数中配置，单个文件通常不超过10MB：

```typescript
const maxSize = config?.system_parameters?.file_size_limit * 1024 * 1024;
if (file.size > maxSize) {
  console.error('文件过大');
}
```

### Q4: 代理服务器返回错误怎么办？

**A:** 检查以下几点：

1. 代理服务器地址配置是否正确
2. 代理服务器是否正在运行
3. 应用ID是否有效
4. 网络连接是否正常

---

## 总结

本文档涵盖了项目通过代理服务器调用 Dify API 的完整使用方式，包括：

✅ 环境配置和应用ID传递  
✅ 所有导出服务函数的详细说明  
✅ 代理请求格式详解  
✅ 完整的使用示例  
✅ 错误处理和调试建议  

按照本文档集成和开发，即可快速完成智能问答功能。

