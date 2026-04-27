/**
 * Dify 代理服务
 * 
 * 通过代理服务器调用 Dify API，支持多应用ID动态切换
 * 代理服务器地址: window.CONFIG.DIFY_PROXY_URL
 */

// 配置
let currentUserID = '';
let currentAppId = '';

// 从 index.html 的 window.CONFIG 读取后台代理服务地址
const DIFY_PROXY_URL = window.CONFIG?.DIFY_PROXY_URL || '/jetopcms/KS/DifyWorkflowHandler.ashx';
const DEFAULT_TIMEOUT = window.CONFIG?.REQUEST_TIMEOUT || 30000;

/**
 * 设置当前用户ID
 * @param {string} userID 用户唯一标识符
 */
function setCurrentUserID(userID) {
    currentUserID = userID;
    log('[DifyProxyService] 用户ID已设置:', currentUserID);
}

/**
 * 设置当前应用ID
 * @param {string} appId Dify应用唯一标识符
 */
function setCurrentAppId(appId) {
    currentAppId = appId;
    log('[DifyProxyService] 应用ID已设置:', currentAppId);
}

/**
 * 获取应用参数（包括开场白、建议问题等）
 * @param {string} overrideAppId 可选的应用ID覆盖
 * @returns {Promise<Object>} 应用配置
 */
async function getAppParameters(overrideAppId) {
    const appId = overrideAppId || currentAppId;
    if (!appId) {
        throw new Error('应用ID未设置');
    }

    const requestBody = {
        workflow_id: appId,
        endpoint: '/parameters',
        http_method: 'GET'
    };

    try {
        const response = await fetchWithTimeout(DIFY_PROXY_URL, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify(requestBody)
        });

        const data = await response.json();
        log('[DifyProxyService] 应用参数获取成功', data);
        return data.data || data;
    } catch (error) {
        console.error('[DifyProxyService] 获取应用参数失败:', error);
        throw error;
    }
}

/**
 * 获取会话列表
 * @param {string} lastId 分页用的最后一个ID
 * @param {number} limit 返回数量限制
 * @param {string} overrideAppId 可选的应用ID覆盖
 * @returns {Promise<Object>} { data: [], has_more: boolean }
 */
async function fetchConversations(lastId, limit = 20, overrideAppId) {
    const appId = overrideAppId || currentAppId;
    const userId = currentUserID;
    
    if (!appId) {
        throw new Error('应用ID未设置');
    }
    if (!userId) {
        throw new Error('用户ID未设置');
    }

    let endpoint = `/conversations?user=${userId}&limit=${limit}`;
    if (lastId) {
        endpoint += `&last_id=${lastId}`;
    }

    const requestBody = {
        workflow_id: appId,
        endpoint: endpoint,
        http_method: 'GET'
    };

    try {
        const response = await fetchWithTimeout(DIFY_PROXY_URL, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify(requestBody)
        });

        const data = await response.json();
        log('[DifyProxyService] 会话列表获取成功', data);
        return data.data || data;
    } catch (error) {
        console.error('[DifyProxyService] 获取会话列表失败:', error);
        throw error;
    }
}

/**
 * 获取会话的历史消息
 * @param {string} conversationId 会话ID
 * @param {string} overrideAppId 可选的应用ID覆盖
 * @returns {Promise<Object>} { data: [] }
 */
async function fetchConversationMessages(conversationId, overrideAppId) {
    const appId = overrideAppId || currentAppId;
    const userId = currentUserID;
    
    if (!appId) {
        throw new Error('应用ID未设置');
    }
    if (!userId) {
        throw new Error('用户ID未设置');
    }

    const endpoint = `/conversations/${conversationId}/messages?user=${userId}`;

    const requestBody = {
        workflow_id: appId,
        endpoint: endpoint,
        http_method: 'GET'
    };

    try {
        const response = await fetchWithTimeout(DIFY_PROXY_URL, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify(requestBody)
        });

        const data = await response.json();
        log('[DifyProxyService] 历史消息获取成功', data);
        return data.data || data;
    } catch (error) {
        console.error('[DifyProxyService] 获取历史消息失败:', error);
        throw error;
    }
}

/**
 * 发送消息给Dify
 * @param {string} query 用户问题
 * @param {Object} inputs 输入参数
 * @param {string|null} conversationId 会话ID，新建对话时为null
 * @param {File[]} files 文件数组
 * @param {AbortSignal} signal 中止信号
 * @param {Function} onChunk 流式数据回调 (chunk, conversationId, thinkingProcess)
 * @param {Function} onCompleted 完成回调 (conversationId, retrieverResources)
 * @param {Function} onError 错误回调 (error)
 * @param {string} overrideAppId 可选的应用ID覆盖
 */
async function sendDifyMessage(
    query,
    inputs = {},
    conversationId = null,
    files = [],
    signal = null,
    onChunk = null,
    onCompleted = null,
    onError = null,
    overrideAppId = undefined
) {
    const appId = overrideAppId || currentAppId;
    const userId = currentUserID;
    
    if (!appId) {
        const error = new Error('应用ID未设置');
        onError?.(error);
        throw error;
    }
    if (!userId) {
        const error = new Error('用户ID未设置');
        onError?.(error);
        throw error;
    }

    try {
        // 构建请求体
        const requestBody = {
            workflow_id: appId,
            endpoint: '/chat-messages',
            http_method: 'POST',
            query: query,
            inputs: inputs,
            response_mode: 'streaming',
            user: userId,
            stream: true
        };

        if (conversationId) {
            requestBody.conversation_id = conversationId;
        }

        log('[DifyProxyService] 发送消息:', { query, inputs, conversationId });

        const response = await fetchWithTimeout(DIFY_PROXY_URL, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify(requestBody),
            signal: signal
        });

        if (!response.ok) {
            throw new Error(`HTTP ${response.status}: ${response.statusText}`);
        }

        // 处理流式响应
        const reader = response.body.getReader();
        const decoder = new TextDecoder();
        let currentConversationId = conversationId;
        let thinkingProcess = '';
        let buffer = '';

        while (true) {
            const { done, value } = await reader.read();
            
            if (done) {
                break;
            }

            buffer += decoder.decode(value, { stream: true });
            const lines = buffer.split('\n');
            
            // 保留最后一个不完整的行
            buffer = lines.pop() || '';

            for (const line of lines) {
                if (!line.trim()) continue;

                // 处理Server-Sent Events格式
                if (line.startsWith('data: ')) {
                    const jsonStr = line.slice(6);
                    try {
                            const json = JSON.parse(jsonStr);
                            log('[DifyProxyService] 流事件:', json.event);

                        // 获取会话ID
                        if (json.conversation_id && !currentConversationId) {
                            currentConversationId = json.conversation_id;
                        }

                        // 处理不同的事件类型
                        switch (json.event) {
                            case 'agent_thought':
                                // 模型思考过程
                                if (json.data?.thought) {
                                    thinkingProcess = json.data.thought;
                                }
                                break;

                            case 'message':
                                // 完整消息响应
                                if (json.data?.content) {
                                    onChunk?.(json.data.content, currentConversationId, thinkingProcess);
                                }
                                break;

                            case 'message_end':
                                // 消息结束
                                if (json.data?.retriever_resources) {
                                    onCompleted?.(currentConversationId, json.data.retriever_resources);
                                } else {
                                    onCompleted?.(currentConversationId);
                                }
                                break;

                            case 'text_chunk':
                                // 文本块（流式）
                                if (json.data?.text) {
                                    onChunk?.(json.data.text, currentConversationId, thinkingProcess);
                                }
                                break;

                            case 'workflow_finished':
                                // 工作流完成
                                onCompleted?.(currentConversationId);
                                break;

                            case 'error':
                                // 错误事件
                                throw new Error(json.data?.description || '流式处理出错');
                        }
                    } catch (e) {
                        console.error('[DifyProxyService] JSON解析失败:', e, '行内容:', jsonStr);
                    }
                }
            }
        }

        // 处理最后的缓冲区
        if (buffer.trim().startsWith('data: ')) {
            const jsonStr = buffer.slice(6);
            try {
                const json = JSON.parse(jsonStr);
                if (json.event === 'message_end' || json.event === 'workflow_finished') {
                    onCompleted?.(currentConversationId);
                }
            } catch (e) {
                console.error('[DifyProxyService] 最后缓冲区JSON解析失败:', e);
            }
        }
    } catch (error) {
        if (error.name === 'AbortError') {
            log('[DifyProxyService] 用户中止了请求');
        } else {
            console.error('[DifyProxyService] 发送消息失败:', error);
            onError?.(error);
        }
        throw error;
    }
}

/**
 * 停止消息生成
 * @param {string} taskId 任务ID
 * @param {string} userId 用户ID
 * @param {string} overrideAppId 可选的应用ID覆盖
 */
async function stopDifyMessage(taskId, userId, overrideAppId) {
    const appId = overrideAppId || currentAppId;
    
    if (!appId) {
        throw new Error('应用ID未设置');
    }

    const endpoint = `/chat-messages/${taskId}/stop?user=${userId}`;

    const requestBody = {
        workflow_id: appId,
        endpoint: endpoint,
        http_method: 'POST'
    };

    try {
        const response = await fetchWithTimeout(DIFY_PROXY_URL, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify(requestBody)
        });

        const data = await response.json();
        log('[DifyProxyService] 消息已停止', data);
        return data;
    } catch (error) {
        console.error('[DifyProxyService] 停止消息失败:', error);
        throw error;
    }
}

/**
 * 删除会话
 * @param {string} conversationId 会话ID
 * @param {string} overrideAppId 可选的应用ID覆盖
 */
async function deleteConversation(conversationId, overrideAppId) {
    const appId = overrideAppId || currentAppId;
    const userId = currentUserID;
    
    if (!appId) {
        throw new Error('应用ID未设置');
    }
    if (!userId) {
        throw new Error('用户ID未设置');
    }

    const endpoint = `/conversations/${conversationId}?user=${userId}`;

    const requestBody = {
        workflow_id: appId,
        endpoint: endpoint,
        http_method: 'DELETE'
    };

    try {
        const response = await fetchWithTimeout(DIFY_PROXY_URL, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify(requestBody)
        });

        const data = await response.json();
        log('[DifyProxyService] 会话已删除', data);
        return data;
    } catch (error) {
        console.error('[DifyProxyService] 删除会话失败:', error);
        throw error;
    }
}

/**
 * 上传表单文件
 * @param {File} file 要上传的文件
 * @param {string} overrideAppId 可选的应用ID覆盖
 * @returns {Promise<string>} 文件ID
 */
async function uploadFormFile(file, overrideAppId) {
    const appId = overrideAppId || currentAppId;
    const userId = currentUserID;
    
    if (!appId) {
        throw new Error('应用ID未设置');
    }
    if (!userId) {
        throw new Error('用户ID未设置');
    }

    const formData = new FormData();
    formData.append('file', file);
    formData.append('user', userId);

    // 构建代理请求体
    const requestBody = {
        workflow_id: appId,
        endpoint: '/files/upload',
        http_method: 'POST',
        form_data: true  // 标记为表单数据请求
    };

    try {
        // 注意：代理服务器应该能处理表单数据上传
        // 这里需要将requestBody和formData结合发送
        const response = await fetchWithTimeout(DIFY_PROXY_URL, {
            method: 'POST',
            body: formData  // 直接发送FormData
        });

        const data = await response.json();
        log('[DifyProxyService] 文件上传成功', data);
        return data.id || data.upload_file_id;
    } catch (error) {
        console.error('[DifyProxyService] 文件上传失败:', error);
        throw error;
    }
}

/**
 * 带超时的fetch包装函数
 * @param {string} url 请求URL
 * @param {Object} options 请求选项
 * @param {number} timeout 超时时间（毫秒）
 * @returns {Promise<Response>}
 */
async function fetchWithTimeout(url, options = {}, timeout = DEFAULT_TIMEOUT) {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), timeout);

    try {
        const response = await fetch(url, {
            ...options,
            signal: controller.signal
        });
        return response;
    } catch (error) {
        if (error.name === 'AbortError') {
            throw new Error('请求超时');
        }
        throw error;
    } finally {
        clearTimeout(timeoutId);
    }
}

// 导出所有函数
if (typeof module !== 'undefined' && module.exports) {
    module.exports = {
        setCurrentUserID,
        setCurrentAppId,
        getAppParameters,
        fetchConversations,
        fetchConversationMessages,
        sendDifyMessage,
        stopDifyMessage,
        deleteConversation,
        uploadFormFile
    };
}
