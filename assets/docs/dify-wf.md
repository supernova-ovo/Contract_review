# Dify Workflow API 文档

## 概述

本文档提供了 Dify Workflow 应用的 API 接口规范，包括工作流执行、文件上传、任务停止等功能。

### 基本信息

- **API 服务器地址**: `http://10.166.3.27/v1`
- **鉴权方式**: Bearer Token (API Key)
- **API 密钥**: `app-xxx` (需替换为实际密钥)

## API 接口列表

1. 执行工作流 - `POST /workflows/:workflow_id/run`
2. 获取工作流执行情况 - `GET /workflows/run/:workflow_run_id`
3. 停止响应 - `POST /workflows/tasks/:task_id/stop`
4. 上传文件 - `POST /files/upload`
5. 文件预览 - `GET /files/:file_id/preview`
6. 获取工作流日志 - `GET /workflows/logs`
7. 获取应用基本信息 - `GET /info`
8. 获取应用参数 - `GET /parameters`
9. 获取应用 WebApp 设置 - `GET /site`

## API 接口详情

### 1. 执行工作流

**接口描述**: 执行指定的工作流，支持阻塞模式和流式模式。

**请求方法**: `POST`

**请求路径**: `/workflows/:workflow_id/run`

**请求参数**:

| 参数名 | 类型 | 必需 | 描述 |
|--------|------|------|------|
| workflow_id | string | 是 | 工作流 ID |
| inputs | object | 否 | 输入变量，JSON 对象 |
| response_mode | string | 否 | 响应模式，可选值：blocking（阻塞模式）、streaming（流式模式），默认为 blocking |
| user | string | 是 | 用户标识，用于定义终端用户的身份 |

**请求示例**:

```bash
curl -X POST 'http://10.166.3.27/v1/workflows/{workflow_id}/run' \
--header 'Authorization: Bearer {api_key}' \
--header 'Content-Type: application/json' \
--data-raw '{
  "inputs": {},
  "response_mode": "streaming",
  "user": "abc-123"
}'
```

**文件数组作为输入变量示例**:

```json
{
  "inputs": {
    "{variable_name}": [
      {
        "transfer_method": "local_file",
        "upload_file_id": "{upload_file_id}",
        "type": "{document_type}"
      }
    ]
  }
}
```

#### 阻塞模式响应

```json
{
    "workflow_run_id": "djflajgkldjgd",
    "task_id": "9da23599-e713-473b-982c-4328d4f5c78a",
    "data": {
        "id": "fdlsjfjejkghjda",
        "workflow_id": "fldjaslkfjlsda",
        "status": "succeeded",
        "outputs": {
          "text": "Nice to meet you."
        },
        "error": null,
        "elapsed_time": 0.875,
        "total_tokens": 3562,
        "total_steps": 8,
        "created_at": 1705407629,
        "finished_at": 1727807631
    }
}
```

#### 流式模式响应

流式模式通过 Server-Sent Events (SSE) 返回多个事件：

- `workflow_started`: 工作流开始执行
- `node_started`: 节点开始执行
- `node_finished`: 节点执行完成
- `workflow_finished`: 工作流执行结束
- `tts_message`: TTS 音频流事件
- `tts_message_end`: TTS 音频流结束事件
- `ping`: 每 10s 一次的 ping 事件，保持连接存活

**事件格式示例**:

```
data: {"event": "workflow_started", "task_id": "5ad4cb98-f0c7-4085-b384-88c403be6290", "workflow_run_id": "5ad498-f0c7-4085-b384-88cbe6290", "data": {"id": "5ad498-f0c7-4085-b384-88cbe6290", "workflow_id": "dfjasklfjdslag", "created_at": 1679586595}}
data: {"event": "node_started", "task_id": "5ad4cb98-f0c7-4085-b384-88c403be6290", "workflow_run_id": "5ad498-f0c7-4085-b384-88cbe6290", "data": {"id": "5ad498-f0c7-4085-b384-88cbe6290", "node_id": "dfjasklfjdslag", "node_type": "start", "title": "Start", "index": 0, "predecessor_node_id": "fdljewklfklgejlglsd", "inputs": {}, "created_at": 1679586595}}
data: {"event": "node_finished", "task_id": "5ad4cb98-f0c7-4085-b384-88c403be6290", "workflow_run_id": "5ad498-f0c7-4085-b384-88cbe6290", "data": {"id": "5ad498-f0c7-4085-b384-88cbe6290", "node_id": "dfjasklfjdslag", "node_type": "start", "title": "Start", "index": 0, "predecessor_node_id": "fdljewklfklgejlglsd", "inputs": {}, "outputs": {}, "status": "succeeded", "elapsed_time": 0.324, "execution_metadata": {"total_tokens": 63127864, "total_price": 2.378, "currency": "USD"},  "created_at": 1679586595}}
data: {"event": "workflow_finished", "task_id": "5ad4cb98-f0c7-4085-b384-88c403be6290", "workflow_run_id": "5ad498-f0c7-4085-b384-88cbe6290", "data": {"id": "5ad498-f0c7-4085-b384-88cbe6290", "workflow_id": "dfjasklfjdslag", "outputs": {}, "status": "succeeded", "elapsed_time": 0.324, "total_tokens": 63127864, "total_steps": "1", "created_at": 1679586595, "finished_at": 1679976595}}
data: {"event": "tts_message", "conversation_id": "23dd85f3-1a41-4ea0-b7a9-062734ccfaf9", "message_id": "a8bdc41c-13b2-4c18-bfd9-054b9803038c", "created_at": 1721205487, "task_id": "3bf8a0bb-e73b-4690-9e66-4e429bad8ee7", "audio": "qqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqqq"}
data: {"event": "tts_message_end", "conversation_id": "23dd85f3-1a41-4ea0-b7a9-062734ccfaf9", "message_id": "a8bdc41c-13b2-4c18-bfd9-054b9803038c", "created_at": 1721205487, "task_id": "3bf8a0bb-e73b-4690-9e66-4e429bad8ee7", "audio": ""}
```

**错误码**:

| 错误码 | 错误标识 | 描述 |
|--------|----------|------|
| 400 | invalid_param | 传入参数异常 |
| 400 | app_unavailable | App 配置不可用 |
| 400 | provider_not_initialize | 无可用模型凭据配置 |
| 400 | provider_quota_exceeded | 模型调用额度不足 |
| 400 | model_currently_not_support | 当前模型不可用 |
| 400 | workflow_not_found | 指定的工作流版本未找到 |
| 400 | draft_workflow_error | 无法使用草稿工作流版本 |
| 400 | workflow_id_format_error | 工作流ID格式错误，需要UUID格式 |
| 400 | workflow_request_error | workflow 执行失败 |
| 500 | - | 服务内部异常 |

### 2. 获取工作流执行情况

**接口描述**: 根据 workflow 执行 ID 获取 workflow 任务当前执行结果。

**请求方法**: `GET`

**请求路径**: `/workflows/run/:workflow_run_id`

**请求参数**:

| 参数名 | 类型 | 必需 | 描述 |
|--------|------|------|------|
| workflow_run_id | string | 是 | workflow 执行 ID，可在流式返回 Chunk 中获取 |

**请求示例**:

```bash
curl -X GET 'http://10.166.3.27/v1/workflows/run/:workflow_run_id' \
-H 'Authorization: Bearer {api_key}' \
-H 'Content-Type: application/json'
```

**响应示例**:

```json
{
    "id": "b1ad3277-089e-42c6-9dff-6820d94fbc76",
    "workflow_id": "19eff89f-ec03-4f75-b0fc-897e7effea02",
    "status": "succeeded",
    "inputs": "{\"sys.files\": [], \"sys.user_id\": \"abc-123\"}",
    "outputs": null,
    "error": null,
    "total_steps": 3,
    "total_tokens": 0,
    "created_at": 1705407629,
    "finished_at": 1727807631,
    "elapsed_time": 30.098514399956912
}
```

**响应字段说明**:

| 字段名 | 类型 | 描述 |
|--------|------|------|
| id | string | workflow 执行 ID |
| workflow_id | string | 关联的 Workflow ID |
| status | string | 执行状态 running / succeeded / failed / stopped |
| inputs | json | 任务输入内容 |
| outputs | json | 任务输出内容 |
| error | string | 错误原因 |
| total_steps | int | 任务执行总步数 |
| total_tokens | int | 任务执行总 tokens |
| created_at | timestamp | 任务开始时间 |
| finished_at | timestamp | 任务结束时间 |
| elapsed_time | float | 耗时 (s) |

### 3. 停止响应

**接口描述**: 停止正在执行的工作流任务，仅支持流式模式。

**请求方法**: `POST`

**请求路径**: `/workflows/tasks/:task_id/stop`

**请求参数**:

| 参数名 | 类型 | 必需 | 描述 |
|--------|------|------|------|
| task_id | string | 是 | 任务 ID，可在流式返回 Chunk 中获取 |
| user | string | 是 | 用户标识，用于定义终端用户的身份，必须和发送消息接口传入 user 保持一致 |

**请求示例**:

```bash
curl -X POST 'http://10.166.3.27/v1/workflows/tasks/:task_id/stop' \
-H 'Authorization: Bearer {api_key}' \
-H 'Content-Type: application/json' \
--data-raw '{"user": "abc-123"}'
```

**响应示例**:

```json
{
  "result": "success"
}
```

### 4. 上传文件

**接口描述**: 上传文件并在发送消息时使用，可实现图文多模态理解。支持工作流程所支持的任何格式。上传的文件仅供当前终端用户使用。

**请求方法**: `POST`

**请求路径**: `/files/upload`

**请求参数**:

| 参数名 | 类型 | 必需 | 描述 |
|--------|------|------|------|
| file | file | 是 | 要上传的文件 |
| user | string | 是 | 用户标识，用于定义终端用户的身份 |

**请求示例**:

```bash
curl -X POST 'http://10.166.3.27/v1/files/upload' \
--header 'Authorization: Bearer {api_key}' \
--form 'file=@localfile;type=image/[png|jpeg|jpg|webp|gif]' \
--form 'user=abc-123'
```

**响应示例**:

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

**响应字段说明**:

| 字段名 | 类型 | 描述 |
|--------|------|------|
| id | uuid | 文件 ID |
| name | string | 文件名 |
| size | int | 文件大小（byte） |
| extension | string | 文件后缀 |
| mime_type | string | 文件 mime-type |
| created_by | uuid | 上传人 ID |
| created_at | timestamp | 上传时间 |

**错误码**:

| 错误码 | 错误标识 | 描述 |
|--------|----------|------|
| 400 | no_file_uploaded | 必须提供文件 |
| 400 | too_many_files | 目前只接受一个文件 |
| 400 | unsupported_preview | 该文件不支持预览 |
| 400 | unsupported_estimate | 该文件不支持估算 |
| 413 | file_too_large | 文件太大 |
| 415 | unsupported_file_type | 不支持的扩展名，当前只接受文档类文件 |
| 503 | s3_connection_failed | 无法连接到 S3 服务 |
| 503 | s3_permission_denied | 无权限上传文件到 S3 |
| 503 | s3_file_too_large | 文件超出 S3 大小限制 |

### 5. 文件预览

**接口描述**: 预览或下载已上传的文件。此端点允许您访问先前通过文件上传 API 上传的文件。文件只能在属于请求应用程序的消息范围内访问。

**请求方法**: `GET`

**请求路径**: `/files/:file_id/preview`

**请求参数**:

| 参数名 | 类型 | 必需 | 描述 |
|--------|------|------|------|
| file_id | string | 是 | 要预览的文件的唯一标识符，从文件上传 API 响应中获得 |
| as_attachment | boolean | 否 | 是否强制将文件作为附件下载。默认为 false（在浏览器中预览） |

**请求示例**:

```bash
# 预览文件
curl -X GET 'http://10.166.3.27/v1/files/72fa9618-8f89-4a37-9b33-7e1178a24a67/preview' \
--header 'Authorization: Bearer {api_key}'

# 下载文件
curl -X GET 'http://10.166.3.27/v1/files/72fa9618-8f89-4a37-9b33-7e1178a24a67/preview?as_attachment=true' \
--header 'Authorization: Bearer {api_key}' \
--output downloaded_file.png
```

**响应标头示例**:

```
# 预览响应标头
Content-Type: image/png
Content-Length: 1024
Cache-Control: public, max-age=3600

# 下载响应标头
Content-Type: image/png
Content-Length: 1024
Content-Disposition: attachment; filename*=UTF-8''example.png
Cache-Control: public, max-age=3600
```

**错误码**:

| 错误码 | 错误标识 | 描述 |
|--------|----------|------|
| 400 | invalid_param | 参数输入异常 |
| 403 | file_access_denied | 文件访问被拒绝或文件不属于当前应用程序 |
| 404 | file_not_found | 文件未找到或已被删除 |
| 500 | - | 服务内部错误 |

### 6. 获取工作流日志

**接口描述**: 倒序返回 workflow 日志。

**请求方法**: `GET`

**请求路径**: `/workflows/logs`

**请求参数**:

| 参数名 | 类型 | 必需 | 描述 |
|--------|------|------|------|
| keyword | string | 否 | 关键字 |
| status | string | 否 | 执行状态 succeeded/failed/stopped |
| page | int | 否 | 当前页码，默认1 |
| limit | int | 否 | 每页条数，默认20 |
| created_by_end_user_session_id | string | 否 | 由哪个endUser创建，例如，abc-123 |
| created_by_account | string | 否 | 由哪个邮箱账户创建，例如，lizb@test.com |

**请求示例**:

```bash
curl -X GET 'http://10.166.3.27/v1/workflows/logs'\
--header 'Authorization: Bearer {api_key}'
```

**响应示例**:

```json
{
    "page": 1,
    "limit": 1,
    "total": 7,
    "has_more": true,
    "data": [
        {
            "id": "e41b93f1-7ca2-40fd-b3a8-999aeb499cc0",
            "workflow_run": {
                "id": "c0640fc8-03ef-4481-a96c-8a13b732a36e",
                "version": "2024-08-01 12:17:09.771832",
                "status": "succeeded",
                "error": null,
                "elapsed_time": 1.3588523610014818,
                "total_tokens": 0,
                "total_steps": 3,
                "created_at": 1726139643,
                "finished_at": 1726139644
            },
            "created_from": "service-api",
            "created_by_role": "end_user",
            "created_by_account": null,
            "created_by_end_user": {
                "id": "7f7d9117-dd9d-441d-8970-87e5e7e687a3",
                "type": "service_api",
                "is_anonymous": false,
                "session_id": "abc-123"
            },
            "created_at": 1726139644
        }
    ]
}
```

**响应字段说明**:

| 字段名 | 类型 | 描述 |
|--------|------|------|
| page | int | 当前页码 |
| limit | int | 每页条数 |
| total | int | 总条数 |
| has_more | bool | 是否还有更多数据 |
| data | array[object] | 当前页码的数据 |

**data 字段说明**:

| 字段名 | 类型 | 描述 |
|--------|------|------|
| id | string | 标识 |
| workflow_run | object | Workflow 执行日志 |
| created_from | string | 来源 |
| created_by_role | string | 角色 |
| created_by_account | string | 帐号 |
| created_by_end_user | object | 用户 |
| created_at | timestamp | 创建时间 |

**workflow_run 字段说明**:

| 字段名 | 类型 | 描述 |
|--------|------|------|
| id | string | 标识 |
| version | string | 版本 |
| status | string | 执行状态，running / succeeded / failed / stopped |
| error | string | 错误 |
| elapsed_time | float | 耗时，单位秒 |
| total_tokens | int | 消耗的 token 数量 |
| total_steps | int | 执行步骤长度 |
| created_at | timestamp | 开始时间 |
| finished_at | timestamp | 结束时间 |

### 7. 获取应用基本信息

**接口描述**: 用于获取应用的基本信息。

**请求方法**: `GET`

**请求路径**: `/info`

**请求示例**:

```bash
curl -X GET 'http://10.166.3.27/v1/info' \
-H 'Authorization: Bearer {api_key}'
```

**响应示例**:

```json
{
  "name": "My App",
  "description": "This is my app.",
  "tags": [
    "tag1",
    "tag2"
  ],
  "mode": "workflow",
  "author_name": "Dify"
}
```

**响应字段说明**:

| 字段名 | 类型 | 描述 |
|--------|------|------|
| name | string | 应用名称 |
| description | string | 应用描述 |
| tags | array[string] | 应用标签 |
| mode | string | 应用模式 |
| author_name | string | 作者名称 |

### 8. 获取应用参数

**接口描述**: 用于进入页面一开始，获取功能开关、输入参数名称、类型及默认值等使用。

**请求方法**: `GET`

**请求路径**: `/parameters`

**请求示例**:

```bash
curl -X GET 'http://10.166.3.27/v1/parameters'
```

**响应示例**:

```json
{
  "user_input_form": [
      {
          "paragraph": {
              "label": "Query",
              "variable": "query",
              "required": true,
              "default": ""
          }
      }
  ],
  "file_upload": {
      "image": {
          "enabled": false,
          "number_limits": 3,
          "detail": "high",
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

**响应字段说明**:

| 字段名 | 类型 | 描述 |
|--------|------|------|
| user_input_form | array[object] | 用户输入表单配置 |
| file_upload | object | 文件上传配置 |
| system_parameters | object | 系统参数 |

**user_input_form 字段说明**:

| 字段名 | 类型 | 描述 |
|--------|------|------|
| text-input | object | 文本输入控件 |
| paragraph | object | 段落文本输入控件 |
| select | object | 下拉控件 |

**控件字段说明**:

| 字段名 | 类型 | 描述 |
|--------|------|------|
| label | string | 控件展示标签名 |
| variable | string | 控件 ID |
| required | bool | 是否必填 |
| default | string | 默认值 |
| options | array[string] | 选项值（仅下拉控件） |

**file_upload 字段说明**:

| 字段名 | 类型 | 描述 |
|--------|------|------|
| document | object | 文档设置 |
| image | object | 图片设置 |
| audio | object | 音频设置 |
| video | object | 视频设置 |
| custom | object | 自定义设置 |

**文件类型设置字段说明**:

| 字段名 | 类型 | 描述 |
|--------|------|------|
| enabled | bool | 是否启用 |
| number_limits | int | 文件数量限制，默认为 3 |
| transfer_methods | array[string] | 传输方式列表：remote_url, local_file，必须选择一个 |

**支持的文件类型**:

- 文档: txt, md, markdown, pdf, html, xlsx, xls, docx, csv, eml, msg, pptx, ppt, xml, epub
- 图片: png, jpg, jpeg, webp, gif
- 音频: mp3, m4a, wav, webm, amr
- 视频: mp4, mov, mpeg, mpga

**system_parameters 字段说明**:

| 字段名 | 类型 | 描述 |
|--------|------|------|
| file_size_limit | int | 文档上传大小限制 (MB) |
| image_file_size_limit | int | 图片文件上传大小限制（MB） |
| audio_file_size_limit | int | 音频文件上传大小限制 (MB) |
| video_file_size_limit | int | 视频文件上传大小限制 (MB) |

### 9. 获取应用 WebApp 设置

**接口描述**: 用于获取应用的 WebApp 设置。

**请求方法**: `GET`

**请求路径**: `/site`

**请求示例**:

```bash
curl -X GET 'http://10.166.3.27/v1/site' \
-H 'Authorization: Bearer {api_key}'
```

**响应示例**:

```json
{
  "title": "My App",
  "icon_type": "emoji",
  "icon": "😄",
  "icon_background": "#FFEAD5",
  "icon_url": null,
  "description": "This is my app.",
  "copyright": "all rights reserved",
  "privacy_policy": "",
  "custom_disclaimer": "All generated by AI",
  "default_language": "en-US",
  "show_workflow_steps": false
}
```

**响应字段说明**:

| 字段名 | 类型 | 描述 |
|--------|------|------|
| title | string | WebApp 名称 |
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