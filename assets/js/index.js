// Dify 代理服务配置
// 应用ID从URL参数中获取，例如：
// http://localhost:5173/AC07D709-2708-83A5-B733-886F97356C97
// http://localhost:5173/?id=AC07D709-2708-83A5-B733-886F97356C97
let DIFY_APP_ID = 'A23F938F-AA7E-BB46-16F4-D0C96832932C';

// 注：后台代理服务地址定义在 difyProxyService.js 中，
// 使用 window.CONFIG 配置中的 DIFY_PROXY_URL

const docxContainer = document.getElementById('docx-container');
const auditResultContainer = document.getElementById('audit-result');
const currentFilename = document.getElementById('current-filename');
const reuploadBtn = document.getElementById('reupload-btn');
const auditBtn = document.getElementById('audit-btn');
const exportBtn = document.getElementById('export-btn');
// 获取搜索相关元素
const searchInput = document.getElementById('search-input');
const searchBtn = document.getElementById('search-btn');
const clearSearchBtn = document.getElementById('clear-search-btn');

// 调试检查元素是否存在
const essentialElements = {
    'docx-container': docxContainer,
    'audit-result': auditResultContainer,
    'current-filename': currentFilename,
    'audit-btn': auditBtn,
    'export-btn': exportBtn,
    'search-input': searchInput,
    'search-btn': searchBtn
};

Object.entries(essentialElements).forEach(([id, el]) => {
    if (!el) {
        console.error(`[App] 关键 DOM 元素未找到: ${id}`);
    }
});

// 存储搜索结果和当前索引
let searchResults = [];
let currentSearchIndex = -1;

// 进度条元素
let progressBar = null;
let progressInterval = null;

// 创建文件定位器实例
let contractLocator = null;

// 是否为PDF文件
window.isCurrentFilePdf = false;

// 当前文件的 MD5
let currentFileMD5 = null;

/**
 * 获取应用站点信息（包括标题）
 * @param {string} overrideAppId 应用ID
 */
async function getAppSiteConfig(overrideAppId) {
    const appId = overrideAppId || DIFY_APP_ID;
    if (!appId) {
        throw new Error('应用ID未设置');
    }

    // 使用 /site 接口获取应用信息
    const requestBody = {
        workflow_id: appId,
        endpoint: '/site',
        http_method: 'GET'
    };

    try {
        const response = await fetch(window.CONFIG?.DIFY_PROXY_URL || '/jetopcms/KS/DifyWorkflowHandler.ashx', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify(requestBody)
        });

        const data = await response.json();
        log('[App] 应用站点信息获取成功', data);
        return data.data || data;
    } catch (error) {
        console.error('[App] 获取应用站点信息失败:', error);
        throw error;
    }
}

// 导航项点击事件
document.querySelectorAll('.nav-item').forEach(item => {
    item.addEventListener('click', function() {
        document.querySelectorAll('.nav-item').forEach(nav => nav.classList.remove('active'));
        this.classList.add('active');
        
        // 这里可以添加切换不同内容的逻辑
        const activeTab = this.textContent.trim();
        log(`切换到${activeTab}标签页`);
    });
});

const hiddenFileInput = document.createElement('input');
hiddenFileInput.type = 'file';
hiddenFileInput.style.display = 'none';
hiddenFileInput.accept = '.docx,application/vnd.openxmlformats-officedocument.wordprocessingml.document,.pdf,application/pdf';
document.body.appendChild(hiddenFileInput);

// 用变量跟踪当前上传的文件
let currentUploadedFile = null;

// 重新上传按钮事件
if (reuploadBtn) {
    reuploadBtn.addEventListener('click', () => {
        hiddenFileInput.click();
    });
}

// 监听容器内的上传区域点击事件（委托）
docxContainer.addEventListener('click', (e) => {
    // 确保点击的是占位区或是其中的按钮
    if (e.target.closest('.upload-dropzone') || e.target.closest('.btn-upload-trigger')) {
        hiddenFileInput.click();
    }
});

// 导出为DOCX按钮事件
exportBtn.addEventListener('click', () => {
    exportToDocx();
});

async function processSelectedFile(file) {
    if (file) {
        // 检查文件类型，允许docx和pdf格式
        const fileNameLower = file.name.toLowerCase();
        if (!fileNameLower.endsWith('.docx') && !fileNameLower.endsWith('.pdf')) {
            alert('仅支持.docx和.pdf格式文档，请选择正确的文件格式。');
            // 清空文件输入
            hiddenFileInput.value = '';
            return;
        }

        // 保存当前文件到全局变量
        currentUploadedFile = file;
        window.isCurrentFilePdf = fileNameLower.endsWith('.pdf');
        
        // 更新文件名显示
        currentFilename.textContent = file.name;
        auditBtn.disabled = true;
        auditBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> 计算中...';

        try {
            // 1. 计算 MD5
            currentFileMD5 = await calculateFileMD5(file);
            log('[App] 文件 MD5:', currentFileMD5);

            // 2. 检查本地缓存
            if (window.DbStore) {
                const cached = await window.DbStore.getSession(currentFileMD5);
                if (cached) {
                    log('[App] 命中本地缓存，秒开模式');
                    
                    // 恢复按钮状态
                    auditBtn.innerHTML = '<i class="fas fa-clipboard-check"></i> 审核';
                    auditBtn.disabled = false;
                    
                    // 设置导出/搜索按钮状态
                    updateButtonStates(window.isCurrentFilePdf);

                    // 渲染预览
                    if (docxContainer) {
                        docxContainer.innerHTML = '';
                        if (window.isCurrentFilePdf) {
                            docxContainer.innerHTML = '<div style="padding: 40px 20px; text-align: center; color: #6c757d;"><i class="fas fa-file-pdf" style="font-size: 48px; color: #dc3545; margin-bottom: 15px;"></i><h3>PDF文档已准备就绪</h3><p>已从本地恢复了该文件的审查记录。您可以直接查看结果或重新点击“审核”。</p></div>';
                        } else {
                            await docx.renderAsync(file, docxContainer);
                        }
                    }

                    // 显示缓存的结果
                    displayAuditResult(cached.auditResult);
                    return; // 流程结束，不再进行自动审核
                }
            }

            // 3. 无缓存，按原流程自动审核
            updateButtonStates(window.isCurrentFilePdf);
            
            // 清除空白提示
            if (docxContainer) {
                docxContainer.innerHTML = '';
                if (window.isCurrentFilePdf) {
                    docxContainer.innerHTML = '<div style="padding: 40px 20px; text-align: center; color: #6c757d;"><i class="fas fa-file-pdf" style="font-size: 48px; color: #dc3545; margin-bottom: 15px;"></i><h3>PDF文档已准备就绪</h3><p>已加载PDF文件，暂不支持页面预览，但您可以直接点击“审核”按钮进行智能审核。</p></div>';
                } else {
                    await docx.renderAsync(file, docxContainer);
                }
            }

            // 初始化审核区域
            resetAuditResultUI();

            // 自动审核
            auditBtn.disabled = true;
            if(reuploadBtn) reuploadBtn.disabled = true;
            auditBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> 审核中...';
            
            const auditResult = await auditContract(file);
            displayAuditResult(auditResult);

            // 存入当前会话至 IndexedDB
            if (window.DbStore) {
                try {
                    await window.DbStore.saveSession(file.name, file, auditResult, window.isCurrentFilePdf, currentFileMD5);
                    log('[App] 审查结果已自动缓存到本地。');
                } catch (e) {
                    console.error('[App] 保存缓存失败:', e);
                }
            }
        } catch (error) {
            console.error("Error processing file:", error);
            docxContainer.innerHTML = `<p class="text-danger" style="padding: 20px;">文件处理失败: ${error.message || '未知错误'}</p>`;
        } finally {
            // 恢复按钮状态
            auditBtn.innerHTML = '<i class="fas fa-clipboard-check"></i> 审核';
            auditBtn.disabled = false;
            if(reuploadBtn) reuploadBtn.disabled = false;
        }
    }
}

/**
 * 更新按钮的启用/禁用状态
 */
function updateButtonStates(isPdf) {
    if (isPdf) {
        exportBtn.disabled = true;
        exportBtn.title = "PDF文件暂不支持导出功能";
        if (searchInput) {
            searchInput.disabled = true;
            searchInput.title = "PDF文件暂不支持页内搜索";
            searchBtn.disabled = true;
        }
    } else {
        exportBtn.disabled = false;
        exportBtn.title = "";
        if (searchInput) {
            searchInput.disabled = false;
            searchInput.title = "";
            searchBtn.disabled = false;
        }
    }
}

/**
 * 重置审核结果 UI
 */
function resetAuditResultUI() {
    if (!auditResultContainer) return;
    auditResultContainer.innerHTML = `
        <div class="summary-cards">
            <div class="summary-card high-risk">
                <div class="count">0</div>
                <div class="label">高风险点</div>
            </div>
            <div class="summary-card low-risk">
                <div class="count">0</div>
                <div class="label">中低风险点</div>
            </div>
            <div class="summary-card suggestion">
                <div class="count">0</div>
                <div class="label">建议</div>
            </div>
        </div>
        <div class="simple-placeholder">
            <i class="fas fa-clipboard-check"></i>
            <p>审核结果将显示在此处</p>
        </div>
    `;
}

hiddenFileInput.addEventListener('change', async (event) => {
    const file = event.target.files[0];
    await processSelectedFile(file);
});

// --- 添加拖拽上传功能 ---
const centerPanel = document.querySelector('.center-panel');

['dragenter', 'dragover', 'dragleave', 'drop'].forEach(eventName => {
    centerPanel.addEventListener(eventName, preventDefaults, false);
});

function preventDefaults(e) {
    e.preventDefault();
    e.stopPropagation();
}

['dragenter', 'dragover'].forEach(eventName => {
    centerPanel.addEventListener(eventName, () => centerPanel.classList.add('highlight'), false);
});

['dragleave', 'drop'].forEach(eventName => {
    centerPanel.addEventListener(eventName, () => centerPanel.classList.remove('highlight'), false);
});

centerPanel.addEventListener('drop', async (e) => {
    const dt = e.dataTransfer;
    const files = dt.files;
    
    if (files && files.length > 0) {
        const file = files[0];
        // 将文件赋值给 hiddenFileInput 以保持一致性
        const dataTransfer = new DataTransfer();
        dataTransfer.items.add(file);
        hiddenFileInput.files = dataTransfer.files;
        
        await processSelectedFile(file);
    }
}, false);
// --- 拖拽上传功能结束 ---

// 审核按钮事件
auditBtn.addEventListener('click', async () => {
    // 检查是否有已上传的文件（使用全局变量或文件输入）
    const fileToAudit = currentUploadedFile || (hiddenFileInput.files.length > 0 ? hiddenFileInput.files[0] : null);
    
    if (fileToAudit) {
        // 检查文件类型，允许docx和pdf格式
        if (!fileToAudit.name.toLowerCase().endsWith('.docx') && !fileToAudit.name.toLowerCase().endsWith('.pdf')) {
            alert('仅支持.docx和.pdf格式文档，请选择正确的文件格式。');
            return;
        }
        
        // 防止多次提交
        if (auditBtn.disabled) return;
        
        const file = fileToAudit;
        try {
            // 设置按钮为禁用状态，防止多次点击
            auditBtn.disabled = true;
            if(reuploadBtn) reuploadBtn.disabled = true; // 同时禁用重新上传按钮
            auditBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> 审核中...';
            
            // 清除审核结果区域的所有内容（包括原有的审核内容）
            if (auditResultContainer) {
                auditResultContainer.innerHTML = '';
                // 重新添加统计卡片
                auditResultContainer.innerHTML = `
                    <div class="summary-cards">
                        <div class="summary-card high-risk">
                            <div class="count">0</div>
                            <div class="label">高风险点</div>
                        </div>
                        <div class="summary-card low-risk">
                            <div class="count">0</div>
                            <div class="label">中低风险点</div>
                        </div>
                        <div class="summary-card suggestion">
                            <div class="count">0</div>
                            <div class="label">建议</div>
                        </div>
                    </div>
                `;
            }
            
            const auditResult = await auditContract(file);
            displayAuditResult(auditResult);
            
            // 存入当前会话至 IndexedDB
            if (window.DbStore) {
                try {
                    await window.DbStore.saveSession(file.name, file, auditResult, window.isCurrentFilePdf, currentFileMD5);
                    log('[App] 审查结果已自动缓存到本地。');
                } catch (e) {
                    console.error('[App] 保存缓存失败:', e);
                    alert("缓存保存失败: " + (e.message || e.toString()));
                }
            }
        } catch (error) {
            console.error("Error during audit:", error);
            alert("审核过程中出现错误，请重试。");
        } finally {
            // 恢复按钮状态
            auditBtn.innerHTML = '<i class="fas fa-clipboard-check"></i> 审核';
            auditBtn.disabled = false;
            if(reuploadBtn) reuploadBtn.disabled = false; // 恢复重新上传按钮
        }
    } else {
        alert("请先上传文件再进行审核。");
    }
});

// 添加定位原文功能
function addLocateFunctionality() {
    // 使用ContractLocator类处理定位功能
    if (contractLocator) {
        contractLocator.addLocateEventListener();
        // 添加插入调整功能
        contractLocator.addInsertEventListener();
    } else {
        // 如果ContractLocator未初始化，使用原始方法
        document.querySelectorAll('.locate-link').forEach(link => {
            link.addEventListener('click', function(e) {
                e.preventDefault();
                const clauseText = this.getAttribute('data-clause');
                // 这里需要实现原始的定位功能
                alert('定位功能暂不可用');
            });
        });
        
        // 处理插入调整链接
        document.querySelectorAll('.insert-link').forEach(link => {
            link.addEventListener('click', function(e) {
                e.preventDefault();
                const originalClause = this.getAttribute('data-original');
                const revisedClause = this.getAttribute('data-revised');
                // 这里需要实现原始的插入功能
                if (confirm('是否将修订后的条款插入到文档中？\n\n修订后条款:\n' + revisedClause)) {
                    alert('修订后的条款已插入到文档中');
                }
            });
        });
    }
}

// 插入修订条款功能
function insertRevisedClause(originalClause, revisedClause) {
    if (window.isCurrentFilePdf) {
        alert('PDF 文档暂不支持插入修订条款功能。');
        return;
    }
    // 首先定位原文
    if (contractLocator) {
        // 定位原文
        contractLocator.locateClause(originalClause);
        
        // 显示确认对话框
        if (confirm('是否将修订后的条款插入到文档中？')) {
            // 这里应该实现实际的插入逻辑
            // 但由于这是静态HTML页面，我们只能模拟插入效果
            alert('在实际应用中，修订后的条款将被插入到文档中。\\n\\n修订后条款:\\n' + revisedClause);
            
            // 在实际实现中，这里会调用相应的API或使用DOM操作来插入条款
            // 例如：
            // insertClauseIntoDocument(originalClause, revisedClause);
        }
    } else {
        alert('文件定位器未初始化');
    }
}

// 导出为DOCX文件
function exportToDocx() {
    if (window.isCurrentFilePdf) {
        alert("PDF格式的文件暂不支持该导出功能。");
        return;
    }
    try {
        // 检查必要的库是否已加载
        if (typeof htmlDocx === 'undefined') {
            console.error("htmlDocx库未加载");
            alert("导出功能依赖的html-docx-js库未正确加载，请检查网络连接后刷新页面重试。");
            return;
        }
        
        if (typeof saveAs === 'undefined') {
            console.error("FileSaver库未加载");
            alert("导出功能依赖的FileSaver.js库未正确加载，请检查网络连接后刷新页面重试。");
            return;
        }
        
        // 检查是否有文档内容可以导出
        if (!docxContainer || docxContainer.innerHTML.trim() === '') {
            alert("没有可导出的文档内容，请先上传并预览文件文件。");
            return;
        }
        
        // 获取文档容器中的HTML内容
        let content = '';
        
        // 如果文件定位器已初始化，使用其方法获取内容
        if (contractLocator) {
            content = contractLocator.getDocumentHTML();
        } else {
            // 否则直接获取容器内容，并进行基础清理
            const clonedContainer = docxContainer.cloneNode(true);
            
            // 移除可能的高亮效果
            const highlightedElements = clonedContainer.querySelectorAll('.clause-highlight, .search-highlight');
            highlightedElements.forEach(element => {
                element.classList.remove('clause-highlight', 'search-highlight');
                // 清除内联样式
                element.style.backgroundColor = '';
                element.style.padding = '';
                element.style.borderRadius = '';
                element.style.boxShadow = '';
            });
            
            content = clonedContainer.innerHTML;
        }
        
        // 检查内容是否为空
        if (content.trim() === '') {
            alert("没有可导出的文档内容。");
            return;
        }
        
        // 清理内容中的内联样式和背景色，防止样式污染
        const tempDiv = document.createElement('div');
        tempDiv.innerHTML = content;
        
        // 移除所有元素的内联背景样式
        const allElements = tempDiv.querySelectorAll('*');
        allElements.forEach(element => {
            if (element.style) {
                // 清除背景相关的样式
                element.style.backgroundColor = '';
                element.style.background = '';
                element.style.backgroundImage = '';
                element.style.backgroundRepeat = '';
                element.style.backgroundPosition = '';
                element.style.backgroundSize = '';
                
                // 清除可能影响导出的其他样式
                element.style.boxShadow = '';
                element.style.textShadow = '';
            }
        });
        
        // 获取清理后的内容
        content = tempDiv.innerHTML;
        
        // 创建带有样式定义的完整HTML文档结构
        const fullHtml = `
            <!DOCTYPE html>
            <html>
            <head>
                <meta charset="utf-8">
                <title>文件文档</title>
                <style>
                    body {
                        font-family: "SimSun", sans-serif;
                        font-size: 12pt;
                    }
                    .docx-wrapper{
                        background: #fff !important;
                    }
                </style>
            </head>
            <body>
                ${content}
            </body>
            </html>
        `;
        
        // 使用html-docx-js将HTML转换为DOCX格式的Blob
        const converted = htmlDocx.asBlob(fullHtml);
        
        // 获取当前文件名（不包含扩展名）
        const fileName = currentFilename.textContent.replace(/\.[^/.]+$/, "") || "文件文档";
        
        // 使用FileSaver.js保存文件
        saveAs(converted, fileName + ".docx");
        
        log("文档已成功导出为DOCX格式");
        alert("文档已成功导出为DOCX格式！");
    } catch (error) {
        console.error("导出DOCX文件时出错:", error);
        alert("导出DOCX文件时出错: " + error.message + "。请检查网络连接后刷新页面重试。");
    }
}

// 创建进度条元素
function createProgressBar() {
    // 如果进度条已存在，先移除
    if (progressBar) {
        progressBar.remove();
    }
    
    // 创建进度条容器
    progressBar = document.createElement('div');
    progressBar.className = 'progress-container';
    progressBar.style.cssText = `
        width: 100%;
        background: #f8f9fa;
        border-radius: 8px;
        padding: 20px;
        margin: 15px 0;
        text-align: center;
        border: 1px solid #e9ecef;
        box-shadow: 0 2px 4px rgba(0,0,0,0.05);
    `;
    
    // 添加进度条标题
    const title = document.createElement('div');
    title.textContent = '正在审核文件...';
    title.style.cssText = `
        font-size: 16px;
        font-weight: 600;
        margin-bottom: 15px;
        color: #495057;
        display: flex;
        align-items: center;
        justify-content: center;
        gap: 10px;
    `;
    
    // 添加旋转图标
    const spinner = document.createElement('div');
    spinner.className = 'spinner';
    spinner.style.cssText = `
        width: 20px;
        height: 20px;
        border: 3px solid #e9ecef;
        border-top: 3px solid #4CAF50;
        border-radius: 50%;
        animation: spin 1s linear infinite;
    `;
    
    // 添加旋转动画样式
    const style = document.createElement('style');
    style.textContent = `
        @keyframes spin {
            0% { transform: rotate(0deg); }
            100% { transform: rotate(360deg); }
        }
        
        @keyframes pulse {
            0% { opacity: 0.6; }
            50% { opacity: 1; }
            100% { opacity: 0.6; }
        }
        
        @keyframes shimmer {
            0% { background-position: -200% 0; }
            100% { background-position: 200% 0; }
        }
    `;
    document.head.appendChild(style);
    
    title.insertBefore(spinner, title.firstChild);
    progressBar.appendChild(title);
    
    // 添加进度条
    const progress = document.createElement('div');
    progress.className = 'progress-bar';
    progress.style.cssText = `
        width: 100%;
        height: 12px;
        background-color: #e9ecef;
        border-radius: 6px;
        overflow: hidden;
        margin-bottom: 10px;
        position: relative;
    `;
    
    // 添加进度条填充（带动态效果）
    const progressFill = document.createElement('div');
    progressFill.className = 'progress-fill';
    progressFill.style.cssText = `
        height: 100%;
        width: 0%;
        background: linear-gradient(90deg, #4CAF50, #45a049);
        border-radius: 6px;
        transition: width 0.3s ease;
        position: relative;
        overflow: hidden;
    `;
    
    // 添加 shimmer 效果
    const shimmer = document.createElement('div');
    shimmer.className = 'shimmer';
    shimmer.style.cssText = `
        position: absolute;
        top: 0;
        left: 0;
        right: 0;
        bottom: 0;
        background: linear-gradient(90deg, rgba(255,255,255,0) 0%, rgba(255,255,255,0.3) 50%, rgba(255,255,255,0) 100%);
        background-size: 200% 100%;
        animation: shimmer 2s infinite;
    `;
    progressFill.appendChild(shimmer);
    
    progress.appendChild(progressFill);
    progressBar.appendChild(progress);
    
    // 添加进度百分比
    const progressText = document.createElement('div');
    progressText.className = 'progress-text';
    progressText.textContent = '0%';
    progressText.style.cssText = `
        font-size: 14px;
        color: #6c757d;
        font-weight: 500;
        margin-top: 5px;
    `;
    progressBar.appendChild(progressText);
    
    // 添加状态提示文本
    const statusText = document.createElement('div');
    statusText.className = 'status-text';
    statusText.textContent = '正在分析文件内容...';
    statusText.style.cssText = `
        font-size: 13px;
        color: #6c757d;
        margin-top: 10px;
        animation: pulse 2s infinite;
    `;
    progressBar.appendChild(statusText);
    
    // 添加到审核结果容器中
    auditResultContainer.appendChild(progressBar);
    
    return {
        container: progressBar,
        fill: progressFill,
        text: progressText,
        status: statusText
    };
}

// 更新进度条
function updateProgressBar(percent) {
    if (!progressBar) return;
    
    const fill = progressBar.querySelector('.progress-fill');
    const text = progressBar.querySelector('.progress-text');
    const status = progressBar.querySelector('.status-text');
    
    if (fill && text) {
        fill.style.width = `${percent}%`;
        text.textContent = `${Math.round(percent)}%`;
        
        // 根据进度更新状态文本
        if (percent < 30) {
            status.textContent = '正在分析文件内容...';
        } else if (percent < 60) {
            status.textContent = '正在识别风险条款...';
        } else if (percent < 90) {
            status.textContent = '正在生成修改建议...';
        } else {
            status.textContent = '即将完成审核...';
        }
    }
}

// 移除进度条
function removeProgressBar() {
    if (progressBar) {
        progressBar.remove();
        progressBar = null;
    }
    
    // 清除定时器
    if (progressInterval) {
        clearInterval(progressInterval);
        progressInterval = null;
    }
}

// 计算文件MD5值
async function calculateFileMD5(file) {
    return new Promise((resolve, reject) => {
        const blobSlice = File.prototype.slice || File.prototype.mozSlice || File.prototype.webkitSlice;
        const chunkSize = 2097152; // 2MB chunks
        const chunks = Math.ceil(file.size / chunkSize);
        let currentChunk = 0;
        const spark = new SparkMD5.ArrayBuffer();
        const fileReader = new FileReader();

        fileReader.onload = function(e) {
            spark.append(e.target.result);
            currentChunk++;

            if (currentChunk < chunks) {
                loadNext();
            } else {
                const md5 = spark.end();
                log(`文件 ${file.name} 的MD5值: ${md5}`);
                resolve(md5);
            }
        };

        fileReader.onerror = function() {
            reject(new Error('计算文件MD5值时发生错误'));
        };

        function loadNext() {
            const start = currentChunk * chunkSize;
            const end = Math.min(start + chunkSize, file.size);
            fileReader.readAsArrayBuffer(blobSlice.call(file, start, end));
        }

        loadNext();
    });
}

// 调用Dify代理服务进行文件审核
async function auditContract(file) {
    log(`正在调用Dify代理服务审核文件: ${file.name}`);
    
    if (!DIFY_APP_ID) {
        throw new Error('应用ID未设置，请检查URL参数或应用配置');
    }
    
    // 清除审核结果区域的空白提示
    const emptyPlaceholders = auditResultContainer.querySelectorAll('.simple-placeholder');
    emptyPlaceholders.forEach(el => el.remove());
    
    // 创建并显示进度条
    const progressElements = createProgressBar();
    
    // 模拟进度条动画，总时长90秒，在99%时停止
    let progress = 0;
    const startTime = Date.now();
    const duration = 90000; // 90秒
    const targetProgress = 99; // 在99%时停止
    
    // 清除之前的定时器
    if (progressInterval) {
        clearInterval(progressInterval);
    }
    
    // 使用缓动函数实现先快后慢的效果
    progressInterval = setInterval(() => {
        const elapsed = Date.now() - startTime;
        const linearProgress = Math.min(elapsed / duration, 1);
        
        // 应用缓动函数：先快后慢
        progress = 1 - Math.pow(1 - linearProgress, 4);
        progress = Math.min(progress * 100, targetProgress);
        
        updateProgressBar(progress);
        
        if (progress >= targetProgress) {
            clearInterval(progressInterval);
        }
    }, 50);
    
    try {
        // 计算文件MD5值 (如果 processSelectedFile 已经计算过，则直接复用)
        const fileMD5 = currentFileMD5 || await calculateFileMD5(file);
        if (!currentFileMD5) currentFileMD5 = fileMD5;
        
        log("文件MD5值:", fileMD5);
        
        // 第一步：上传文件到代理服务
        const uploadFormData = new FormData();
        uploadFormData.append('file', file);
        uploadFormData.append('user', currentUserID || 'user-' + Date.now());
        uploadFormData.append('workflow_id', DIFY_APP_ID);
        uploadFormData.append('endpoint', '/files/upload');
        uploadFormData.append('http_method', 'POST');
        
        log("正在上传文件...");
        const uploadResponse = await fetch(window.CONFIG?.DIFY_PROXY_URL || '/jetopcms/KS/DifyWorkflowHandler.ashx', {
            method: 'POST',
            body: uploadFormData
        });
        
        if (!uploadResponse.ok) {
            const errorText = await uploadResponse.text();
            throw new Error(`文件上传失败: ${uploadResponse.status} ${uploadResponse.statusText}`);
        }
        
        const uploadResult = await uploadResponse.json();
        log("文件上传成功:", uploadResult);
        const fileId = uploadResult.id || uploadResult.upload_file_id;
        
        // 第二步：调用工作流执行文件审核
        const workflowData = {
            workflow_id: DIFY_APP_ID,
            endpoint: '/workflows/run',
            http_method: 'POST',
            inputs: {
                upload: [
                    {
                        transfer_method: 'local_file',
                        upload_file_id: fileId,
                        type: 'document',
                        url: ''
                    }
                ],
                md5: fileMD5
            },
            response_mode: 'blocking',
            user: currentUserID || 'user-' + Date.now()
        };
        
        log("发送工作流请求数据:", JSON.stringify(workflowData, null, 2));
        
        const workflowResponse = await fetch(window.CONFIG?.DIFY_PROXY_URL || '/jetopcms/KS/DifyWorkflowHandler.ashx', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify(workflowData)
        });
        
        log("工作流响应状态:", workflowResponse.status);
        
        const responseText = await workflowResponse.text();
        log("工作流响应文本:", responseText);
        
        if (!workflowResponse.ok) {
            throw new Error(`工作流执行失败: ${workflowResponse.status}`);
        }
        
        // 审核完成，将进度条设置为100%
        updateProgressBar(100);
        
        // 等待一小段时间让用户看到100%的进度
        await new Promise(resolve => setTimeout(resolve, 300));
        
        // 移除进度条
        removeProgressBar();
        
        // 尝试解析JSON
        let workflowResult;
        try {
            workflowResult = JSON.parse(responseText);
        } catch (parseError) {
            throw new Error(`工作流响应不是有效的JSON格式`);
        }
        
        log("工作流响应数据:", JSON.stringify(workflowResult, null, 2));
        
        // 解析返回的JSON数据
        try {
            // 根据dify-wf.md，阻塞模式响应包含在data.outputs中
            if (workflowResult.data && workflowResult.data.outputs) {
                // 如果outputs是字符串，尝试解析为JSON
                if (typeof workflowResult.data.outputs === 'string') {
                    let cleanStr = workflowResult.data.outputs.replace(/^```json\s*/i, '').replace(/```$/i, '').trim();
                    return JSON.parse(cleanStr);
                }
                // 如果outputs是对象，直接使用
                else if (typeof workflowResult.data.outputs === 'object') {
                    return workflowResult.data.outputs;
                }
            }
            
            // 如果没有找到outputs，返回整个响应对象
            return workflowResult;
        } catch (parseError) {
            console.error("JSON解析失败:", parseError);
            // 如果解析失败，返回原始响应
            return {
                issues: ["无法解析审核结果"],
                unfavorableClauses: [],
                suggestions: [],
                clauseRevisions: []
            };
        }
    } catch (error) {
        console.error("审核服务调用失败:", error);
        // 移除进度条
        removeProgressBar();
        // 返回错误提示
        return {
            issues: [`审核服务调用失败: ${error.message}`],
            unfavorableClauses: [],
            suggestions: [],
            clauseRevisions: []
        };
    }
}

function displayAuditResult(result) {
    if (!auditResultContainer) {
        console.error('[App] auditResultContainer 为空，无法显示结果');
        return;
    }

    // 第一步：如果result是字符串，则尝试解析为JSON对象
    if (typeof result === 'string') {
        try {
            // 先尝试清理可能存在的 markdown json 代码块标记
            let cleanStr = result.replace(/^```json\s*/i, '').replace(/```$/i, '').trim();
            result = JSON.parse(cleanStr);
        } catch (e) {
            console.error('Failed to parse result as JSON:', e);
            result = {
                issues: [`审核结果解析失败: ${e.message}`],
                unfavorableClauses: [],
                suggestions: [],
                clauseRevisions: []
            };
        }
    }
    
    // 第二步：寻找包含 JSON 字符串的字段（如 contractAnalysis, text, output 等）并解析
    if (result && typeof result === 'object') {
        for (const key in result) {
            if (typeof result[key] === 'string' && (result[key].includes('"contractAnalysis"') || result[key].includes('"issues"'))) {
                try {
                    let cleanStr = result[key].replace(/^```json\s*/i, '').replace(/```$/i, '').trim();
                    let parsed = JSON.parse(cleanStr);
                    if (parsed && (parsed.contractAnalysis || parsed.standardValidityReview || parsed.issues)) {
                        result = parsed; // 用解析出来的内部对象覆盖整个 result
                        console.log(`[App] 成功从 result.${key} 中提取并解析出真实的审查结果对象`);
                        break;
                    }
                } catch(e) {
                    // 静默失败，继续尝试
                }
            }
        }
    }

    // 第三步：提取规范有效性审查数据
    let standardValidityReview = null;
    if (result && result.standardValidityReview) {
        if (typeof result.standardValidityReview === 'string') {
            try {
                let cleanStr = result.standardValidityReview.replace(/^```json\s*/i, '').replace(/```$/i, '').trim();
                standardValidityReview = JSON.parse(cleanStr);
            } catch(e) {}
        } else {
            standardValidityReview = result.standardValidityReview;
        }
    }

    // 第四步：扁平化合同风险分析数据
    if (result && result.contractAnalysis) {
        let caData = result.contractAnalysis;
        if (typeof caData === 'string') {
            try {
                let cleanStr = caData.replace(/^```json\s*/i, '').replace(/```$/i, '').trim();
                caData = JSON.parse(cleanStr);
            } catch(e) {}
        }
        
        // 如果内部还有 standardValidityReview 且刚才没提取到
        if (caData && caData.standardValidityReview && !standardValidityReview) {
            standardValidityReview = caData.standardValidityReview;
        }
        // 真正扁平化
        if (caData && caData.contractAnalysis) {
            result = caData.contractAnalysis;
        } else if (caData && typeof caData === 'object') {
            result = caData;
        }
    }


    
    // 清除现有审核结果
    const existingItems = auditResultContainer.querySelectorAll('.audit-item, .simple-placeholder, .consolidated-section, h5, .standard-review-section');
    existingItems.forEach(item => item.remove());
    
    // 更新统计卡片
    let highRiskCount = 0;
    let mediumRiskCount = 0;
    let lowRiskCount = 0;
    let suggestionCount = 0;
    
    // 统计 issues（问题）为高风险
    if (result && result.issues && result.issues.length > 0) {
        highRiskCount += result.issues.length;
    }
    
    // 统计 unfavorableClauses（不利条款）为中低风险
    if (result && result.unfavorableClauses && result.unfavorableClauses.length > 0) {
        mediumRiskCount += result.unfavorableClauses.length;
    }
    
    // 统计 suggestions（建议）
    if (result && result.suggestions && result.suggestions.length > 0) {
        suggestionCount = result.suggestions.length;
    }
    
    
    const hasContractAnalysis = result && ((result.issues && result.issues.length > 0) || 
              (result.unfavorableClauses && result.unfavorableClauses.length > 0) || 
              (result.suggestions && result.suggestions.length > 0) || 
              (result.clauseRevisions && result.clauseRevisions.length > 0));
              
    const hasStandardReview = standardValidityReview && standardValidityReview.length > 0;

    // 显示审核结果
    if (hasContractAnalysis || hasStandardReview) {
        
        // --- 新增：将规范有效性审查放在最上面并做成可折叠 ---
        if (hasStandardReview) {
            const standardWrapper = document.createElement('div');
            standardWrapper.className = 'consolidated-section standard-review-wrapper';
            standardWrapper.style.marginBottom = '20px';
            
            // 创建可折叠的标题
            const standardHeader = document.createElement('div');
            standardHeader.className = 'section-header';
            standardHeader.style.cssText = `
                display: flex;
                justify-content: space-between;
                align-items: center;
                cursor: pointer;
                padding: 10px 15px;
                margin: -15px -15px 15px -15px;
                border-bottom: 1px solid #dee2e6;
                background: #f8f9fa;
                font-weight: 600;
                font-size: 16px;
                color: #495057;
            `;
            let totalStandards = standardValidityReview.length;
            let passedStandards = 0;
            let failedStandards = 0;
            
            standardValidityReview.forEach(item => {
                if (item.isCurrent === '否' || (item.isCurrent && item.isCurrent.includes('复核'))) {
                    failedStandards++;
                } else {
                    passedStandards++;
                }
            });
            
            standardHeader.innerHTML = `
                <div style="display: flex; align-items: center; gap: 10px;">
                    <span><i class="fas fa-book"></i>规范有效性审查</span>
                    <span style="font-size: 13px; font-weight: normal; color: #6c757d;">
                        (共 ${totalStandards} 项：<span style="color: #28a745;">有效 ${passedStandards}</span>，<span style="color: #dc3545;">失效/需复核 ${failedStandards}</span>)
                    </span>
                </div>
            `;
            
            const stdToggleIcon = document.createElement('i');
            stdToggleIcon.className = 'fas fa-chevron-up toggle-icon';
            stdToggleIcon.style.transition = 'transform 0.3s ease';
            standardHeader.appendChild(stdToggleIcon);
            
            standardWrapper.appendChild(standardHeader);
            
            const standardSection = document.createElement('div');
            standardSection.className = 'standard-review-section';
            
            let tableHTML = `
                <table class="standard-table">
                    <thead>
                        <tr>
                            <th>规范代码</th>
                            <th>规范名称</th>
                            <th>是否有效</th>
                            <th>最新替代标准</th>
                        </tr>
                    </thead>
                    <tbody>
            `;
            
            standardValidityReview.forEach(item => {
                let statusClass = 'status-current';
                let statusText = item.isCurrent;
                
                if (item.isCurrent === '否') {
                    statusClass = 'status-expired';
                    statusText = '否';
                } else if (item.isCurrent === '是') {
                    statusText = '是';
                } else if (item.isCurrent && item.isCurrent.includes('复核')) {
                    statusClass = 'status-review';
                    statusText = '需复核';
                }
                
                tableHTML += `
                    <tr>
                        <td>${item.standardCode || '-'}</td>
                        <td>${item.standardName || '-'}</td>
                        <td><span class="status-badge ${statusClass}">${statusText || '-'}</span></td>
                        <td>${item.currentStandard || '-'}</td>
                    </tr>
                `;
            });
            
            tableHTML += `
                    </tbody>
                </table>
            `;
            
            standardSection.innerHTML = tableHTML;
            standardWrapper.appendChild(standardSection);
            auditResultContainer.appendChild(standardWrapper);
            
            // 添加折叠/展开功能
            standardHeader.addEventListener('click', function() {
                const isCollapsed = standardSection.style.display === 'none';
                standardSection.style.display = isCollapsed ? 'block' : 'none';
                stdToggleIcon.className = isCollapsed ? 'fas fa-chevron-up toggle-icon' : 'fas fa-chevron-down toggle-icon';
            });
        }
        // --- 规范有效性审查结束 ---
        
        // 整合显示问题、不利条款和修改建议（文本样式）
        const consolidatedSection = document.createElement('div');
        consolidatedSection.className = 'consolidated-section';
        
        // 创建可折叠的标题
        const sectionHeader = document.createElement('div');
        sectionHeader.className = 'section-header';
        sectionHeader.style.cssText = `
            display: flex;
            justify-content: space-between;
            align-items: center;
            cursor: pointer;
            padding: 10px 15px;
            margin: -15px -15px 15px -15px;
            border-bottom: 1px solid #dee2e6;
            background: #f8f9fa;
            font-weight: 600;
            font-size: 16px;
            color: #495057;
        `;
        
        sectionHeader.innerHTML = '<span><i class="fas fa-exclamation-circle"></i>审核发现</span>';
        
        // 添加折叠/展开图标
        const toggleIcon = document.createElement('i');
        toggleIcon.className = 'fas fa-chevron-up toggle-icon';
        toggleIcon.style.cssText = `
            transition: transform 0.3s ease;
        `;
        sectionHeader.appendChild(toggleIcon);
        
        consolidatedSection.appendChild(sectionHeader);
        
        // 创建可折叠的内容容器
        const contentContainer = document.createElement('div');
        contentContainer.className = 'consolidated-content';
        contentContainer.style.cssText = `
            line-height: 1.6;
            color: #333;
        `;
        
        // 显示问题
        if (result.issues && result.issues.length > 0) {
            const issuesHeader = document.createElement('div');
            issuesHeader.innerHTML = `<strong>问题(${result.issues.length})：</strong>`;
            issuesHeader.style.cssText = `
                font-weight: 600;
                margin: 10px 0 5px 0;
                color: #dc3545;
            `;
            contentContainer.appendChild(issuesHeader);
            
            const issuesList = document.createElement('div');
            issuesList.style.cssText = `
                margin-bottom: 15px;
                padding-left: 10px;
            `;
            
            result.issues.forEach((issue, index) => {
                const issueElement = document.createElement('div');
                // 先处理引用标识，再使用marked.js渲染markdown格式
                const processedText = renderWithCitations(issue);
                issueElement.innerHTML = `${index + 1}. ${marked.parse(processedText)}`;
                issueElement.style.cssText = `
                    margin-bottom: 8px;
                `;
                issuesList.appendChild(issueElement);
            });
            
            contentContainer.appendChild(issuesList);
        }
        
        // 显示不利条款
        if (result.unfavorableClauses && result.unfavorableClauses.length > 0) {
            const clausesHeader = document.createElement('div');
            clausesHeader.innerHTML = `<strong>不利条款(${result.unfavorableClauses.length})：</strong>`;
            clausesHeader.style.cssText = `
                font-weight: 600;
                margin: 10px 0 5px 0;
                color: #ffc107;
            `;
            contentContainer.appendChild(clausesHeader);
            
            const clausesList = document.createElement('div');
            clausesList.style.cssText = `
                margin-bottom: 15px;
                padding-left: 10px;
            `;
            
            result.unfavorableClauses.forEach((clause, index) => {
                const clauseElement = document.createElement('div');
                // 先处理引用标识，再使用marked.js渲染markdown格式
                const processedText = renderWithCitations(clause);
                clauseElement.innerHTML = `${index + 1}. ${marked.parse(processedText)}`;
                clauseElement.style.cssText = `
                    margin-bottom: 8px;
                `;
                clausesList.appendChild(clauseElement);
            });
            
            contentContainer.appendChild(clausesList);
        }
        
        // 显示建议
        if (result.suggestions && result.suggestions.length > 0) {
            const suggestionsHeader = document.createElement('div');
            suggestionsHeader.innerHTML = `<strong>建议(${result.suggestions.length})：</strong>`;
            suggestionsHeader.style.cssText = `
                font-weight: 600;
                margin: 10px 0 5px 0;
                color: #17a2b8;
            `;
            contentContainer.appendChild(suggestionsHeader);
            
            const suggestionsList = document.createElement('div');
            suggestionsList.style.cssText = `
                margin-bottom: 15px;
                padding-left: 10px;
            `;
            
            result.suggestions.forEach((suggestion, index) => {
                const suggestionElement = document.createElement('div');
                // 先处理引用标识，再使用marked.js渲染markdown格式
                const processedText = renderWithCitations(suggestion);
                suggestionElement.innerHTML = `${index + 1}. ${marked.parse(processedText)}`;
                suggestionElement.style.cssText = `
                    margin-bottom: 8px;
                `;
                suggestionsList.appendChild(suggestionElement);
            });
            
            contentContainer.appendChild(suggestionsList);
        }
        
        // 将内容容器添加到整合区域
        if ((result.issues && result.issues.length > 0) || 
            (result.unfavorableClauses && result.unfavorableClauses.length > 0) || 
            (result.suggestions && result.suggestions.length > 0)) {
            consolidatedSection.appendChild(contentContainer);
            auditResultContainer.appendChild(consolidatedSection);
        }
        
        // 添加折叠/展开功能
        sectionHeader.addEventListener('click', function() {
            const isCollapsed = contentContainer.style.display === 'none';
            contentContainer.style.display = isCollapsed ? 'block' : 'none';
            toggleIcon.className = isCollapsed ? 'fas fa-chevron-up toggle-icon' : 'fas fa-chevron-down toggle-icon';
        });
        
        // 显示条款修订
        if (result.clauseRevisions && result.clauseRevisions.length > 0) {
            const revisionsHeader = document.createElement('h5');
            revisionsHeader.innerHTML = '<i class="fas fa-pen-alt"></i>条款修订';
            revisionsHeader.style.marginTop = '20px';
            auditResultContainer.appendChild(revisionsHeader);
            
            result.clauseRevisions.forEach(revision => {
                // 统计风险等级
                if (revision.riskLevel === "high") highRiskCount++;
                else if (revision.riskLevel === "medium") mediumRiskCount++;
                else if (revision.riskLevel === "low") lowRiskCount++;
                
                // 根据风险等级设置样式类
                let riskClass = "high-risk";
                let riskIcon = "fa-exclamation-triangle";
                let riskLevelText = "高";
                
                if (revision.riskLevel === "medium") {
                    riskClass = "medium-risk";
                    riskIcon = "fa-exclamation-circle";
                    riskLevelText = "中";
                }
                else if (revision.riskLevel === "low") {
                     riskClass = "low-risk";
                     riskIcon = "fa-info-circle";
                     riskLevelText = "低";
                }
                
                const revisionElement = document.createElement('div');
                revisionElement.className = `audit-item ${riskClass}`; // 添加对应的风险等级类
                // 使用marked.js渲染markdown格式的条款修订内容
                revisionElement.innerHTML = `
                    <div class="audit-item-header"><i class="fas ${riskIcon}"></i>风险等级: ${riskLevelText}</div>
                    <div class="audit-item-body">
                        <p><span class="label">风险原因:</span> <span class="content">${marked.parse(revision.reason)}</span></p>
                        <p><span class="label">原条款:</span> <span class="content">${marked.parse(revision.originalClause)}</span></p>
                        <p><span class="label">修订后:</span> <span class="content">${marked.parse(revision.revisedClause)}</span></p>
                        <div class="action-links">
                            <a href="#" class="locate-link" data-clause='${revision.originalClause}'><i class="fas fa-search-location"></i> 定位原文</a>
                            <a href="#" class="insert-link" data-original='${revision.originalClause}' data-revised='${revision.revisedClause}'><i class="fas fa-edit"></i> 插入调整</a>
                        </div>
                    </div>
                `;
                auditResultContainer.appendChild(revisionElement);
            });
        }
        // 原规范有效性审查代码已移动至上方
    } else {
        // 如果没有审核结果，显示提示信息
        const noResultElement = document.createElement('div');
        noResultElement.className = 'simple-placeholder';
        noResultElement.innerHTML = `
            <i class="fas fa-check-circle"></i>
            <p>审核完成，未发现明显问题</p>
        `;
        auditResultContainer.appendChild(noResultElement);
    }
    
    // 更新统计卡片
    document.querySelector('.summary-card.high-risk .count').textContent = highRiskCount;
    document.querySelector('.summary-card.low-risk .count').textContent = mediumRiskCount + lowRiskCount;
    document.querySelector('.summary-card.suggestion .count').textContent = suggestionCount;
    
    // 添加定位功能
    addLocateFunctionality();
    
    // 初始化引用链接点击事件
    initializeCitationLinks();
}

window.onload = async () => {
    // 初始化文件定位器
    if (docxContainer) {
        contractLocator = new ContractLocator(docxContainer);
    }
    
    // 从URL获取应用ID
    const urlPath = window.location.pathname;
    const urlParams = new URLSearchParams(window.location.search);
    
    // 方式1：路径参数 /app-id
    if (urlPath && urlPath !== '/' && urlPath !== '/index.html') {
        DIFY_APP_ID = urlPath.split('/').filter(p => p && p !== 'index.html')[0];
    }
    
    // 方式2：查询参数 ?id=app-id
    if (urlParams.has('id')) {
        DIFY_APP_ID = urlParams.get('id');
    }
    
    // 生成用户ID
    const userId = 'user_' + Math.random().toString(36).substr(2, 9) + '_' + Date.now();
    // 调用 difyProxyService.js 中的函数设置用户ID
    if (typeof window.setCurrentUserID === 'function') {
        window.setCurrentUserID(userId);
    }
    
    if (DIFY_APP_ID) {
        // 调用 difyProxyService.js 中的函数设置应用ID
        if (typeof window.setCurrentAppId === 'function') {
            window.setCurrentAppId(DIFY_APP_ID);
        }
        log('[App] 应用ID已设置:', DIFY_APP_ID);
        
        // 从Dify应用获取应用标题和其他参数
        loadAppConfigAndSetTitle();
    } else {
        console.warn('[App] 警告：应用ID未从URL中获取，请使用 ?id=app_id 或路径参数传递应用ID');
    }
    
    log('[App] 用户ID:', userId);
    
    // ==========================================
    // 尝试恢复最后一次审查的数据缓存
    // ==========================================
    if (window.DbStore) {
        try {
            const cachedSession = await window.DbStore.loadSession();
            if (cachedSession) {
                console.info('[App] 自动恢复上次审查记录:', cachedSession.fileName);
                
                // 恢复状态
                currentFileMD5 = cachedSession.md5;
                currentUploadedFile = cachedSession.fileBlob;
                window.isCurrentFilePdf = cachedSession.isPdf;
                currentFilename.textContent = cachedSession.fileName;
                auditBtn.disabled = false;
                
                // 2. 恢复按钮状态
                if (window.isCurrentFilePdf) {
                    exportBtn.disabled = true;
                    exportBtn.title = "PDF文件暂不支持导出功能";
                    if (searchInput) {
                        searchInput.disabled = true;
                        searchInput.title = "PDF文件暂不支持页内搜索";
                        searchBtn.disabled = true;
                    }
                } else {
                    exportBtn.disabled = false;
                    exportBtn.title = "";
                    if (searchInput) {
                        searchInput.disabled = false;
                        searchInput.title = "";
                        searchBtn.disabled = false;
                    }
                }
                
                // 3. 恢复左侧预览视图
                if (docxContainer) {
                    docxContainer.innerHTML = '';
                    if (window.isCurrentFilePdf) {
                        docxContainer.innerHTML = '<div style="padding: 40px 20px; text-align: center; color: #6c757d;"><i class="fas fa-file-pdf" style="font-size: 48px; color: #dc3545; margin-bottom: 15px;"></i><h3>PDF文档已恢复就绪</h3><p>已从本地恢复了上一份PDF文件的审查会话。若要重新审查文件，请点击左上角的重新上传图标。</p></div>';
                    } else {
                        try {
                            await docx.renderAsync(cachedSession.fileBlob, docxContainer);
                        } catch (renderError) {
                            console.error("[App] 恢复文档渲染失败:", renderError);
                        }
                    }
                }
                
                // 4. 恢复右侧 AI 检查结果
                if (cachedSession.auditResult) {
                    displayAuditResult(cachedSession.auditResult);
                }
            } else {
                log('[App] 本地暂无可恢复的会话缓存。');
            }
        } catch (dbError) {
            console.error('[App] 读取本地缓存数据时发生错误:', dbError);
            alert("读取本地缓存数据时发生错误: " + (dbError.message || dbError.toString()));
        }
    }
};

/**
 * 加载应用配置并设置页面标题
 */
async function loadAppConfigAndSetTitle() {
    try {
        const config = await getAppSiteConfig(DIFY_APP_ID);
        
        // 尝试从不同字段获取应用标题
        let appTitle = '';
        
        // 优先级：优先使用 title 字段
        if (config.title) {
            appTitle = config.title;
        }
        // 优先级：次改使用 name 字段
        else if (config.name) {
            appTitle = config.name;
        }
        // 优先级：次改使用 opening_statement 的前部分
        else if (config.opening_statement) {
            appTitle = config.opening_statement.substring(0, 20); // 取前20个字符
        }
        // 默认标题
        else {
            appTitle = '质保文件审查系统';
        }
        
        // 设置浏览器标题
        document.title = appTitle;
        
        // 设置工具栏标题
        const toolbarTitle = document.querySelector('.toolbar-title');
        if (toolbarTitle) {
            toolbarTitle.innerHTML = `<i class="fas fa-clipboard-check"></i> ${appTitle}`;
        }
        
        log('[App] 应用标题已设置:', appTitle);
    } catch (error) {
        console.error('[App] 获取应用配置失败:', error);
        // 失败时使用默认标题
        document.title = '质保文件审查系统';
    }
}

// 添加搜索按钮事件监听器
searchBtn.addEventListener('click', performSearch);
searchInput.addEventListener('keypress', function(e) {
    if (e.key === 'Enter') {
        performSearch();
    }
});

// 添加清除搜索按钮事件监听器
clearSearchBtn.addEventListener('click', clearSearch);

// 执行搜索
function performSearch() {
    const searchTerm = searchInput.value.trim();
    if (!searchTerm) return;
    
    // 清除之前的高亮
    clearSearchHighlight();
    
    // 使用ContractLocator查找匹配的元素
    if (contractLocator) {
        // 重新实现搜索功能以使用ContractLocator的方法
        searchResults = contractLocator.findElementsContainingText(searchTerm);
    } else {
        // 如果ContractLocator未初始化，使用原始方法
        searchResults = findElementsContainingText(searchTerm);
    }
    
    if (searchResults.length > 0) {
        currentSearchIndex = 0;
        highlightCurrentSearchResult();
        clearSearchBtn.style.display = 'flex';
    } else {
        alert('未找到匹配的内容');
        clearSearchBtn.style.display = 'none';
    }
}

// 高亮当前搜索结果
function highlightCurrentSearchResult() {
    if (searchResults.length === 0 || currentSearchIndex < 0) return;
    
    // 移除之前的结果计数显示
    const existingCounter = document.querySelector('.search-counter');
    if (existingCounter) existingCounter.remove();
    
    // 高亮当前结果
    const currentElement = searchResults[currentSearchIndex];
    currentElement.classList.add('search-highlight');
    
    // 滚动到元素位置
    currentElement.scrollIntoView({ behavior: 'smooth', block: 'center' });
    
    // 添加结果计数显示
    const counter = document.createElement('div');
    counter.className = 'search-counter';
    counter.textContent = `${currentSearchIndex + 1}/${searchResults.length}`;
    counter.style.cssText = `
        position: fixed;
        top: 20px;
        right: 20px;
        background: #4361ee;
        color: white;
        padding: 5px 10px;
        border-radius: 15px;
        font-size: 14px;
        z-index: 1000;
        box-shadow: 0 2px 10px rgba(0,0,0,0.2);
    `;
    document.body.appendChild(counter);
    
    // 添加动画效果
    currentElement.classList.add('highlight-animation');
    setTimeout(() => {
        currentElement.classList.remove('highlight-animation');
    }, 2000);
}

// 清除搜索高亮
function clearSearchHighlight() {
    const highlightedElements = docxContainer.querySelectorAll('.search-highlight');
    highlightedElements.forEach(element => {
        element.classList.remove('search-highlight');
    });
    
    // 移除结果计数显示
    const counter = document.querySelector('.search-counter');
    if (counter) counter.remove();
}

// 清除搜索
function clearSearch() {
    searchInput.value = '';
    clearSearchHighlight();
    searchResults = [];
    currentSearchIndex = -1;
    clearSearchBtn.style.display = 'none';
}

// 初始化Split.js (只保留一个实例)
const splitInstance = Split(['.center-panel', '.right-panel'], {
    sizes: [66.67, 33.33],
    minSize: [300, 250],
    gutterSize: 4,
    snapOffset: 0,
    dragInterval: 1,
    direction: 'horizontal',
    cursor: 'col-resize',
    onDrag: function() {
        // 拖动时添加过渡效果
        const gutters = document.querySelectorAll('.gutter');
        if (gutters.length > 1) {
            console.warn('检测到多个分隔条，可能存在重复初始化');
        }
        gutters.forEach(gutter => {
            gutter.style.transition = 'none';
        });
    },
    onDragEnd: function() {
        // 拖动结束后恢复过渡效果
        const gutters = document.querySelectorAll('.gutter');
        gutters.forEach(gutter => {
            gutter.style.transition = 'all 0.3s ease';
        });
    }
});

// 标准化文本函数，移除所有空白字符
function normalizeText(text) {
    return (text || '').replace(/\s+/g, '');
}

// 查找包含特定文本的元素
function findElementsContainingText(text) {
    if (!text) return [];

    const tempDiv = document.createElement('div');
    tempDiv.innerHTML = text;
    const decodedText = tempDiv.textContent || tempDiv.innerText;
    
    const normalizedSearchText = normalizeText(decodedText);
    if (!normalizedSearchText) return [];

    const allParagraphs = Array.from(docxContainer.querySelectorAll('p'));
    if (allParagraphs.length === 0) return [];

    // Strategy 1: Simple search within single paragraphs
    const singlePMatches = allParagraphs.filter(p => normalizeText(p.textContent).includes(normalizedSearchText));
    if (singlePMatches.length > 0) {
        return singlePMatches;
    }

    // Strategy 2: Cross-paragraph search
    let fullText = '';
    const chunks = [];
    allParagraphs.forEach(p => {
        const pText = normalizeText(p.textContent); // Already stripped
        const start = fullText.length;
        fullText += pText; // Concatenate without spaces
        const end = fullText.length;
        chunks.push({ element: p, start, end });
    });

    const matchIndex = fullText.indexOf(normalizedSearchText);
    if (matchIndex !== -1) {
        const matchEnd = matchIndex + normalizedSearchText.length;
        const matchedElements = chunks
            .filter(chunk => chunk.start < matchEnd && chunk.end > matchIndex)
            .map(chunk => chunk.element);
        
        if (matchedElements.length > 0) {
            return matchedElements;
        }
    }

    return []; // No matches found
}

// 添加窗口大小变化时的响应式处理
window.addEventListener('resize', () => {
    if (window.innerWidth < 768) {
        splitInstance.collapse(1);
    } else {
        splitInstance.setSizes([66.67, 33.33]);
    }
});

// 添加键盘事件监听器
document.addEventListener('keydown', function(e) {
    // Ctrl+F 或 Cmd+F 打开搜索
    if ((e.ctrlKey || e.metaKey) && e.key === 'f') {
        e.preventDefault();
        searchInput.focus();
    }
    
    // ESC 清除搜索
    if (e.key === 'Escape') {
        clearSearch();
        searchInput.blur();
    }
    
    // Enter 键执行搜索（如果搜索框有焦点）
    if (e.key === 'Enter' && document.activeElement === searchInput) {
        performSearch();
    }
    
    // F3 或 Ctrl+G 导航到下一个搜索结果
    if ((e.key === 'F3' || (e.ctrlKey && e.key === 'g')) && searchResults.length > 0) {
        e.preventDefault();
        navigateSearchResults('next');
    }
    
    // Shift+F3 或 Ctrl+Shift+G 导航到上一个搜索结果
    if (((e.shiftKey && e.key === 'F3') || (e.ctrlKey && e.shiftKey && e.key === 'g')) && searchResults.length > 0) {
        e.preventDefault();
        navigateSearchResults('prev');
    }
});

// 添加搜索结果导航功能
function navigateSearchResults(direction) {
    if (searchResults.length === 0) return;
    
    // 移除当前高亮
    if (currentSearchIndex >= 0 && currentSearchIndex < searchResults.length) {
        searchResults[currentSearchIndex].classList.remove('search-highlight');
    }
    
    // 更新索引
    if (direction === 'next') {
        currentSearchIndex = (currentSearchIndex + 1) % searchResults.length;
    } else if (direction === 'prev') {
        currentSearchIndex = (currentSearchIndex - 1 + searchResults.length) % searchResults.length;
    }
    
    // 高亮新结果
    highlightCurrentSearchResult();
}

// --- 历史记录功能实现 ---
const historyBtn = document.getElementById('history-btn');
const historySidebar = document.getElementById('history-sidebar');
const historyOverlay = document.getElementById('history-overlay');
const closeHistoryBtn = document.getElementById('close-history');
const clearHistoryBtn = document.getElementById('clear-history');
const historyList = document.getElementById('history-list');

// 打开历史侧边栏
if (historyBtn) {
    historyBtn.addEventListener('click', async () => {
        await renderHistoryList();
        historySidebar.classList.add('active');
        historyOverlay.style.display = 'block';
    });
}

// 关闭历史侧边栏
function closeHistory() {
    historySidebar.classList.remove('active');
    historyOverlay.style.display = 'none';
}

if (closeHistoryBtn) closeHistoryBtn.addEventListener('click', closeHistory);
if (historyOverlay) historyOverlay.addEventListener('click', closeHistory);

// 渲染历史记录列表
async function renderHistoryList() {
    if (!window.DbStore || !historyList) return;
    
    const sessions = await window.DbStore.getAllSessions();
    historyList.innerHTML = '';
    
    if (sessions.length === 0) {
        historyList.innerHTML = `
            <div class="empty-history">
                <i class="fas fa-folder-open"></i>
                <p>暂无历史记录</p>
            </div>
        `;
        return;
    }
    
    sessions.forEach(session => {
        const item = document.createElement('div');
        item.className = 'history-item';
        if (currentFileMD5 === session.md5) item.classList.add('active');
        
        const date = new Date(session.timestamp).toLocaleString();
        const typeIcon = session.isPdf ? 'fa-file-pdf' : 'fa-file-word';
        const typeColor = session.isPdf ? '#dc3545' : '#4361ee';
        
        item.innerHTML = `
            <div class="item-name" title="${session.fileName}">
                <i class="fas ${typeIcon}" style="color: ${typeColor}"></i> ${session.fileName}
            </div>
            <div class="item-meta">
                <span>${date}</span>
            </div>
            <div class="delete-item" data-md5="${session.md5}" title="删除此记录">
                <i class="fas fa-trash-alt"></i>
            </div>
        `;
        
        // 点击加载
        item.addEventListener('click', (e) => {
            if (e.target.closest('.delete-item')) return;
            loadSessionFromHistory(session);
            closeHistory();
        });
        
        // 删除记录
        const deleteBtn = item.querySelector('.delete-item');
        deleteBtn.addEventListener('click', async (e) => {
            e.stopPropagation();
            if (confirm(`确定要删除“${session.fileName}”的审查记录吗？`)) {
                await window.DbStore.deleteSession(session.md5);
                await renderHistoryList();
            }
        });
        
        historyList.appendChild(item);
    });
}

// 从历史记录加载会话
async function loadSessionFromHistory(session) {
    if (!docxContainer) return;
    log('[App] 从历史加载记录:', session.fileName);
    
    // 更新状态
    currentFileMD5 = session.md5;
    currentUploadedFile = session.fileBlob;
    window.isCurrentFilePdf = session.isPdf;
    currentFilename.textContent = session.fileName;
    auditBtn.disabled = false;
    
    // 更新按钮状态
    updateButtonStates(window.isCurrentFilePdf);
    
    // 渲染预览
    docxContainer.innerHTML = '';
    if (window.isCurrentFilePdf) {
        docxContainer.innerHTML = '<div style="padding: 40px 20px; text-align: center; color: #6c757d;"><i class="fas fa-file-pdf" style="font-size: 48px; color: #dc3545; margin-bottom: 15px;"></i><h3>PDF文档已恢复就绪</h3><p>已从本地历史加载了该文件的审查记录。</p></div>';
    } else {
        try {
            await docx.renderAsync(session.fileBlob, docxContainer);
        } catch (e) {
            console.error('加载文档预览失败:', e);
            docxContainer.innerHTML = '<p class="text-danger">文档预览加载失败</p>';
        }
    }
    
    // 显示结果
    displayAuditResult(session.auditResult);
}

// 清空所有历史
if (clearHistoryBtn) {
    clearHistoryBtn.addEventListener('click', async () => {
        if (confirm('确定要清空所有历史记录吗？此操作不可撤销。')) {
            await window.DbStore.clearAll();
            await renderHistoryList();
        }
    });
}

// 测试按钮存在时，解睢事件监听器（现已移除）