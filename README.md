# 智能合同审查系统

一个基于 AI 的智能合同审查系统，通过 Dify 代理服务调用后端 AI 模型，自动分析合同文档并识别潜在风险点、不利条款，提供专业的修改建议。

## 功能特性

- **合同上传与预览** — 支持 .docx 文档上传和实时预览，拖拽上传
- **AI 智能审核** — 调用 Dify 工作流自动分析合同，识别风险条款
- **风险分类展示** — 高/中/低风险点分级，统计卡片一目了然
- **条款修订建议** — 针对问题条款提供修订方案，支持定位原文和插入调整
- **条款定位** — 点击风险项快速定位到原文位置，多层查找策略确保准确率
- **文档导出** — 审核结果支持导出为 DOCX 格式
- **文本搜索** — 文档内全文搜索，高亮定位
- **会话缓存** — 使用 IndexedDB 本地缓存审核会话，刷新不丢失

## 技术栈

| 类别 | 技术 |
|------|------|
| 前端 | 原生 HTML5 + CSS3 + JavaScript |
| UI | Bootstrap 5 + Font Awesome 6 |
| 文档预览 | docx-preview |
| 文档导出 | html-docx-js + FileSaver.js |
| 布局 | Split.js |
| AI 引擎 | Dify 工作流 API |
| 通信模式 | Dify 代理服务（API Key 后端管理） |

## 快速开始

### 1. 启动

用任意 HTTP 服务器托管项目根目录，例如：

```bash
# Python
python -m http.server 8080

# Node.js
npx serve .
```

### 2. 配置应用ID

通过 URL 传递 Dify 应用 ID：

```
# 查询参数方式（推荐）
http://localhost:8080/?id=YOUR_APP_ID

# 路径参数方式
http://localhost:8080/YOUR_APP_ID
```

### 3. 使用流程

1. 上传合同文件（.docx）
2. 系统自动审核，显示进度
3. 在右侧面板查看风险统计和审核详情
4. 点击"定位原文"跳转到合同对应位置
5. 点击"插入调整"将修订条款嵌入文档
6. 导出 DOCX 保存结果

## 项目结构

```
Contract_review/
├── index.html                        # 主页面
├── .env                              # 环境配置
├── assets/
│   ├── css/
│   │   └── index.css                 # 样式文件
│   ├── js/
│   │   ├── index.js                  # 主业务逻辑
│   │   ├── difyProxyService.js       # Dify 代理服务模块
│   │   ├── contractLocator.js        # 合同条款定位器
│   │   ├── store.js                  # IndexedDB 本地缓存
│   │   └── html-docx.js              # HTML 转 DOCX
│   ├── libs/                         # 第三方库
│   ├── docs/                         # 文档
│   └── fonts/                        # 字体文件
├── assets/docs/dify-wf.md            # Dify 工作流 API 文档
├── assets/docs/dify-api.md           # Dify Chatbot API 文档
├── assets/docs/prompt.md             # AI Prompt 参考
└── README.md                         # 本文件
```

## 配置说明

在 `.env` 或 `index.html` 的 `window.CONFIG` 中配置：

| 参数 | 说明 |
|------|------|
| `DIFY_PROXY_URL` | 代理服务器地址 |
| `DIFY_APP_ID` | Dify 应用 ID（支持 URL 动态传递） |
| `REQUEST_TIMEOUT` | 请求超时时间，默认 30000ms |

## 常见问题

**Q: 支持哪些文件格式？**
A: 支持 .docx 和 .pdf 格式。

**Q: 需要后端服务吗？**
A: 需要。系统依赖 Dify 代理服务进行 AI 审核，不能离线使用。

**Q: 如何切换审核应用？**
A: 在 URL 中修改 `id` 参数即可切换到不同的 Dify 应用。

**Q: 审核结果的准确性？**
A: 审核结果由 AI 生成，建议人工复核后使用。

## License

MIT
