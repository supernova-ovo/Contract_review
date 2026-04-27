/**
 * 文件条款定位器类
 * 用于在文件文档中定位和高亮显示特定条款
 */

class ContractLocator {
    /**
     * 构造函数
     * @param {HTMLElement} docContainer - 文档容器元素
     */
    constructor(docContainer) {
        this.docContainer = docContainer;
        // 存储当前定位状态
        this.currentLocations = {}; // 格式: { clauseText: { elements: [...], currentIndex: 0 } }
        this.init();
    }

    /**
     * 初始化定位器
     */
    init() {
        // 添加定位功能的CSS样式
        this.addStyles();
    }

    /**
     * 添加必要的CSS样式
     */
    addStyles() {
        // 检查样式是否已存在
        if (document.getElementById('contract-locator-styles')) {
            return;
        }

        const style = document.createElement('style');
        style.id = 'contract-locator-styles';
        style.textContent = `
            .clause-highlight {
                background-color: rgba(255, 235, 59, 0.5) !important;
                padding: 2px 4px;
                border-radius: 3px;
                box-shadow: none;
            }
            
            .search-highlight {
                background-color: rgba(255, 152, 0, 0.6) !important;
                padding: 2px 4px;
                border-radius: 3px;
                box-shadow: none;
            }
            
            @keyframes highlightAnimation {
                50% { background-color: rgba(255, 193, 7, 0.5); }
            }
            
            .highlight-animation {
                animation: highlightAnimation 0.8s ease-in-out 2;
            }
            
            .locate-link {
                cursor: pointer;
                color: #0d6efd;
                text-decoration: none;
                font-weight: 500;
                display: inline-flex;
                align-items: center;
                gap: 5px;
                margin-right: 10px;
                transition: all 0.2s ease;
            }
            
            .locate-link:hover {
                color: #212529;
                text-decoration: underline;
                transform: none;
            }
        `;
        document.head.appendChild(style);
    }

    /**
     * 在文档中定位条款
     * @param {string} clauseText - 要定位的条款文本
     */
    locateClause(clauseText) {
        if (window.isCurrentFilePdf) {
            this.showAlert('由于 PDF 无法预览，暂不支持页面内部点击定位原文。请直接对照源文件查阅该项问题。');
            return;
        }
        try {
            // 移除之前的高亮
            this.removeHighlights();
            
            if (!clauseText || !this.docContainer) {
                console.warn('未找到有效的条款内容或文档容器');
                this.showAlert('未找到有效的条款内容');
                return;
            }
            
            // 查找包含特定文本的元素
            let elements = this.findElementsContainingText(clauseText);
            const originalText = clauseText.trim();

            // Fallback 1: Try with the first paragraph (split by newline)
            if (elements.length === 0) {
                const firstSegment = originalText.split(/[\n\r]+/)[0].trim();
                if (firstSegment && firstSegment !== originalText) {
                    log("Fallback 1 (Paragraph):", firstSegment);
                    elements = this.findElementsContainingText(firstSegment);
                }
            }

            // Fallback 2: Try with the first sentence (split by period)
            if (elements.length === 0) {
                const firstSegment = originalText.split(/[。.．]+/)[0].trim();
                if (firstSegment && firstSegment !== originalText) {
                    log("Fallback 2 (Sentence):", firstSegment);
                    elements = this.findElementsContainingText(firstSegment);
                }
            }

            // Fallback 3: Try with the first clause (split by comma)
            if (elements.length === 0) {
                const firstSegment = originalText.split(/[，,]+/)[0].trim();
                if (firstSegment && firstSegment !== originalText) {
                    log("Fallback 3 (Clause):", firstSegment);
                    elements = this.findElementsContainingText(firstSegment);
                }
            }

            if (elements.length > 0) {
                // 获取或初始化该条款的定位状态
                if (!this.currentLocations[clauseText]) {
                    this.currentLocations[clauseText] = {
                        elements: elements,
                        currentIndex: 0
                    };
                } else {
                    // 如果之前有定位过这个条款，切换到下一个
                    this.currentLocations[clauseText].currentIndex++;
                    if (this.currentLocations[clauseText].currentIndex >= elements.length) {
                        this.currentLocations[clauseText].currentIndex = 0;
                    }
                    // 更新元素列表（以防文档内容改变）
                    this.currentLocations[clauseText].elements = elements;
                }
                
                const state = this.currentLocations[clauseText];
                const currentIndex = state.currentIndex;
                const currentElement = state.elements[currentIndex];
                
                // 高亮显示当前匹配的元素
                currentElement.classList.add('clause-highlight');
                
                // 滚动到当前匹配的元素
                currentElement.scrollIntoView({ behavior: 'smooth', block: 'center' });
                
                // 添加动画效果以吸引注意
                currentElement.classList.add('highlight-animation');
                setTimeout(() => {
                    currentElement.classList.remove('highlight-animation');
                }, 2000);

                // 显示进度提示（如果有多个匹配）
                if (elements.length > 1) {
                    this.showAlert(`已定位到第 ${currentIndex + 1} / ${elements.length} 个匹配位置，再次点击跳转到下一个`);
                } else {
                    log('成功定位到条款');
                }
            } else {
                console.warn('未在文档中找到该条款内容');
                // 将原条款放到文档查找框中
                this.setSearchBoxValue(clauseText);
                // 提示用户手动调整后再查找
                this.showAlert('未在文档中找到该条款内容，已将内容填入搜索框，请尝试手动搜索。');
            }
        } catch (error) {
            console.error('定位条款时发生错误:', error);
            this.showAlert('定位失败：' + error.message);
        }
    }

    /**
     * 查找包含特定文本的元素
     * @param {string} text - 要查找的文本
     * @returns {Array} 包含匹配元素的数组
     */
    findElementsContainingText(text) {
        if (!text) return [];

        const tempDiv = document.createElement('div');
        tempDiv.innerHTML = text;
        const decodedText = tempDiv.textContent || tempDiv.innerText;
        
        const normalizedSearchText = this.normalizeText(decodedText);
        if (!normalizedSearchText) return [];

        const allParagraphs = Array.from(this.docContainer.querySelectorAll('p'));
        if (allParagraphs.length === 0) return [];

        // Strategy 1: Simple search within single paragraphs
        const singlePMatches = allParagraphs.filter(p => this.normalizeText(p.textContent).includes(normalizedSearchText));
        if (singlePMatches.length > 0) {
            return singlePMatches;
        }

        // Strategy 2: Cross-paragraph search
        let fullText = '';
        const chunks = [];
        allParagraphs.forEach(p => {
            const pText = this.normalizeText(p.textContent); // Already stripped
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

    /**
     * 标准化文本函数，移除所有空白字符
     * @param {string} text - 要标准化的文本
     * @returns {string} 标准化后的文本
     */
    normalizeText(text) {
        return (text || '').replace(/\s+/g, '');
    }

    /**
     * 高亮显示元素
     * @param {Array} elements - 要高亮的元素数组
     */
    highlightElements(elements) {
        elements.forEach(element => {
            element.classList.add('clause-highlight');
        });
    }

    /**
     * 移除高亮
     */
    removeHighlights() {
        const highlightedElements = this.docContainer.querySelectorAll('.clause-highlight, .search-highlight');
        highlightedElements.forEach(element => {
            element.classList.remove('clause-highlight');
            element.classList.remove('search-highlight');
        });
    }

    /**
     * 显示警告信息
     * @param {string} message - 要显示的消息
     */
    showAlert(message) {
        // 创建警告框元素
        const alertBox = document.createElement('div');
        alertBox.className = 'contract-locator-alert';
        alertBox.textContent = message;
        alertBox.style.cssText = `
            position: fixed;
            top: 20px;
            right: 20px;
            background-color: #f8d7da;
            color: #721c24;
            border: 1px solid #f5c6cb;
            border-radius: 6px;
            padding: 10px 15px;
            z-index: 10000;
            box-shadow: 0 4px 6px rgba(0,0,0,0.1);
            font-size: 14px;
            max-width: 300px;
        `;

        // 添加到页面
        document.body.appendChild(alertBox);

        // 3秒后自动移除
        setTimeout(() => {
            if (alertBox.parentNode) {
                alertBox.parentNode.removeChild(alertBox);
            }
        }, 3000);
    }

    /**
     * 设置搜索框的值
     * @param {string} value - 要设置的值
     */
    setSearchBoxValue(value) {
        const searchInput = document.getElementById('search-input');
        if (searchInput) {
            // 清理HTML标签
            const tempDiv = document.createElement('div');
            tempDiv.innerHTML = value;
            const plainText = tempDiv.textContent || tempDiv.innerText || '';
            
            searchInput.value = plainText;
            searchInput.focus();
        }
    }

    /**
     * 添加定位链接的事件监听器
     * @param {string} selector - 定位链接的选择器
     */
    addLocateEventListener(selector = '.locate-link') {
        document.querySelectorAll(selector).forEach(link => {
            link.addEventListener('click', (e) => {
                e.preventDefault();
                const clauseText = link.getAttribute('data-clause');
                this.locateClause(clauseText);
            });
        });
    }

    /**
     * 添加插入调整链接的事件监听器
     * @param {string} selector - 插入调整链接的选择器
     */
    addInsertEventListener(selector = '.insert-link') {
        document.querySelectorAll(selector).forEach(link => {
            link.addEventListener('click', (e) => {
                e.preventDefault();
                const originalClause = link.getAttribute('data-original');
                const revisedClause = link.getAttribute('data-revised');
                this.insertRevisedClause(originalClause, revisedClause);
            });
        });
    }

    /**
     * 插入修订条款
     * @param {string} originalClause - 原始条款
     * @param {string} revisedClause - 修订后的条款
     */
    insertRevisedClause(originalClause, revisedClause) {
        if (window.isCurrentFilePdf) {
            this.showAlert('PDF 文档暂不支持插入修订条款功能。');
            return;
        }
        // 首先定位原文
        this.locateClause(originalClause);
        
        // 显示确认对话框
        const confirmed = confirm('是否将修订后的条款插入到文档中？\n\n修订后条款:\n' + revisedClause);
        if (confirmed) {
            // 查找并替换文档中的原始条款
            const elements = this.findElementsContainingText(originalClause);
            if (elements.length > 0) {
                // 替换第一个匹配元素的内容
                const originalElement = elements[0];
                // 创建新的元素来显示修订后的条款
                const newElement = document.createElement('p');
                newElement.innerHTML = revisedClause;
                newElement.style.backgroundColor = '#e8f5e9'; // 浅绿色背景表示已修改
                newElement.style.borderLeft = '3px solid #4caf50'; // 左侧绿色边框
                newElement.style.padding = '10px';
                newElement.style.margin = '10px 0';
                
                // 在原始元素后插入新元素
                originalElement.parentNode.insertBefore(newElement, originalElement.nextSibling);
                
                // 给原始元素添加删除线效果
                originalElement.style.textDecoration = 'line-through';
                originalElement.style.opacity = '0.6';
                
                this.showAlert('修订后的条款已插入到文档中');
            } else {
                // 如果找不到原始条款，添加到文档末尾
                const newElement = document.createElement('p');
                newElement.innerHTML = '<strong>修订条款：</strong>' + revisedClause;
                newElement.style.backgroundColor = '#fff3e0'; // 浅橙色背景表示新增
                newElement.style.borderLeft = '3px solid #ff9800'; // 左侧橙色边框
                newElement.style.padding = '10px';
                newElement.style.margin = '10px 0';
                
                // 添加到文档末尾
                this.docContainer.appendChild(newElement);
                
                this.showAlert('未找到原始条款，修订内容已添加到文档末尾');
            }
            
            // 触发自定义事件，允许其他代码监听此事件
            const event = new CustomEvent('clauseInserted', {
                detail: {
                    originalClause: originalClause,
                    revisedClause: revisedClause
                }
            });
            document.dispatchEvent(event);
        }
    }

    /**
     * 获取文档的完整HTML内容
     * @returns {string} 文档的HTML内容
     */
    getDocumentHTML() {
        if (!this.docContainer) {
            return '';
        }
        
        // 克隆文档容器以避免修改原始内容
        const clonedContainer = this.docContainer.cloneNode(true);
        
        // 移除高亮效果（如果有的话）
        const highlightedElements = clonedContainer.querySelectorAll('.clause-highlight, .search-highlight');
        highlightedElements.forEach(element => {
            element.classList.remove('clause-highlight', 'search-highlight');
            // 移除内联样式
            element.style.backgroundColor = '';
            element.style.padding = '';
            element.style.borderRadius = '';
            element.style.boxShadow = '';
        });
        
        // 移除搜索计数器（如果存在）
        const searchCounter = clonedContainer.querySelector('.search-counter');
        if (searchCounter) {
            searchCounter.remove();
        }
        
        // 移除可能存在的警告框
        const alertBoxes = clonedContainer.querySelectorAll('.contract-locator-alert');
        alertBoxes.forEach(box => box.remove());
        
        // 清理可能存在的内联样式，防止样式污染
        const allElements = clonedContainer.querySelectorAll('*');
        allElements.forEach(element => {
            // 移除定位和搜索相关的内联样式
            if (element.style.backgroundColor && 
                (element.style.backgroundColor.includes('rgba(255, 235, 59') || 
                 element.style.backgroundColor.includes('rgba(255, 152, 0') ||
                 element.style.backgroundColor.includes('yellow') ||
                 element.style.backgroundColor.includes('#'))) {
                element.style.backgroundColor = '';
            }
            
            if (element.style.padding && 
                (element.style.padding.includes('2px') || element.style.padding.includes('4px'))) {
                element.style.padding = '';
            }
            
            if (element.style.borderRadius && element.style.borderRadius.includes('3px')) {
                element.style.borderRadius = '';
            }
            
            if (element.style.boxShadow && element.style.boxShadow.includes('none')) {
                element.style.boxShadow = '';
            }
            
            // 移除动画相关的类
            if (element.classList.contains('highlight-animation')) {
                element.classList.remove('highlight-animation');
            }
            
            // 清除所有可能影响导出的背景样式
            element.style.background = '';
            element.style.backgroundImage = '';
            element.style.backgroundRepeat = '';
            element.style.backgroundPosition = '';
            element.style.backgroundSize = '';
            element.style.boxShadow = '';
            element.style.textShadow = '';
        });
        
        // 获取清理后的内容
        let content = clonedContainer.innerHTML;
        
        // 移除可能存在的空的style属性
        content = content.replace(/ style=""/g, '');
        content = content.replace(/ style=" "/g, '');
        
        return content;
    }
}

// 导出类（如果在模块环境中）
if (typeof module !== 'undefined' && module.exports) {
    module.exports = ContractLocator;
}