# Dify API 文档

## 概述

Dify API 是一个对话应用支持会话持久化的API，可将之前的聊天记录作为上下文进行回答，适用于聊天/客服 AI 等场景。

### 基础信息

- **API 服务器**: http://10.166.3.27:18380/v1
- **基础 URL**: http://10.166.3.27/v1

### 鉴权

Service API 使用 API-Key 进行鉴权。强烈建议开发者把 API-Key 放在后端存储，而非分享或者放在客户端存储，以免 API-Key 泄露，导致财产损失。

所有 API 请求都应在 Authorization HTTP Header 中包含您的 API-Key，如下所示：

```
Authorization: Bearer {API_KEY}
```
api_key = "app-L9lV1TkgzKSRFyJ8sEJ7VrhT"
## API 接口

### 1. 发送对话消息

**接口**: `POST /chat-messages`

**描述**: 创建会话消息。

#### 请求参数

| 参数名 | 类型 | 必填 | 描述 |
|--------|------|------|------|
| query | string | 是 | 用户输入/提问内容 |
| inputs | object | 否 | 允许传入 App 定义的各变量值。默认 {} |
| response_mode | string | 是 | streaming 流式模式（推荐）或 blocking 阻塞模式 |
| user | string | 是 | 用户标识，用于定义终端用户的身份 |
| conversation_id | string | 否 | 会话 ID，需要基于之前的聊天记录继续对话时必须传 |
| files | array[object] | 否 | 文件列表，适用于传入文件结合文本理解并回答问题 |
| auto_generate_name | bool | 否 | 自动生成标题，默认 true |
| workflow_id | string | 否 | 工作流ID，用于指定特定版本 |
| trace_id | string | 否 | 链路追踪ID |

#### files 参数说明

| 参数名 | 类型 | 描述 |
|--------|------|------|
| type | string | 支持类型：document, image, audio, video, custom |
| transfer_method | string | 传递方式：remote_url 或 local_file |
| url | string | 图片地址（仅当传递方式为 remote_url 时） |
| upload_file_id | string | 上传文件 ID（仅当传递方式为 local_file 时） |

#### 支持的文件类型

- **document**: 'TXT', 'MD', 'MARKDOWN', 'PDF', 'HTML', 'XLSX', 'XLS', 'DOCX', 'CSV', 'EML', 'MSG', 'PPTX', 'PPT', 'XML', 'EPUB'
- **image**: 'JPG', 'JPEG', 'PNG', 'GIF', 'WEBP', 'SVG'
- **audio**: 'MP3', 'M4A', 'WAV', 'WEBM', 'AMR'
- **video**: 'MP4', 'MOV', 'MPEG', 'MPGA'
- **custom**: 其他文件类型

#### 响应

当 response_mode 为 blocking 时，返回 ChatCompletionResponse object。
当 response_mode 为 streaming 时，返回 ChunkChatCompletionResponse object 流式序列。

##### ChatCompletionResponse

| 参数名 | 类型 | 描述 |
|--------|------|------|
| event | string | 事件类型，固定为 message |
| task_id | string | 任务 ID，用于请求跟踪 |
| id | string | 唯一ID |
| message_id | string | 消息唯一 ID |
| conversation_id | string | 会话 ID |
| mode | string | App 模式，固定为 chat |
| answer | string | 完整回复内容 |
| metadata | object | 元数据 |
| usage | Usage | 模型用量信息 |
| retriever_resources | array[RetrieverResource] | 引用和归属分段列表 |
| created_at | int | 消息创建时间戳 |

##### ChunkChatCompletionResponse 流式事件

###### event: message
LLM 返回文本块事件，即：完整的文本以分块的方式输出。

| 参数名 | 类型 | 描述 |
|--------|------|------|
| task_id | string | 任务 ID |
| message_id | string | 消息唯一 ID |
| conversation_id | string | 会话 ID |
| answer | string | LLM 返回文本块内容 |
| created_at | int | 创建时间戳 |

###### event: message_file
文件事件，表示有新文件需要展示。

| 参数名 | 类型 | 描述 |
|--------|------|------|
| id | string | 文件唯一ID |
| type | string | 文件类型，目前仅为image |
| belongs_to | string | 文件归属，user或assistant |
| url | string | 文件访问地址 |
| conversation_id | string | 会话ID |

###### event: message_end
消息结束事件，收到此事件则代表流式返回结束。

| 参数名 | 类型 | 描述 |
|--------|------|------|
| task_id | string | 任务 ID |
| message_id | string | 消息唯一 ID |
| conversation_id | string | 会话 ID |
| metadata | object | 元数据 |
| usage | Usage | 模型用量信息 |
| retriever_resources | array[RetrieverResource] | 引用和归属分段列表 |

###### event: tts_message
TTS 音频流事件，即：语音合成输出。

| 参数名 | 类型 | 描述 |
|--------|------|------|
| task_id | string | 任务 ID |
| message_id | string | 消息唯一 ID |
| audio | string | 语音合成之后的音频块使用 Base64 编码之后的文本内容 |
| created_at | int | 创建时间戳 |

###### event: tts_message_end
TTS 音频流结束事件。

| 参数名 | 类型 | 描述 |
|--------|------|------|
| task_id | string | 任务 ID |
| message_id | string | 消息唯一 ID |
| audio | string | 结束事件是没有音频的，所以这里是空字符串 |
| created_at | int | 创建时间戳 |

###### event: message_replace
消息内容替换事件。

| 参数名 | 类型 | 描述 |
|--------|------|------|
| task_id | string | 任务 ID |
| message_id | string | 消息唯一 ID |
| conversation_id | string | 会话 ID |
| answer | string | 替换内容 |
| created_at | int | 创建时间戳 |

###### event: workflow_started
workflow 开始执行。

| 参数名 | 类型 | 描述 |
|--------|------|------|
| task_id | string | 任务 ID |
| workflow_run_id | string | workflow 执行 ID |
| event | string | 固定为 workflow_started |
| data | object | 详细内容 |

###### event: node_started
node 开始执行。

| 参数名 | 类型 | 描述 |
|--------|------|------|
| task_id | string | 任务 ID |
| workflow_run_id | string | workflow 执行 ID |
| event | string | 固定为 node_started |
| data | object | 详细内容 |

###### event: node_finished
node 执行结束。

| 参数名 | 类型 | 描述 |
|--------|------|------|
| task_id | string | 任务 ID |
| workflow_run_id | string | workflow 执行 ID |
| event | string | 固定为 node_finished |
| data | object | 详细内容 |

###### event: workflow_finished
workflow 执行结束。

| 参数名 | 类型 | 描述 |
|--------|------|------|
| task_id | string | 任务 ID |
| workflow_run_id | string | workflow 执行 ID |
| event | string | 固定为 workflow_finished |
| data | object | 详细内容 |

###### event: error
流式输出过程中出现的异常。

| 参数名 | 类型 | 描述 |
|--------|------|------|
| task_id | string | 任务 ID |
| message_id | string | 消息唯一 ID |
| status | int | HTTP 状态码 |
| code | string | 错误码 |
| message | string | 错误消息 |

###### event: ping
每 10s 一次的 ping 事件，保持连接存活。

#### 错误码

| 状态码 | 错误码 | 描述 |
|--------|--------|------|
| 404 | - | 对话不存在 |
| 400 | invalid_param | 传入参数异常 |
| 400 | app_unavailable | App 配置不可用 |
| 400 | provider_not_initialize | 无可用模型凭据配置 |
| 400 | provider_quota_exceeded | 模型调用额度不足 |
| 400 | model_currently_not_support | 当前模型不可用 |
| 400 | workflow_not_found | 指定的工作流版本未找到 |
| 400 | draft_workflow_error | 无法使用草稿工作流版本 |
| 400 | workflow_id_format_error | 工作流ID格式错误，需要UUID格式 |
| 400 | completion_request_error | 文本生成失败 |
| 500 | - | 服务内部异常 |

#### 请求示例

```bash
curl -X POST 'http://10.166.3.27/v1/chat-messages' \
--header 'Authorization: Bearer {api_key}' \
--header 'Content-Type: application/json' \
--data-raw '{
  "inputs": {},
  "query": "What are the specs of the iPhone 13 Pro Max?",
  "response_mode": "streaming",
  "conversation_id": "",
  "user": "abc-123",
  "files": [
      {
          "type": "image",
          "transfer_method": "remote_url",
          "url": "https://cloud.dify.ai/logo/logo-site.png"
      }
  ]
}'
```

#### 响应示例

##### 阻塞模式

```json
{
    "event": "message",
    "task_id": "c3800678-a077-43df-a102-53f23ed20b88",
    "id": "9da23599-e713-473b-982c-4328d4f5c78a",
    "message_id": "9da23599-e713-473b-982c-4328d4f5c78a",
    "conversation_id": "45701982-8118-4bc5-8e9b-64562b4555f2",
    "mode": "chat",
    "answer": "iPhone 13 Pro Max specs are listed here:...",
    "metadata": {
        "usage": {
            "prompt_tokens": 1033,
            "prompt_unit_price": "0.001",
            "prompt_price_unit": "0.001",
            "prompt_price": "0.0010330",
            "completion_tokens": 128,
            "completion_unit_price": "0.002",
            "completion_price_unit": "0.001",
            "completion_price": "0.0002560",
            "total_tokens": 1161,
            "total_price": "0.0012890",
            "currency": "USD",
            "latency": 0.7682376249867957
        },
        "retriever_resources": [
            {
                "position": 1,
                "dataset_id": "101b4c97-fc2e-463c-90b1-5261a4cdcafb",
                "dataset_name": "iPhone",
                "document_id": "8dd1ad74-0b5f-4175-b735-7d98bbbb4e00",
                "document_name": "iPhone List",
                "segment_id": "ed599c7f-2766-4294-9d1d-e5235a61270a",
                "score": 0.98457545,
                "content": "\"Model\",\"Release Date\",\"Display Size\",\"Resolution\",\"Processor\",\"RAM\",\"Storage\",\"Camera\",\"Battery\",\"Operating System\"\n\"iPhone 13 Pro Max\",\"September 24, 2021\",\"6.7 inch\",\"1284 x 2778\",\"Hexa-core (2x3.23 GHz Avalanche + 4x1.82 GHz Blizzard)\",\"6 GB\",\"128, 256, 512 GB, 1TB\",\"12 MP\",\"4352 mAh\",\"iOS 15\""
            }
        ]
    },
    "created_at": 1705407629
}
```

##### 流式模式

```
data: {"event": "workflow_started", "task_id": "5ad4cb98-f0c7-4085-b384-88c403be6290", "workflow_run_id": "5ad498-f0c7-4085-b384-88cbe6290", "data": {"id": "5ad498-f0c7-4085-b384-88cbe6290", "workflow_id": "dfjasklfjdslag", "created_at": 1679586595}}
data: {"event": "node_started", "task_id": "5ad4cb98-f0c7-4085-b384-88c403be6290", "workflow_run_id": "5ad498-f0c7-4085-b384-88cbe6290", "data": {"id": "5ad498-f0c7-4085-b384-88cbe6290", "node_id": "dfjasklfjdslag", "node_type": "start", "title": "Start", "index": 0, "predecessor_node_id": "fdljewklfklgejlglsd", "inputs": {}, "created_at": 1679586595}}
data: {"event": "node_finished", "task_id": "5ad4cb98-f0c7-4085-b384-88c403be6290", "workflow_run_id": "5ad498-f0c7-4085-b384-88cbe6290", "data": {"id": "5ad498-f0c7-4085-b384-88cbe6290", "node_id": "dfjasklfjdslag", "node_type": "start", "title": "Start", "index": 0, "predecessor_node_id": "fdljewklfklgejlglsd", "inputs": {}, "outputs": {}, "status": "succeeded", "elapsed_time": 0.324, "execution_metadata": {"total_tokens": 63127864, "total_price": 2.378, "currency": "USD"},  "created_at": 1679586595}}
data: {"event": "workflow_finished", "task_id": "5ad4cb98-f0c7-4085-b384-88c403be6290", "workflow_run_id": "5ad498-f0c7-4085-b384-88cbe6290", "data": {"id": "5ad498-f0c7-4085-b384-88cbe6290", "workflow_id": "dfjasklfjdslag", "outputs": {}, "status": "succeeded", "elapsed_time": 0.324, "total_tokens": 63127864, "total_steps": "1", "created_at": 1679586595, "finished_at": 1679976595}}
data: {"event": "message", "message_id": "5ad4cb98-f0c7-4085-b384-88c403be6290", "conversation_id": "45701982-8118-4bc5-8e9b-64562b4555f2", "answer": " I", "created_at": 1679586595}
data: {"event": "message", "message_id": "5ad4cb98-f0c7-4085-b384-88c403be6290", "conversation_id": "45701982-8118-4bc5-8e9b-64562b4555f2", "answer": "'m", "created_at": 1679586595}
data: {"event": "message", "message_id": "5ad4cb98-f0c7-4085-b384-88c403be6290", "conversation_id": "45701982-8118-4bc5-8e9b-64562b4555f2", "answer": " glad", "created_at": 1679586595}
data: {"event": "message", "message_id": "5ad4cb98-f0c7-4085-b384-88c403be6290", "conversation_id": "45701982-8118-4bc5-8e9b-64562b4555f2", "answer": " to", "created_at": 1679586595}
data: {"event": "message", "message_id" : "5ad4cb98-f0c7-4085-b384-88c403be6290", "conversation_id": "45701982-8118-4bc5-8e9b-64562b4555f2", "answer": " meet", "created_at": 1679586595}
data: {"event": "message", "message_id" : "5ad4cb98-f0c7-4085-b384-88c403be6290", "conversation_id": "45701982-8118-4bc5-8e9b-64562b4555f2", "answer": " you", "created_at": 1679586595}
data: {"event": "message_end", "id": "5e52ce04-874b-4d27-9045-b3bc80def685", "conversation_id": "45701982-8118-4bc5-8e9b-64562b4555f2", "metadata": {"usage": {"prompt_tokens": 1033, "prompt_unit_price": "0.001", "prompt_price_unit": "0.001", "prompt_price": "0.0010330", "completion_tokens": 135, "completion_unit_price": "0.002", "completion_price_unit": "0.001", "completion_price": "0.0002700", "total_tokens": 1168, "total_price": "0.0013030", "currency": "USD", "latency": 1.381760165997548}, "retriever_resources": [{"position": 1, "dataset_id": "101b4c97-fc2e-463c-90b1-5261a4cdcafb", "dataset_name": "iPhone", "document_id": "8dd1ad74-0b5f-4175-b735-7d98bbbb4e00", "document_name": "iPhone List", "segment_id": "ed599c7f-2766-4294-9d1d-e5235a61270a", "score": 0.98457545, "content": "\"Model\",\"Release Date\",\"Display Size\",\"Resolution\",\"Processor\",\"RAM\",\"Storage\",\"Camera\",\"Battery\",\"Operating System\"\n\"iPhone 13 Pro Max\",\"September 24, 2021\",\"6.7 inch\",\"1284 x 2778\",\"Hexa-core (2x3.23 GHz Avalanche + 4x1.82 GHz Blizzard)\",\"6 GB\",\"128, 256, 512 GB, 1TB\",\"12 MP\",\"4352 mAh\",\"iOS 15\""}]}}
data: {"event": "tts_message", "conversation_id": "23dd85f3-1a41-4ea0-b7a9-062734ccfaf9", "message_id": "a8bdc41c-13b2-4c18-bfd9-054b9803038c", "created_at": 1721205487, "task_id": "3bf8a0bb-e73b-4690-9e66-4e429bad8ee7", "audio": "qqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqq"}
data: {"event": "tts_message_end", "conversation_id": "23dd85f3-1a41-4ea0-b7a9-062734ccfaf9", "message_id": "a8bdc41c-13b2-4c18-bfd9-054b9803038c", "created_at": 1721205487, "task_id": "3bf8a0bb-e73b-4690-9e66-4e429bad8ee7", "audio": ""}
```

### 2. 上传文件

**接口**: `POST /files/upload`

**描述**: 上传文件并在发送消息时使用，可实现图文多模态理解。支持您的应用程序所支持的所有格式。上传的文件仅供当前终端用户使用。

#### 请求参数

该接口需使用 multipart/form-data 进行请求。

| 参数名 | 类型 | 必填 | 描述 |
|--------|------|------|------|
| file | file | 是 | 要上传的文件 |
| user | string | 是 | 用户标识，必须和发送消息接口传入 user 保持一致 |

#### 响应

成功上传后，服务器会返回文件的 ID 和相关信息。

| 参数名 | 类型 | 描述 |
|--------|------|------|
| id | uuid | ID |
| name | string | 文件名 |
| size | int | 文件大小（byte） |
| extension | string | 文件后缀 |
| mime_type | string | 文件 mime-type |
| created_by | uuid | 上传人 ID |
| created_at | timestamp | 上传时间 |

#### 错误码

| 状态码 | 错误码 | 描述 |
|--------|--------|------|
| 400 | no_file_uploaded | 必须提供文件 |
| 400 | too_many_files | 目前只接受一个文件 |
| 400 | unsupported_preview | 该文件不支持预览 |
| 400 | unsupported_estimate | 该文件不支持估算 |
| 413 | - | 文件太大 |
| 415 | unsupported_file_type | 不支持的扩展名，当前只接受文档类文件 |
| 503 | s3_connection_failed | 无法连接到 S3 服务 |
| 503 | s3_permission_denied | 无权限上传文件到 S3 |
| 503 | s3_file_too_large | 文件超出 S3 大小限制 |

#### 请求示例

```bash
curl -X POST 'http://10.166.3.27/v1/files/upload' \
--header 'Authorization: Bearer {api_key}' \
--form 'file=@localfile;type=image/[png|jpeg|jpg|webp|gif]' \
--form 'user=abc-123'
```

#### 响应示例

```json
{
  "id": "72fa9618-8f89-4a37-9b33-7e1178a24a67",
  "name": "example.png",
  "size": 1024,
  "extension": "png",
  "mime_type": "image/png",
  "created_by": 123,
  "created_at": 1577836800
}
```

### 3. 文件预览

**接口**: `GET /files/:file_id/preview`

**描述**: 预览或下载已上传的文件。此端点允许您访问先前通过文件上传 API 上传的文件。文件只能在属于请求应用程序的消息范围内访问。

#### 路径参数

| 参数名 | 类型 | 必填 | 描述 |
|--------|------|------|------|
| file_id | string | 是 | 要预览的文件的唯一标识符，从文件上传 API 响应中获得 |

#### 查询参数

| 参数名 | 类型 | 必填 | 描述 |
|--------|------|------|------|
| as_attachment | boolean | 否 | 是否强制将文件作为附件下载。默认为 false（在浏览器中预览） |

#### 响应

返回带有适当浏览器显示或下载标头的文件内容。

- Content-Type: 根据文件 MIME 类型设置
- Content-Length: 文件大小（以字节为单位，如果可用）
- Content-Disposition: 如果 as_attachment=true 则设置为 "attachment"
- Cache-Control: 用于性能的缓存标头
- Accept-Ranges: 对于音频/视频文件设置为 "bytes"

#### 错误码

| 状态码 | 错误码 | 描述 |
|--------|--------|------|
| 400 | invalid_param | 参数输入异常 |
| 403 | file_access_denied | 文件访问被拒绝或文件不属于当前应用程序 |
| 404 | file_not_found | 文件未找到或已被删除 |
| 500 | - | 服务内部错误 |

#### 请求示例

##### 预览文件

```bash
curl -X GET 'http://10.166.3.27/v1/files/72fa9618-8f89-4a37-9b33-7e1178a24a67/preview' \
--header 'Authorization: Bearer {api_key}'
```

##### 下载文件

```bash
curl -X GET 'http://10.166.3.27/v1/files/72fa9618-8f89-4a37-9b33-7e1178a24a67/preview?as_attachment=true' \
--header 'Authorization: Bearer {api_key}' \
--output downloaded_file.png
```

#### 响应标头示例

##### 预览响应标头

```
Content-Type: image/png
Content-Length: 1024
Cache-Control: public, max-age=3600
```

##### 下载响应标头

```
Content-Type: image/png
Content-Length: 1024
Content-Disposition: attachment; filename*=UTF-8''example.png
Cache-Control: public, max-age=3600
```

### 4. 停止响应

**接口**: `POST /chat-messages/:task_id/stop`

**描述**: 仅支持流式模式。

#### 路径参数

| 参数名 | 类型 | 必填 | 描述 |
|--------|------|------|------|
| task_id | string | 是 | 任务 ID，可在流式返回 Chunk 中获取 |

#### 请求参数

| 参数名 | 类型 | 必填 | 描述 |
|--------|------|------|------|
| user | string | 是 | 用户标识，必须和发送消息接口传入 user 保持一致 |

#### 响应

| 参数名 | 类型 | 描述 |
|--------|------|------|
| result | string | 固定返回 success |

#### 请求示例

```bash
curl -X POST 'http://10.166.3.27/v1/chat-messages/:task_id/stop' \
-H 'Authorization: Bearer {api_key}' \
-H 'Content-Type: application/json' \
--data-raw '{
  "user": "abc-123"
}'
```

#### 响应示例

```json
{
  "result": "success"
}
```

### 5. 消息反馈（点赞）

**接口**: `POST /messages/:message_id/feedbacks`

**描述**: 消息终端用户反馈、点赞，方便应用开发者优化输出预期。

#### 路径参数

| 参数名 | 类型 | 必填 | 描述 |
|--------|------|------|------|
| message_id | string | 是 | 消息 ID |

#### 请求参数

| 参数名 | 类型 | 必填 | 描述 |
|--------|------|------|------|
| rating | string | 是 | 点赞 like, 点踩 dislike, 撤销点赞 null |
| user | string | 是 | 用户标识，由开发者定义规则，需保证用户标识在应用内唯一 |
| content | string | 否 | 消息反馈的具体信息 |

#### 响应

| 参数名 | 类型 | 描述 |
|--------|------|------|
| result | string | 固定返回 success |

#### 请求示例

```bash
curl -X POST 'http://10.166.3.27/v1/messages/:message_id/feedbacks' \
--header 'Authorization: Bearer {api_key}' \
--header 'Content-Type: application/json' \
--data-raw '{
  "rating": "like",
  "user": "abc-123",
  "content": "message feedback information"
}'
```

#### 响应示例

```json
{
  "result": "success"
}
```

### 6. 获取APP的消息点赞和反馈

**接口**: `GET /app/feedbacks`

**描述**: 获取应用的终端用户反馈、点赞。

#### 查询参数

| 参数名 | 类型 | 必填 | 描述 |
|--------|------|------|------|
| page | string | 否 | 分页，默认值：1 |
| limit | string | 否 | 每页数量，默认值：20 |

#### 响应

| 参数名 | 类型 | 描述 |
|--------|------|------|
| data | List | 返回该APP的点赞、反馈列表 |

#### 请求示例

```bash
curl -X GET 'http://10.166.3.27/v1/app/feedbacks?page=1&limit=20' \
--header 'Authorization: Bearer {api_key}' \
--header 'Content-Type: application/json'
```

#### 响应示例

```json
{
    "data": [
        {
            "id": "8c0fbed8-e2f9-49ff-9f0e-15a35bdd0e25",
            "app_id": "f252d396-fe48-450e-94ec-e184218e7346",
            "conversation_id": "2397604b-9deb-430e-b285-4726e51fd62d",
            "message_id": "709c0b0f-0a96-4a4e-91a4-ec0889937b11",
            "rating": "like",
            "content": "message feedback information-3",
            "from_source": "user",
            "from_end_user_id": "74286412-9a1a-42c1-929c-01edb1d381d5",
            "from_account_id": null,
            "created_at": "2025-04-24T09:24:38",
            "updated_at": "2025-04-24T09:24:38"
        }
    ]
}
```

### 7. 获取下一轮建议问题列表

**接口**: `GET /messages/{message_id}/suggested`

**描述**: 获取下一轮建议问题列表。

#### 路径参数

| 参数名 | 类型 | 必填 | 描述 |
|--------|------|------|------|
| message_id | string | 是 | Message ID |

#### 查询参数

| 参数名 | 类型 | 必填 | 描述 |
|--------|------|------|------|
| user | string | 是 | 用户标识，由开发者定义规则，需保证用户标识在应用内唯一 |

#### 响应

| 参数名 | 类型 | 描述 |
|--------|------|------|
| result | string | 固定返回 success |
| data | array | 建议问题列表 |

#### 请求示例

```bash
curl --location --request GET 'http://10.166.3.27/v1/messages/{message_id}/suggested?user=abc-123' \
--header 'Authorization: Bearer ENTER-YOUR-SECRET-KEY' \
--header 'Content-Type: application/json'
```

#### 响应示例

```json
{
  "result": "success",
  "data": [
        "a",
        "b",
        "c"
    ]
}
```

### 8. 获取会话历史消息

**接口**: `GET /messages`

**描述**: 滚动加载形式返回历史聊天记录，第一页返回最新 limit 条，即：倒序返回。

#### 查询参数

| 参数名 | 类型 | 必填 | 描述 |
|--------|------|------|------|
| conversation_id | string | 是 | 会话 ID |
| user | string | 是 | 用户标识，由开发者定义规则，需保证用户标识在应用内唯一 |
| first_id | string | 否 | 当前页第一条聊天记录的 ID，默认 null |
| limit | int | 否 | 一次请求返回多少条聊天记录，默认 20 条 |

#### 响应

| 参数名 | 类型 | 描述 |
|--------|------|------|
| data | array[object] | 消息列表 |
| has_more | bool | 是否存在下一页 |
| limit | int | 返回条数，若传入超过系统限制，返回系统限制数量 |

#### data 参数说明

| 参数名 | 类型 | 描述 |
|--------|------|------|
| id | string | 消息 ID |
| conversation_id | string | 会话 ID |
| inputs | object | 用户输入参数 |
| query | string | 用户输入 / 提问内容 |
| message_files | array[object] | 消息文件 |
| answer | string | 回答消息内容 |
| created_at | timestamp | 创建时间 |
| feedback | object | 反馈信息 |
| retriever_resources | array[RetrieverResource] | 引用和归属分段列表 |

#### message_files 参数说明

| 参数名 | 类型 | 描述 |
|--------|------|------|
| id | string | ID |
| type | string | 文件类型，image 图片 |
| url | string | 文件预览地址，使用文件预览 API 访问文件 |
| belongs_to | string | 文件归属方，user 或 assistant |

#### feedback 参数说明

| 参数名 | 类型 | 描述 |
|--------|------|------|
| rating | string | 点赞 like / 点踩 dislike |

#### 请求示例

```bash
curl -X GET 'http://10.166.3.27/v1/messages?user=abc-123&conversation_id={conversation_id}' \
--header 'Authorization: Bearer {api_key}'
```

#### 响应示例

```json
{
"limit": 20,
"has_more": false,
"data": [
    {
        "id": "a076a87f-31e5-48dc-b452-0061adbbc922",
        "conversation_id": "cd78daf6-f9e4-4463-9ff2-54257230a0ce",
        "inputs": {
            "name": "dify"
        },
        "query": "iphone 13 pro",
        "answer": "The iPhone 13 Pro, released on September 24, 2021, features a 6.1-inch display with a resolution of 1170 x 2532. It is equipped with a Hexa-core (2x3.23 GHz Avalanche + 4x1.82 GHz Blizzard) processor, 6 GB of RAM, and offers storage options of 128 GB, 256 GB, 512 GB, and 1 TB. The camera is 12 MP, the battery capacity is 3095 mAh, and it runs on iOS 15.",
        "message_files": [],
        "feedback": null,
        "retriever_resources": [
            {
                "position": 1,
                "dataset_id": "101b4c97-fc2e-463c-90b1-5261a4cdcafb",
                "dataset_name": "iPhone",
                "document_id": "8dd1ad74-0b5f-4175-b735-7d98bbbb4e00",
                "document_name": "iPhone List",
                "segment_id": "ed599c7f-2766-4294-9d1d-e5235a61270a",
                "score": 0.98457545,
                "content": "\"Model\",\"Release Date\",\"Display Size\",\"Resolution\",\"Processor\",\"RAM\",\"Storage\",\"Camera\",\"Battery\",\"Operating System\"\n\"iPhone 13 Pro Max\",\"September 24, 2021\",\"6.7 inch\",\"1284 x 2778\",\"Hexa-core (2x3.23 GHz Avalanche + 4x1.82 GHz Blizzard)\",\"6 GB\",\"128, 256, 512 GB, 1TB\",\"12 MP\",\"4352 mAh\",\"iOS 15\""
            }
        ],
        "created_at": 1705569239
    }
  ]
}
```

### 9. 获取会话列表

**接口**: `GET /conversations`

**描述**: 获取当前用户的会话列表，默认返回最近的 20 条。

#### 查询参数

| 参数名 | 类型 | 必填 | 描述 |
|--------|------|------|------|
| user | string | 是 | 用户标识，由开发者定义规则，需保证用户标识在应用内唯一 |
| last_id | string | 否 | 当前页最后面一条记录的 ID，默认 null |
| limit | int | 否 | 一次请求返回多少条记录，默认 20 条，最大 100 条，最小 1 条 |
| sort_by | string | 否 | 排序字段，默认 -updated_at(按更新时间倒序排列) |

#### sort_by 可选值

- created_at: 按创建时间正序排列
- -created_at: 按创建时间倒序排列
- updated_at: 按更新时间正序排列
- -updated_at: 按更新时间倒序排列

#### 响应

| 参数名 | 类型 | 描述 |
|--------|------|------|
| data | array[object] | 会话列表 |
| has_more | bool | 是否存在下一页 |
| limit | int | 返回条数，若传入超过系统限制，返回系统限制数量 |

#### data 参数说明

| 参数名 | 类型 | 描述 |
|--------|------|------|
| id | string | 会话 ID |
| name | string | 会话名称，默认由大语言模型生成 |
| inputs | object | 用户输入参数 |
| status | string | 会话状态 |
| introduction | string | 开场白 |
| created_at | timestamp | 创建时间 |
| updated_at | timestamp | 更新时间 |

#### 请求示例

```bash
curl -X GET 'http://10.166.3.27/v1/conversations?user=abc-123&last_id=&limit=20' \
--header 'Authorization: Bearer {api_key}'
```

#### 响应示例

```json
{
  "limit": 20,
  "has_more": false,
  "data": [
    {
      "id": "10799fb8-64f7-4296-bbf7-b42bfbe0ae54",
      "name": "New chat",
      "inputs": {
          "book": "book",
          "myName": "Lucy"
      },
      "status": "normal",
      "created_at": 1679667915,
      "updated_at": 1679667915
    }
  ]
}
```

### 10. 删除会话

**接口**: `DELETE /conversations/:conversation_id`

**描述**: 删除会话。

#### 路径参数

| 参数名 | 类型 | 必填 | 描述 |
|--------|------|------|------|
| conversation_id | string | 是 | 会话 ID |

#### 请求参数

| 参数名 | 类型 | 必填 | 描述 |
|--------|------|------|------|
| user | string | 是 | 用户标识，由开发者定义规则，需保证用户标识在应用内唯一 |

#### 响应

| 参数名 | 类型 | 描述 |
|--------|------|------|
| result | string | 固定返回 success |

#### 请求示例

```bash
curl -X DELETE 'http://10.166.3.27/v1/conversations/{conversation_id}' \
--header 'Content-Type: application/json' \
--header 'Accept: application/json' \
--header 'Authorization: Bearer {api_key}' \
--data '{
  "user": "abc-123"
}'
```

#### 响应示例

```
204 No Content
```

### 11. 会话重命名

**接口**: `POST /conversations/:conversation_id/name`

**描述**: 对会话进行重命名，会话名称用于显示在支持多会话的客户端上。

#### 路径参数

| 参数名 | 类型 | 必填 | 描述 |
|--------|------|------|------|
| conversation_id | string | 是 | 会话 ID |

#### 请求参数

| 参数名 | 类型 | 必填 | 描述 |
|--------|------|------|------|
| name | string | 否 | 名称，若 auto_generate 为 true 时，该参数可不传 |
| auto_generate | bool | 否 | 自动生成标题，默认 false |
| user | string | 是 | 用户标识，由开发者定义规则，需保证用户标识在应用内唯一 |

#### 响应

| 参数名 | 类型 | 描述 |
|--------|------|------|
| id | string | 会话 ID |
| name | string | 会话名称 |
| inputs | object | 用户输入参数 |
| status | string | 会话状态 |
| introduction | string | 开场白 |
| created_at | timestamp | 创建时间 |
| updated_at | timestamp | 更新时间 |

#### 请求示例

```bash
curl -X POST 'http://10.166.3.27/v1/conversations/{conversation_id}/name' \
--header 'Content-Type: application/json' \
--header 'Authorization: Bearer {api_key}' \
--data-raw '{
  "name": "",
  "auto_generate": true,
  "user": "abc-123"
}'
```

#### 响应示例

```json
{
  "id": "34d511d5-56de-4f16-a997-57b379508443",
  "name": "hello",
  "inputs": {},
  "status": "normal",
  "introduction": "",
  "created_at": 1732731141,
  "updated_at": 1732734510
}
```

### 12. 获取对话变量

**接口**: `GET /conversations/:conversation_id/variables`

**描述**: 从特定对话中检索变量。此端点对于提取对话过程中捕获的结构化数据非常有用。

#### 路径参数

| 参数名 | 类型 | 必填 | 描述 |
|--------|------|------|------|
| conversation_id | string | 是 | 要从中检索变量的对话ID |

#### 查询参数

| 参数名 | 类型 | 必填 | 描述 |
|--------|------|------|------|
| user | string | 是 | 用户标识符，由开发人员定义的规则，在应用程序内必须唯一 |
| last_id | string | 否 | 当前页最后面一条记录的 ID，默认 null |
| limit | int | 否 | 一次请求返回多少条记录，默认 20 条，最大 100 条，最小 1 条 |

#### 响应

| 参数名 | 类型 | 描述 |
|--------|------|------|
| limit | int | 每页项目数 |
| has_more | bool | 是否有更多项目 |
| data | array[object] | 变量列表 |

#### data 参数说明

| 参数名 | 类型 | 描述 |
|--------|------|------|
| id | string | 变量 ID |
| name | string | 变量名称 |
| value_type | string | 变量类型（字符串、数字、布尔等） |
| value | string | 变量值 |
| description | string | 变量描述 |
| created_at | int | 创建时间戳 |
| updated_at | int | 最后更新时间戳 |

#### 错误码

| 状态码 | 错误码 | 描述 |
|--------|--------|------|
| 404 | conversation_not_exists | 对话不存在 |

#### 请求示例

```bash
curl -X GET 'http://10.166.3.27/v1/conversations/{conversation_id}/variables?user=abc-123' \
--header 'Authorization: Bearer {api_key}'
```

#### 带变量名过滤的请求

```bash
curl -X GET 'http://10.166.3.27/v1/conversations/{conversation_id}/variables?user=abc-123&variable_name=customer_name' \
--header 'Authorization: Bearer {api_key}'
```

#### 响应示例

```json
{
  "limit": 100,
  "has_more": false,
  "data": [
    {
      "id": "variable-uuid-1",
      "name": "customer_name",
      "value_type": "string",
      "value": "John Doe",
      "description": "客户名称（从对话中提取）",
      "created_at": 1650000000000,
      "updated_at": 1650000000000
    },
    {
      "id": "variable-uuid-2",
      "name": "order_details",
      "value_type": "json",
      "value": "{\"product\":\"Widget\",\"quantity\":5,\"price\":19.99}",
      "description": "客户的订单详情",
      "created_at": 1650000000000,
      "updated_at": 1650000000000
    }
  ]
}
```

### 13. 更新对话变量

**接口**: `PUT /conversations/:conversation_id/variables/:variable_id`

**描述**: 更新特定对话变量的值。此端点允许您修改在对话过程中捕获的变量值，同时保留其名称、类型和描述。

#### 路径参数

| 参数名 | 类型 | 必填 | 描述 |
|--------|------|------|------|
| conversation_id | string | 是 | 包含要更新变量的对话ID |
| variable_id | string | 是 | 要更新的变量ID |

#### 请求参数

| 参数名 | 类型 | 必填 | 描述 |
|--------|------|------|------|
| value | any | 是 | 变量的新值。必须匹配变量的预期类型（字符串、数字、对象等） |
| user | string | 是 | 用户标识符，由开发人员定义的规则，在应用程序内必须唯一 |

#### 响应

| 参数名 | 类型 | 描述 |
|--------|------|------|
| id | string | 变量ID |
| name | string | 变量名称 |
| value_type | string | 变量类型（字符串、数字、对象等） |
| value | any | 更新后的变量值 |
| description | string | 变量描述 |
| created_at | int | 创建时间戳 |
| updated_at | int | 最后更新时间戳 |

#### 错误码

| 状态码 | 错误码 | 描述 |
|--------|--------|------|
| 400 | Type mismatch | 值类型与变量的预期类型不匹配 |
| 404 | conversation_not_exists | 对话不存在 |
| 404 | conversation_variable_not_exists | 变量不存在 |

#### 请求示例

```bash
curl -X PUT 'http://10.166.3.27/v1/conversations/{conversation_id}/variables/{variable_id}' \
--header 'Content-Type: application/json' \
--header 'Authorization: Bearer {api_key}' \
--data-raw '{
  "value": "Updated Value",
  "user": "abc-123"
}'
```

#### 使用不同值类型更新

##### 字符串值

```bash
curl -X PUT 'http://10.166.3.27/v1/conversations/{conversation_id}/variables/{variable_id}' \
--header 'Content-Type: application/json' \
--header 'Authorization: Bearer {api_key}' \
--data-raw '{
  "value": "新的字符串值",
  "user": "abc-123"
}'
```

#### 响应示例

```json
{
  "id": "variable-uuid-1",
  "name": "customer_name",
  "value_type": "string",
  "value": "Updated Value",
  "description": "客户名称（从对话中提取）",
  "created_at": 1650000000000,
  "updated_at": 1650000001000
}
```

### 14. 语音转文字

**接口**: `POST /audio-to-text`

**描述**: 语音转文字。

#### 请求参数

该接口需使用 multipart/form-data 进行请求。

| 参数名 | 类型 | 必填 | 描述 |
|--------|------|------|------|
| file | file | 是 | 语音文件。支持格式：['mp3', 'mp4', 'mpeg', 'mpga', 'm4a', 'wav', 'webm'] 文件大小限制：15MB |
| user | string | 是 | 用户标识，由开发者定义规则，需保证用户标识在应用内唯一 |

#### 响应

| 参数名 | 类型 | 描述 |
|--------|------|------|
| text | string | 输出文字 |

#### 请求示例

```bash
curl -X POST 'http://10.166.3.27/v1/audio-to-text' \
--header 'Authorization: Bearer {api_key}' \
--form 'file=@localfile;type=audio/[mp3|mp4|mpeg|mpga|m4a|wav|webm]'
```

#### 响应示例

```json
{
  "text": "hello"
}
```

### 15. 文字转语音

**接口**: `POST /text-to-audio`

**描述**: 文字转语音。

#### 请求参数

| 参数名 | 类型 | 必填 | 描述 |
|--------|------|------|------|
| message_id | str | 否 | Dify 生成的文本消息，那么直接传递生成的message-id 即可，后台会通过 message_id 查找相应的内容直接合成语音信息。如果同时传 message_id 和 text，优先使用 message_id |
| text | str | 否 | 语音生成内容。如果没有传 message-id的话，则会使用这个字段的内容 |
| user | string | 是 | 用户标识，由开发者定义规则，需保证用户标识在应用内唯一 |

#### 响应

| 参数名 | 类型 | 描述 |
|--------|------|------|
| Content-Type | string | audio/wav |

#### 请求示例

```bash
curl -o text-to-audio.mp3 -X POST 'http://10.166.3.27/v1/text-to-audio' \
--header 'Authorization: Bearer {api_key}' \
--header 'Content-Type: application/json' \
--data-raw '{
  "message_id": "5ad4cb98-f0c7-4085-b384-88c403be6290",
  "text": "Hello Dify",
  "user": "abc-123",
}'
```

#### 响应标头示例

```
{
  "Content-Type": "audio/wav"
}
```

### 16. 获取应用基本信息

**接口**: `GET /info`

**描述**: 用于获取应用的基本信息。

#### 响应

| 参数名 | 类型 | 描述 |
|--------|------|------|
| name | string | 应用名称 |
| description | string | 应用描述 |
| tags | array[string] | 应用标签 |
| mode | string | 应用模式 |
| author_name | string | 作者名称 |

#### 请求示例

```bash
curl -X GET 'http://10.166.3.27/v1/info' \
-H 'Authorization: Bearer {api_key}'
```

#### 响应示例

```json
{
  "name": "My App",
  "description": "This is my app.",
  "tags": [
    "tag1",
    "tag2"
  ],
  "mode": "advanced-chat",
  "author_name": "Dify"
}
```

### 17. 获取应用参数

**接口**: `GET /parameters`

**描述**: 用于进入页面一开始，获取功能开关、输入参数名称、类型及默认值等使用。

#### 响应

| 参数名 | 类型 | 描述 |
|--------|------|------|
| opening_statement | string | 开场白 |
| suggested_questions | array[string] | 开场推荐问题列表 |
| suggested_questions_after_answer | object | 启用回答后给出推荐问题 |
| speech_to_text | object | 语音转文本 |
| text_to_speech | object | 文本转语音 |
| retriever_resource | object | 引用和归属 |
| annotation_reply | object | 标记回复 |
| user_input_form | array[object] | 用户输入表单配置 |
| file_upload | object | 文件上传配置 |
| system_parameters | object | 系统参数 |

#### suggested_questions_after_answer 参数说明

| 参数名 | 类型 | 描述 |
|--------|------|------|
| enabled | bool | 是否开启 |

#### speech_to_text 参数说明

| 参数名 | 类型 | 描述 |
|--------|------|------|
| enabled | bool | 是否开启 |

#### text_to_speech 参数说明

| 参数名 | 类型 | 描述 |
|--------|------|------|
| enabled | bool | 是否开启 |
| voice | string | 语音类型 |
| language | string | 语言 |
| autoPlay | string | 自动播放 |

#### retriever_resource 参数说明

| 参数名 | 类型 | 描述 |
|--------|------|------|
| enabled | bool | 是否开启 |

#### annotation_reply 参数说明

| 参数名 | 类型 | 描述 |
|--------|------|------|
| enabled | bool | 是否开启 |

#### user_input_form 参数说明

##### text-input 参数说明

| 参数名 | 类型 | 描述 |
|--------|------|------|
| label | string | 控件展示标签名 |
| variable | string | 控件 ID |
| required | bool | 是否必填 |
| default | string | 默认值 |

##### paragraph 参数说明

| 参数名 | 类型 | 描述 |
|--------|------|------|
| label | string | 控件展示标签名 |
| variable | string | 控件 ID |
| required | bool | 是否必填 |
| default | string | 默认值 |

##### select 参数说明

| 参数名 | 类型 | 描述 |
|--------|------|------|
| label | string | 控件展示标签名 |
| variable | string | 控件 ID |
| required | bool | 是否必填 |
| default | string | 默认值 |
| options | array[string] | 选项值 |

#### file_upload 参数说明

##### document 参数说明

| 参数名 | 类型 | 描述 |
|--------|------|------|
| enabled | bool | 是否启用 |
| number_limits | int | 文档数量限制，默认为 3 |
| transfer_methods | array[string] | 传输方式列表：remote_url, local_file，必须选择一个 |

支持的文档类型：txt, md, markdown, pdf, html, xlsx, xls, docx, csv, eml, msg, pptx, ppt, xml, epub

##### image 参数说明

| 参数名 | 类型 | 描述 |
|--------|------|------|
| enabled | bool | 是否启用 |
| number_limits | int | 图片数量限制，默认为 3 |
| transfer_methods | array[string] | 传输方式列表：remote_url, local_file，必须选择一个 |

支持的图片类型：png, jpg, jpeg, webp, gif

##### audio 参数说明

| 参数名 | 类型 | 描述 |
|--------|------|------|
| enabled | bool | 是否启用 |
| number_limits | int | 音频数量限制，默认为 3 |
| transfer_methods | array[string] | 传输方式列表：remote_url, local_file，必须选择一个 |

支持的音频类型：mp3, m4a, wav, webm, amr

##### video 参数说明

| 参数名 | 类型 | 描述 |
|--------|------|------|
| enabled | bool | 是否启用 |
| number_limits | int | 视频数量限制，默认为 3 |
| transfer_methods | array[string] | 传输方式列表：remote_url, local_file，必须选择一个 |

支持的视频类型：mp4, mov, mpeg, mpga

##### custom 参数说明

| 参数名 | 类型 | 描述 |
|--------|------|------|
| enabled | bool | 是否启用 |
| number_limits | int | 自定义数量限制，默认为 3 |
| transfer_methods | array[string] | 传输方式列表：remote_url, local_file，必须选择一个 |

#### system_parameters 参数说明

| 参数名 | 类型 | 描述 |
|--------|------|------|
| file_size_limit | int | Document upload size limit (MB) |
| image_file_size_limit | int | Image file upload size limit (MB) |
| audio_file_size_limit | int | Audio file upload size limit (MB) |
| video_file_size_limit | int | Video file upload size limit (MB) |

#### 请求示例

```bash
curl -X GET 'http://10.166.3.27/v1/parameters'
```

#### 响应示例

```json
{
  "introduction": "nice to meet you",
  "user_input_form": [
    {
      "text-input": {
        "label": "a",
        "variable": "a",
        "required": true,
        "max_length": 48,
        "default": ""
      }
    }
  ],
  "file_upload": {
    "image": {
      "enabled": true,
      "number_limits": 3,
      "transfer_methods": [
        "remote_url",
        "local_file"
      ]
    }
  },
  "system_parameters": {
      "file_size_limit": 15,
      "image_file_size_limit": 10,
      "audio_file_size_limit": 50,
      "video_file_size_limit": 100
  }
}
```

### 18. 获取应用Meta信息

**接口**: `GET /meta`

**描述**: 用于获取工具 icon。

#### 响应

| 参数名 | 类型 | 描述 |
|--------|------|------|
| tool_icons | object[string] | 工具图标 |

#### tool_icons 参数说明

| 参数名 | 类型 | 描述 |
|--------|------|------|
| 工具名称 | string | 图标 URL 或对象 |
| icon | object|string | 图标对象或 URL |

#### icon 对象参数说明

| 参数名 | 类型 | 描述 |
|--------|------|------|
| background | string | hex 格式的背景色 |
| content | string | emoji |

#### 请求示例

```bash
curl -X GET 'http://10.166.3.27/v1/meta' \
-H 'Authorization: Bearer {api_key}'
```

#### 响应示例

```json
{
  "tool_icons": {
      "dalle2": "https://cloud.dify.ai/console/api/workspaces/current/tool-provider/builtin/dalle/icon",
      "api_tool": {
          "background": "#252525",
          "content": "😁"
      }
  }
}
```

### 19. 获取应用 WebApp 设置

**接口**: `GET /site`

**描述**: 用于获取应用的 WebApp 设置。

#### 响应

| 参数名 | 类型 | 描述 |
|--------|------|------|
| title | string | WebApp 名称 |
| chat_color_theme | string | 聊天颜色主题，hex 格式 |
| chat_color_theme_inverted | bool | 聊天颜色主题是否反转 |
| icon_type | string | 图标类型，emoji-表情，image-图片 |
| icon | string | 图标，如果是 emoji 类型，则是 emoji 表情符号，如果是 image 类型，则是图片 URL |
| icon_background | string | hex 格式的背景色 |
| icon_url | string | 图标 URL |
| description | string | 描述 |
| copyright | string | 版权信息 |
| privacy_policy | string | 隐私政策链接 |
| custom_disclaimer | string | 自定义免责声明 |
| default_language | string | 默认语言 |
| show_workflow_steps | bool | 是否显示工作流详情 |
| use_icon_as_answer_icon | bool | 是否使用 WebApp 图标替换聊天中的 🤖 |

#### 请求示例

```bash
curl -X GET 'http://10.166.3.27/v1/site' \
-H 'Authorization: Bearer {api_key}'
```

#### 响应示例

```json
{
  "title": "My App",
  "chat_color_theme": "#ff4a4a",
  "chat_color_theme_inverted": false,
  "icon_type": "emoji",
  "icon": "😄",
  "icon_background": "#FFEAD5",
  "icon_url": null,
  "description": "This is my app.",
  "copyright": "all rights reserved",
  "privacy_policy": "",
  "custom_disclaimer": "All generated by AI",
  "default_language": "en-US",
  "show_workflow_steps": false,
  "use_icon_as_answer_icon": false
}
```

### 20. 获取标注列表

**接口**: `GET /apps/annotations`

**描述**: 获取标注列表。

#### 查询参数

| 参数名 | 类型 | 必填 | 描述 |
|--------|------|------|------|
| page | string | 是 | 页码 |
| limit | string | 是 | 每页数量 |

#### 响应

| 参数名 | 类型 | 描述 |
|--------|------|------|
| data | array | 标注列表 |
| has_more | bool | 是否有更多数据 |
| limit | int | 每页数量 |
| total | int | 总数 |
| page | int | 当前页码 |

#### data 参数说明

| 参数名 | 类型 | 描述 |
|--------|------|------|
| id | string | 标注 ID |
| question | string | 问题 |
| answer | string | 答案内容 |
| hit_count | int | 命中次数 |
| created_at | int | 创建时间戳 |

#### 请求示例

```bash
curl --location --request GET 'http://10.166.3.27/v1/apps/annotations?page=1&limit=20' \
--header 'Authorization: Bearer {api_key}'
```

#### 响应示例

```json
{
  "data": [
    {
      "id": "69d48372-ad81-4c75-9c46-2ce197b4d402",
      "question": "What is your name?",
      "answer": "I am Dify.",
      "hit_count": 0,
      "created_at": 1735625869
    }
  ],
  "has_more": false,
  "limit": 20,
  "total": 1,
  "page": 1
}
```

### 21. 创建标注

**接口**: `POST /apps/annotations`

**描述**: 创建标注。

#### 请求参数

| 参数名 | 类型 | 必填 | 描述 |
|--------|------|------|------|
| question | string | 是 | 问题 |
| answer | string | 是 | 答案内容 |

#### 响应

| 参数名 | 类型 | 描述 |
|--------|------|------|
| id | string | 标注 ID |
| question | string | 问题 |
| answer | string | 答案内容 |
| hit_count | int | 命中次数 |
| created_at | int | 创建时间戳 |

#### 请求示例

```bash
curl --location --request POST 'http://10.166.3.27/v1/apps/annotations' \
--header 'Authorization: Bearer {api_key}' \
--header 'Content-Type: application/json' \
--data-raw '{
  "question": "What is your name?",
  "answer": "I am Dify."
}'
```

#### 响应示例

```json
{
  "id": "69d48372-ad81-4c75-9c46-2ce197b4d402",
  "question": "What is your name?",
  "answer": "I am Dify.",
  "hit_count": 0,
  "created_at": 1735625869
}
```

### 22. 更新标注

**接口**: `PUT /apps/annotations/{annotation_id}`

**描述**: 更新标注。

#### 路径参数

| 参数名 | 类型 | 必填 | 描述 |
|--------|------|------|------|
| annotation_id | string | 是 | 标注 ID |

#### 请求参数

| 参数名 | 类型 | 必填 | 描述 |
|--------|------|------|------|
| question | string | 是 | 问题 |
| answer | string | 是 | 答案内容 |

#### 响应

| 参数名 | 类型 | 描述 |
|--------|------|------|
| id | string | 标注 ID |
| question | string | 问题 |
| answer | string | 答案内容 |
| hit_count | int | 命中次数 |
| created_at | int | 创建时间戳 |

#### 请求示例

```bash
curl --location --request PUT 'http://10.166.3.27/v1/apps/annotations/{annotation_id}' \
--header 'Authorization: Bearer {api_key}' \
--header 'Content-Type: application/json' \
--data-raw '{
  "question": "What is your name?",
  "answer": "I am Dify."
}'
```

#### 响应示例

```json
{
  "id": "69d48372-ad81-4c75-9c46-2ce197b4d402",
  "question": "What is your name?",
  "answer": "I am Dify.",
  "hit_count": 0,
  "created_at": 1735625869
}
```

### 23. 删除标注

**接口**: `DELETE /apps/annotations/{annotation_id}`

**描述**: 删除标注。

#### 路径参数

| 参数名 | 类型 | 必填 | 描述 |
|--------|------|------|------|
| annotation_id | string | 是 | 标注 ID |

#### 请求示例

```bash
curl --location --request DELETE 'http://10.166.3.27/v1/apps/annotations/{annotation_id}' \
--header 'Authorization: Bearer {api_key}' \
--header 'Content-Type: application/json'
```

#### 响应示例

```
204 No Content
```

### 24. 标注回复初始设置

**接口**: `POST /apps/annotation-reply/{action}`

**描述**: 标注回复初始设置。

#### 路径参数

| 参数名 | 类型 | 必填 | 描述 |
|--------|------|------|------|
| action | string | 是 | 动作，只能是 'enable' 或 'disable' |

#### 请求参数

| 参数名 | 类型 | 必填 | 描述 |
|--------|------|------|------|
| embedding_provider_name | string | 是 | 指定的嵌入模型提供商，必须先在系统内设定好接入的模型，对应的是 provider 字段 |
| embedding_model_name | string | 是 | 指定的嵌入模型，对应的是 model 字段 |
| score_threshold | number | 是 | 相似度阈值，当相似度大于该阈值时，系统会自动回复，否则不回复 |

#### 响应

| 参数名 | 类型 | 描述 |
|--------|------|------|
| job_id | string | 任务 ID |
| job_status | string | 任务状态 |

#### 请求示例

```bash
curl --location --request POST 'http://10.166.3.27/v1/apps/annotation-reply/{action}' \
--header 'Authorization: Bearer {api_key}' \
--header 'Content-Type: application/json' \
--data-raw '{
  "score_threshold": 0.9,
  "embedding_provider_name": "zhipu",
  "embedding_model_name": "embedding_3"
}'
```

#### 响应示例

```json
{
  "job_id": "b15c8f68-1cf4-4877-bf21-ed7cf2011802",
  "job_status": "waiting"
}
```

> 该接口是异步执行，所以会返回一个job_id，通过查询job状态接口可以获取到最终的执行结果。

### 25. 查询标注回复初始设置任务状态

**接口**: `GET /apps/annotation-reply/{action}/status/{job_id}`

**描述**: 查询标注回复初始设置任务状态。

#### 路径参数

| 参数名 | 类型 | 必填 | 描述 |
|--------|------|------|------|
| action | string | 是 | 动作，只能是 'enable' 或 'disable'，并且必须和标注回复初始设置接口的动作一致 |
| job_id | string | 是 | 任务 ID，从标注回复初始设置接口返回的 job_id |

#### 响应

| 参数名 | 类型 | 描述 |
|--------|------|------|
| job_id | string | 任务 ID |
| job_status | string | 任务状态 |
| error_msg | string | 错误信息 |

#### 请求示例

```bash
curl --location --request GET 'http://10.166.3.27/v1/apps/annotation-reply/{action}/status/{job_id}' \
--header 'Authorization: Bearer {api_key}'
```

#### 响应示例

```json
{
  "job_id": "b15c8f68-1cf4-4877-bf21-ed7cf2011802",
  "job_status": "waiting",
  "error_msg": ""
}
```