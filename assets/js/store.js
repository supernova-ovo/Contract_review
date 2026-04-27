/**
 * IndexedDB 存储适配器
 * 负责保存和读取当前的查验工作流会话
 */

/**
 * 调试日志输出 (使用全局 log 函数，如果不存在则回退)
 */
function localLog(...args) {
    if (window.log) {
        window.log(...args);
    } else {
        // 只有在 DEBUG 模式下且全局 log 不存在时才输出
        if (window.DEBUG) console.log(...args);
    }
}

const DB_NAME = 'AuditSystemDB_v2'; // 更改名称以强制重新初始化，解决版本迁移可能的故障
const DB_VERSION = 1;
const STORE_NAME = 'currentSession';

class StoreAdapter {
    constructor() {
        this.db = null;
    }

    /**
     * 连接初始化数据库
     */
    async initDB() {
        return new Promise((resolve, reject) => {
            const request = indexedDB.open(DB_NAME, DB_VERSION);

            request.onerror = (event) => {
                console.error("IndexedDB error:", event.target.errorCode);
                reject(event.target.error);
            };

            request.onsuccess = (event) => {
                this.db = event.target.result;
                resolve(this.db);
            };

            request.onupgradeneeded = (event) => {
                const db = event.target.result;
                if (!db.objectStoreNames.contains(STORE_NAME)) {
                    db.createObjectStore(STORE_NAME, { keyPath: 'md5' });
                }
            };
        });
    }

    /**
     * 保存当前会话状态（支持多条历史记录）
     */
    async saveSession(fileName, fileBlob, auditResult, isPdf, md5) {
        if (!this.db) {
            await this.initDB();
        }

        // 如果没有提供 MD5，则无法作为唯一标识存储
        if (!md5) {
            console.warn('[Store] 缺少 MD5，跳过持久化存储');
            return false;
        }

        return new Promise((resolve, reject) => {
            const transaction = this.db.transaction([STORE_NAME], 'readwrite');
            const store = transaction.objectStore(STORE_NAME);

            const sessionData = {
                md5: md5, // 使用 MD5 作为主键
                fileName: fileName,
                fileBlob: fileBlob,
                auditResult: auditResult,
                isPdf: isPdf,
                timestamp: new Date().getTime()
            };

            const request = store.put(sessionData);

            request.onsuccess = () => {
                console.info('[Store] 审查记录已成功保存到本地:', fileName);
                resolve(true);
            };
            request.onerror = (e) => reject(e);
        });
    }

    /**
     * 根据 MD5 获取保存的会话
     */
    async getSession(md5) {
        if (!this.db) {
            await this.initDB();
        }

        return new Promise((resolve, reject) => {
            const transaction = this.db.transaction([STORE_NAME], 'readonly');
            const store = transaction.objectStore(STORE_NAME);
            const request = store.get(md5);

            request.onsuccess = () => resolve(request.result || null);
            request.onerror = (e) => reject(e);
        });
    }

    /**
     * 获取所有历史记录，按时间倒序排列
     */
    async getAllSessions() {
        if (!this.db) {
            await this.initDB();
        }

        return new Promise((resolve, reject) => {
            const transaction = this.db.transaction([STORE_NAME], 'readonly');
            const store = transaction.objectStore(STORE_NAME);
            const request = store.getAll();

            request.onsuccess = () => {
                const results = request.result || [];
                // 按时间戳倒序排列（最新的在前）
                results.sort((a, b) => b.timestamp - a.timestamp);
                resolve(results);
            };
            request.onerror = (e) => reject(e);
        });
    }

    /**
     * 加载最近一次保存的会话状态（用于页面刷新恢复）
     */
    async loadLatestSession() {
        const all = await this.getAllSessions();
        return all.length > 0 ? all[0] : null;
    }

    /**
     * 加载当前保存的会话状态（保留此方法名以兼容旧代码，内部改为调用 loadLatestSession）
     */
    async loadSession() {
        return await this.loadLatestSession();
    }

    /**
     * 删除指定记录
     */
    async deleteSession(md5) {
        if (!this.db) {
            await this.initDB();
        }

        return new Promise((resolve, reject) => {
            const transaction = this.db.transaction([STORE_NAME], 'readwrite');
            const store = transaction.objectStore(STORE_NAME);
            const request = store.delete(md5);

            request.onsuccess = () => resolve(true);
            request.onerror = (e) => reject(e);
        });
    }

    /**
     * 清空所有历史记录
     */
    async clearAll() {
        if (!this.db) {
            await this.initDB();
        }

        return new Promise((resolve, reject) => {
            const transaction = this.db.transaction([STORE_NAME], 'readwrite');
            const store = transaction.objectStore(STORE_NAME);
            const request = store.clear();

            request.onsuccess = () => resolve(true);
            request.onerror = (e) => reject(e);
        });
    }
}

// 暴露出全局实例
window.DbStore = new StoreAdapter();
