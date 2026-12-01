// 页面就绪：立刻露出内容（无 1.2s 假加载）
window.addEventListener('load', () => {
    if (window.DuckShell) window.DuckShell.hidePageLoader();
    else {
        const pageLoader = document.getElementById('pageLoader');
        if (pageLoader) pageLoader.classList.add('loaded', 'is-hidden');
    }
    document.querySelectorAll('.fade-in-element').forEach((el) => el.classList.add('visible'));
    document.querySelectorAll('.stagger-animation').forEach((c) => c.classList.add('visible'));
    initScrollAnimations();
});

// 滚动动画初始化（IntersectionObserver；旧的 scroll 监听版已合并到这里）
function initScrollAnimations() {
    // 首页元素按位置补动画类
    const animationElements = [
        { selector: '.feature-card:nth-child(1)', animation: 'from-left' },
        { selector: '.feature-card:nth-child(2)', animation: 'fade-in' },
        { selector: '.feature-card:nth-child(3)', animation: 'from-right' },
        { selector: '.upload-area', animation: 'from-bottom' }
    ];
    animationElements.forEach(item => {
        document.querySelectorAll(item.selector).forEach(el => {
            el.classList.add('scroll-animation', item.animation);
        });
    });

    const scrollAnimations = document.querySelectorAll('.scroll-animation:not(.visible)');
    if (scrollAnimations.length === 0) return;

    // 老浏览器无 IO：直接全部显示，不降级成 scroll 监听
    if (!('IntersectionObserver' in window)) {
        scrollAnimations.forEach(el => el.classList.add('visible'));
        return;
    }

    const observer = new IntersectionObserver((entries) => {
        entries.forEach(entry => {
            if (entry.isIntersecting) {
                entry.target.classList.add('visible');
                // 元素显示后，不再观察它
                observer.unobserve(entry.target);
            }
        });
    }, {
        root: null,
        rootMargin: '0px 0px -10% 0px',
        threshold: 0.1
    });

    scrollAnimations.forEach(el => observer.observe(el));
}

// 获取认证头
function getAuthHeader() {
    const token = localStorage.getItem('token');
    return token ? { 'Authorization': `Bearer ${token}` } : {};
}

document.addEventListener('DOMContentLoaded', () => {
    // 检查是否有保存的滚动位置
    const savedScrollPosition = sessionStorage.getItem('scrollPosition');
    if (savedScrollPosition) {
        // 清除保存的滚动位置
        sessionStorage.removeItem('scrollPosition');

        // 延迟一下再滚动，确保页面已完全加载
        setTimeout(() => {
            window.scrollTo({
                top: parseInt(savedScrollPosition),
                behavior: 'auto'
            });
        }, 100);
    }

    // 初始化页面加载动画
    initPageLoader();

    // 初始化主题
    // initTheme();

    // 初始化剪贴板功能
    initClipboard();

    // 初始化上传功能
    initUpload();

    // 初始化图片预览
    initImagePreview();

    // 初始化滚动动画
    initScrollAnimations();

    // 初始化平滑滚动
    initSmoothScroll();

    // 初始化3D卡片效果
    init3DCards();

    // 初始化滚动进度条
    initScrollProgress();

    // 初始化返回顶部按钮
    initBackToTop();

    // 移动端侧栏由 menu-system + shell 负责（不再初始化 legacy mobile-menu）

    // 初始化粘贴上传功能
    initPasteUpload();

    // 移除页面退出动画类
    document.body.classList.remove('page-exit');
});

// 粘贴上传功能
function initPasteUpload() {
    // 添加全局粘贴事件监听
    document.addEventListener('paste', (e) => {
        // 检查是否处于上传区域的激活状态
        const dropArea = document.getElementById('dropArea');
        const resultContainer = document.getElementById('resultContainer');

        if (document.getElementById('uploadModerationDialog')?.open) return;

        // 焦点在输入框/文本域/可编辑元素时不劫持粘贴（让正常文本粘贴生效）
        const t = e.target;
        if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable)) {
            return;
        }

        // 获取剪贴板数据
        if (!e.clipboardData) return;
        const items = e.clipboardData.items || [];
        const files = [];

        // 遍历剪贴板项
        for (let i = 0; i < items.length; i++) {
            if (items[i].type.indexOf('image') !== -1) {
                // 获取剪贴板中的图片文件
                const file = items[i].getAsFile();
                if (file) {
                    // 生成一个合理的文件名，因为粘贴的图片可能没有名称
                    const timestamp = new Date().getTime();
                    const newFile = new File([file], `pasted-image-${timestamp}.${file.type.split('/')[1] || 'png'}`, {
                        type: file.type
                    });
                    files.push(newFile);
                }
            }
        }

        // 如果有图片文件，处理上传
        if (files.length > 0) {
            // 若结果卡片正显示，先复位回上传区，便于直接开始新上传
            if (resultContainer && resultContainer.style.display !== 'none') {
                resultContainer.style.display = 'none';
            }
            if (dropArea) dropArea.style.display = '';

            // 显示上传动画效果
            if (dropArea) {
                dropArea.classList.add('paste-effect');
                setTimeout(() => {
                    dropArea.classList.remove('paste-effect');
                }, 500);
            }

            // 处理图片上传
            if (window.uploadHandlers && window.uploadHandlers.handleFiles) {
                window.uploadHandlers.handleFiles(files);
            } else {
                console.error('上传处理函数未初始化');
                const uploadStatus = document.getElementById('uploadStatus');
                if (uploadStatus) {
                    uploadStatus.textContent = '上传初始化失败，请刷新页面重试';
                    uploadStatus.className = 'upload-status error';
                }
            }

            // 阻止默认粘贴行为
            e.preventDefault();
        }
    });
}

// 平滑滚动初始化
function initSmoothScroll() {
    // 为所有内部锚点链接添加平滑滚动
    document.querySelectorAll('a[href^="#"]').forEach(anchor => {
        anchor.addEventListener('click', function(e) {
            e.preventDefault();

            const targetId = this.getAttribute('href');
            if (targetId === '#') return;

            const targetElement = document.querySelector(targetId);
            if (targetElement) {
                targetElement.scrollIntoView({
                    behavior: 'smooth',
                    block: 'start'
                });
            }
        });
    });

    // 为所有内部页面链接添加平滑跳转
    document.querySelectorAll('a:not([href^="#"]):not([href^="http"])').forEach(link => {
        link.addEventListener('click', function(e) {
            // 排除外部链接和特殊链接
            const href = this.getAttribute('href');
            if (href && !href.startsWith('http') && !href.startsWith('mailto:') && !href.startsWith('tel:')) {
                e.preventDefault();
                smoothPageTransition(href);
            }
        });
    });
}

// 页面加载初始化
function initPageLoader() {
    // 为主要元素添加淡入动画类
    const fadeElements = [
        '.upload-container',
        '.features',
        '.footer'
    ];

    fadeElements.forEach(selector => {
        document.querySelectorAll(selector).forEach(el => {
            el.classList.add('fade-in-element');
        });
    });
}

// 剪贴板功能
function initClipboard() {
    // 图库页（dashboard.html）也加载了本文件，但 .copy-btn 由 dashboard.js 的
    // initImageCardEvents() 统一处理（图标式反馈）。若这里再建一个委托实例，
    // 同一按钮会触发两个 success 回调：本函数用 textContent 还原、dashboard 用
    // innerHTML 还原，后者会被本函数覆盖成纯文字，卡片按钮的 SVG 图标就永久没了。
    if (document.getElementById('imageGrid')) return;

    const clipboard = new ClipboardJS('.copy-btn');

    clipboard.on('success', (e) => {
        const originalText = e.trigger.textContent;
        e.trigger.textContent = '已复制！';
        e.trigger.classList.add('success');

        setTimeout(() => {
            e.trigger.textContent = originalText;
            e.trigger.classList.remove('success');
        }, 2000);

        e.clearSelection();
    });

    clipboard.on('error', (e) => {
        const originalText = e.trigger.textContent;
        e.trigger.textContent = '复制失败';
        e.trigger.classList.add('error');

        setTimeout(() => {
            e.trigger.textContent = originalText;
            e.trigger.classList.remove('error');
        }, 2000);
    });
}

// 刷新并显示每日上传配额
async function refreshQuota() {
    const el = document.getElementById('uploadQuota');
    if (!el) return;

    const token = localStorage.getItem('token');
    if (!token) {
        // 未登录：匿名上传已关闭，提示登录
        el.hidden = false;
        el.style.color = '#f59e0b';
        el.innerHTML = '<i class="ri-information-line"></i> 请先 <a href="/login.html" style="color:inherit;text-decoration:underline;">登录</a> 后上传';
        return;
    }

    try {
        const res = await fetch('/api/auth/quota', { headers: { 'Authorization': `Bearer ${token}` } });
        if (!res.ok) { el.hidden = true; return; }
        const q = await res.json();

        el.hidden = false;
        if (q.unlimited) {
            el.style.color = '';
            el.innerHTML = q.isAdmin
                ? `<i class="ri-vip-crown-line"></i> 管理员：今日已上传 ${q.used} 张（不限量）`
                : `<i class="ri-image-line"></i> 今日已上传 ${q.used} 张（不限量）`;
        } else {
            const noneLeft = q.remaining <= 0;
            el.style.color = noneLeft ? '#ef4444' : '';
            el.innerHTML = `<i class="ri-image-line"></i> 今日已上传 ${q.used} / ${q.limit} 张，剩余 ${q.remaining}${noneLeft ? '（已达上限，请明天再试）' : ''}`;
        }
    } catch (e) {
        el.hidden = true;
    }
}

// 上传功能
function initUpload() {
    // 获取元素
    const dropArea = document.getElementById('dropArea');
    const fileInput = document.getElementById('fileInput');
    const uploadStatus = document.getElementById('uploadStatus');
    const resultContainer = document.getElementById('resultContainer');
    const previewImage = document.getElementById('previewImage');
    const directLink = document.getElementById('directLink');
    const previewLink = document.getElementById('previewLink');
    const htmlCode = document.getElementById('htmlCode');
    const mdCode = document.getElementById('mdCode');
    const uploadAgainBtn = document.getElementById('uploadAgainBtn');

    // 非首页（如 dashboard）没有上传区，直接跳过，避免中断后续初始化
    if (!dropArea || !fileInput) return;

    const showModerationNotice = initUploadModerationDialog();
    const shortLinks = initUploadShortLinks();

    // 点击上传区域触发文件选择
    dropArea.addEventListener('click', (e) => {
        // 防止点击到上传状态区域时触发文件选择
        if (e.target !== uploadStatus && !uploadStatus.contains(e.target)) {
            fileInput.click();
        }
    });

    // 监听拖拽事件
    ['dragenter', 'dragover', 'dragleave', 'drop'].forEach(eventName => {
        dropArea.addEventListener(eventName, preventDefaults, false);
    });

    function preventDefaults(e) {
        e.preventDefault();
        e.stopPropagation();
    }

    // 拖拽效果
    ['dragenter', 'dragover'].forEach(eventName => {
        dropArea.addEventListener(eventName, () => {
            dropArea.classList.add('drag-over');
        }, false);
    });

    ['dragleave', 'drop'].forEach(eventName => {
        dropArea.addEventListener(eventName, () => {
            dropArea.classList.remove('drag-over');
        }, false);
    });

    // 处理文件拖放
    dropArea.addEventListener('drop', (e) => {
        const files = e.dataTransfer.files;
        if (files.length) {
            fileInput.files = files;
            handleFiles(files);
        }
    });

    // 监听文件选择
    fileInput.addEventListener('change', () => {
        if (fileInput.files.length) {
            handleFiles(fileInput.files);
        }
    });

    // 处理多个文件上传
    async function handleFiles(files) {
        if (document.getElementById('uploadModerationDialog')?.open) return;
        // 检查所有文件是否都是图片
        for (let i = 0; i < files.length; i++) {
            if (!files[i].type.match('image.*')) {
                showError('请确保所有上传的文件都是图片！');
                return;
            }

            // 文件大小检查 (限制为10MB)
            if (files[i].size > 10 * 1024 * 1024) {
                showError('每个图片大小不能超过10MB！');
                return;
            }
        }

        // 按系统设置预处理（压缩 / 质量 / 水印 / 去 EXIF）
        let processed = Array.from(files);
        if (window.UserPrefs && typeof window.UserPrefs.processFiles === 'function') {
            try {
                uploadStatus.textContent = '正在按设置处理图片…';
                uploadStatus.className = 'upload-status loading';
                processed = await window.UserPrefs.processFiles(files);
            } catch (e) {
                console.warn('预处理失败，使用原图', e);
                processed = Array.from(files);
            }
        }

        // 计算总文件大小
        let totalSize = 0;
        for (let i = 0; i < processed.length; i++) {
            totalSize += processed[i].size;
        }

        // 创建进度条HTML
        uploadStatus.innerHTML = `
            <div class="upload-progress">
                <span class="loading-text">正在上传${processed.length}张图片</span>
                <div class="progress-container">
                    <div class="progress-bar" id="uploadProgressBar" style="width: 0%"></div>
                </div>
                <span class="progress-text" id="uploadProgressText">0%</span>
            </div>
        `;
        uploadStatus.className = 'upload-status loading';

        // 获取进度条元素
        const progressBar = document.getElementById('uploadProgressBar');
        const progressText = document.getElementById('uploadProgressText');

        // 准备表单数据
        const formData = new FormData();
        for (let i = 0; i < processed.length; i++) {
            formData.append('file', processed[i]);
        }

        // 获取认证头
        const headers = getAuthHeader();

        // 创建 XMLHttpRequest 以便跟踪上传进度
        const xhr = new XMLHttpRequest();

        // 监听上传进度
        xhr.upload.addEventListener('progress', (event) => {
            if (event.lengthComputable) {
                const percentComplete = Math.round((event.loaded / event.total) * 100);
                progressBar.style.width = percentComplete + '%';
                progressText.textContent = percentComplete + '%';
            }
        });

        // 设置请求
        xhr.open('POST', '/upload', true);

        // 添加认证头
        if (headers.Authorization) {
            xhr.setRequestHeader('Authorization', headers.Authorization);
        }

        // 设置响应类型
        xhr.responseType = 'json';

        // 处理请求完成
        xhr.onload = function() {
            const data = xhr.response;
            if (xhr.status === 200) {
                if (data && data.error) {
                    showError(data.error);
                } else {
                    const list = Array.isArray(data) ? data : [];
                    const ok = list.filter((x) => x && x.src);
                    const bad = list.filter((x) => x && (x.error || x.blocked));
                    const unlisted = ok.filter((x) => x.listed === false);
                    if (!ok.length) {
                        showError((bad[0] && bad[0].error) || '上传失败：没有成功的文件');
                    } else {
                        const warnText = unlisted.length
                            ? `（${unlisted.length} 张直链可用，但图库索引写入失败，可能是今日存储写额度用尽）`
                            : (bad.length ? `（${bad.length}张失败）` : '');
                        uploadStatus.innerHTML = `
                        <div class="upload-success">
                            <span class="success-icon">${unlisted.length ? '!' : '✓'}</span>
                            <span class="success-text">上传成功！共${ok.length}张图片${warnText}</span>
                        </div>
                    `;
                        uploadStatus.className = unlisted.length ? 'upload-status error' : 'upload-status success';
                        showResults(ok, processed);
                        if (unlisted.length) {
                            console.warn('部分图片未写入图库索引:', unlisted);
                        }
                    }
                }
            } else if (xhr.status === 401) {
                showError('请先登录后再上传');
            } else if (data && data.error) {
                // 配额超限(403)等：显示后端真实文案
                showError(data.error);
            } else if (data && Array.isArray(data.results) && data.results.length) {
                // 部分接口在 403 时仍带 results
                const ok = data.results.filter((x) => x && x.src);
                if (ok.length) showResults(ok, processed);
                showError(data.error || `上传失败: 服务器返回 ${xhr.status}`);
            } else {
                let extra = '';
                try {
                    if (typeof data === 'string' && data) extra = data;
                    else if (data) extra = JSON.stringify(data).slice(0, 200);
                } catch (_) {}
                showError(`上传失败: 服务器返回 ${xhr.status}${extra ? ' ' + extra : ''}`);
            }

            // 403 也可能带部分结果；每个响应只弹一次，不影响成功图片的展示。
            const moderationResults = Array.isArray(data) ? data
                : (Array.isArray(data?.results) ? data.results : (data?.error ? [data] : []));
            showModerationNotice(moderationResults);

            const addedCount = moderationResults.filter((r) => r && r.src && r.listed !== false).length;
            if (addedCount > 0 && window.DuckSiteStats && typeof window.DuckSiteStats.bumpImages === 'function') {
                window.DuckSiteStats.bumpImages(addedCount);
            }

            // 无论成功失败都刷新配额（计数可能已变化）
            refreshQuota();
        };

        // 处理错误
        xhr.onerror = function() {
            showError('上传失败: 网络错误');
        };

        // 发送请求
        xhr.send(formData);
    }

    // 显示错误信息
    function showError(message) {
        uploadStatus.textContent = message;
        uploadStatus.className = 'upload-status error';

        // 震动效果
        dropArea.classList.add('shake');
        setTimeout(() => {
            dropArea.classList.remove('shake');
        }, 500);
    }

    // 显示多个上传结果
    function showResults(results, files) {
        shortLinks.reset();
        // 获取或创建图片列表容器
        let imageListContainer = document.getElementById('imageListContainer');
        if (!imageListContainer) {
            // 创建图片列表容器
            imageListContainer = document.createElement('div');
            imageListContainer.id = 'imageListContainer';
            imageListContainer.className = 'image-list-container';
            resultContainer.insertBefore(imageListContainer, resultContainer.querySelector('.link-group'));
        } else {
            // 清空现有内容
            imageListContainer.innerHTML = '';
        }

        // 构建基本URL
        const baseUrl = window.location.origin;

        // 如果只有一个图片，仍然使用旧的预览方式
        if (results.length === 1) {
            const fileUrl = baseUrl + results[0].src;
            const previewUrl = fileUrl + '?preview=true';

            // 设置图片预览
            previewImage.src = fileUrl;
            previewImage.alt = files[0].name;

            // 设置各种代码
            directLink.value = fileUrl;
            previewLink.value = previewUrl;
            htmlCode.value = `<img src="${fileUrl}" alt="${files[0].name}" />`;
            mdCode.value = `![${files[0].name}](${fileUrl})`;
            shortLinks.select(results[0], files[0].name);
        } else {
            // 批量上传的情况，创建图片列表
            for (let i = 0; i < results.length; i++) {
                const fileUrl = baseUrl + results[i].src;
                const fileName = files[i] ? files[i].name : `图片${i+1}`;

                // 创建缩略图项
                const imageItem = document.createElement('div');
                imageItem.className = 'image-item';

                // 创建图片元素
                const img = document.createElement('img');
                img.src = fileUrl;
                img.alt = fileName;
                img.addEventListener('click', () => {
                    // 点击单张图片时更新主预览和链接
                    const previewUrl = fileUrl + '?preview=true';
                    previewImage.src = fileUrl;
                    previewImage.alt = fileName;
                    directLink.value = fileUrl;
                    previewLink.value = previewUrl;
                    htmlCode.value = `<img src="${fileUrl}" alt="${fileName}" />`;
                    mdCode.value = `![${fileName}](${fileUrl})`;
                    shortLinks.select(results[i], fileName);
                });

                // 添加到容器
                imageItem.appendChild(img);
                imageListContainer.appendChild(imageItem);
            }

            // 默认选中第一张图片
            if (results.length > 0) {
                const firstFileUrl = baseUrl + results[0].src;
                const firstPreviewUrl = firstFileUrl + '?preview=true';
                const firstName = files[0] ? files[0].name : '图片1';

                // 设置默认预览
                previewImage.src = firstFileUrl;
                previewImage.alt = firstName;

                // 设置默认代码
                directLink.value = firstFileUrl;
                previewLink.value = firstPreviewUrl;
                htmlCode.value = `<img src="${firstFileUrl}" alt="${firstName}" />`;
                mdCode.value = `![${firstName}](${firstFileUrl})`;
                shortLinks.select(results[0], firstName);
            }
        }

        // 控制批量处理按钮的显示
        const batchProcessBtn = document.getElementById('batchProcessBtn');
        if (batchProcessBtn) {
            if (files.length > 1) {
                // 多张图片时显示批量处理按钮
                batchProcessBtn.style.display = 'flex';
                
                // 移除之前的事件监听器
                batchProcessBtn.removeEventListener('click', handleBatchProcess);
                
                // 添加新的事件监听器
                batchProcessBtn.addEventListener('click', handleBatchProcess);
                
                function handleBatchProcess() {
                    if (window.batchProcessor && files.length > 0) {
                        // 打开批量处理器
                        window.batchProcessor.open(files);
                    } else {
                        console.error('批量处理器未初始化或没有文件');
                        alert('批量处理器未准备就绪，请稍后再试');
                    }
                }
            } else {
                // 单张图片时隐藏批量处理按钮
                batchProcessBtn.style.display = 'none';
            }
        }

        // 隐藏上传区域，显示结果
        dropArea.style.display = 'none';
        resultContainer.style.display = 'block';

        // 添加编辑按钮的事件监听器
        const editImageBtn = document.getElementById('editImageBtn');
        if (editImageBtn) {
            // 移除之前的事件监听器
            editImageBtn.removeEventListener('click', handleEditImage);
            
            // 添加新的事件监听器
            editImageBtn.addEventListener('click', handleEditImage);
            
            function handleEditImage() {
                const currentImageSrc = previewImage.src;
                const currentImageName = previewImage.alt || 'edited-image.jpg';
                
                if (currentImageSrc && window.imageEditor) {
                    // 创建一个临时的Image对象来加载图片
                    const tempImg = new Image();
                    tempImg.crossOrigin = 'anonymous'; // 允许跨域
                    
                    tempImg.onload = function() {
                        // 图片加载完成后打开编辑器
                        window.imageEditor.open(tempImg, currentImageName);
                    };
                    
                    tempImg.onerror = function() {
                        console.error('图片加载失败:', currentImageSrc);
                        alert('图片加载失败，无法编辑');
                    };
                    
                    tempImg.src = currentImageSrc;
                } else {
                    console.error('图像编辑器未初始化或没有选中的图片');
                    alert('图像编辑器未准备就绪，请稍后再试');
                }
            }
        }

        // 存储当前文件列表，供批量处理使用
        window.currentUploadedFiles = files;
    }

    // 再次上传
    uploadAgainBtn.addEventListener('click', () => {
        shortLinks.reset();
        // 清空文件输入
        fileInput.value = '';
        uploadStatus.textContent = '';
        uploadStatus.className = 'upload-status';

        // 隐藏结果，显示上传区域
        resultContainer.style.display = 'none';
        // 必须清空内联 display 而不是写 'block'：.upload-area 依赖 CSS 的 display:flex
        // （flex-direction:column + align-items:center）来居中子元素，写成 block 会让
        // .upload-hint 这类 flex 子项撑满整行、失去居中与收缩。
        dropArea.style.display = '';
    });

    // 将handleFiles和showError导出到全局，供粘贴上传功能使用
    window.uploadHandlers = {
        handleFiles: handleFiles,
        showError: showError
    };

    // 初始化时显示当前上传配额
    refreshQuota();
}

function initUploadShortLinks() {
    const button = document.getElementById('generateShortLinks');
    const status = document.getElementById('shortLinkStatus');
    const results = document.getElementById('shortLinkResults');
    const direct = document.getElementById('shortDirectLink');
    const preview = document.getElementById('shortPreviewLink');
    const html = document.getElementById('shortHtmlCode');
    const markdown = document.getElementById('shortMdCode');
    if (!button || !status || !results || !direct || !preview || !html || !markdown) {
        return { select() {}, reset() {} };
    }
    const cache = new Map();
    let selected = null;
    let generation = 0;
    let statusKey = 'upload.shortlinks.hint';

    const text = (key) => window.UserPrefs?.t(key, window.UserPrefs.read().language || 'zh-CN') || key;
    function setStatus(key, error = false) {
        statusKey = key;
        status.textContent = text(key);
        status.classList.toggle('is-error', error);
    }
    function clearResults() {
        results.hidden = true;
        direct.value = preview.value = html.value = markdown.value = '';
        button.removeAttribute('aria-busy');
    }
    function writeLinks(links, image) {
        direct.value = links.direct;
        preview.value = links.preview;
        html.value = `<img src="${links.direct}" alt="${image.name}" />`;
        markdown.value = `![${image.name}](${links.direct})`;
        results.hidden = false;
    }
    function validateLinks(links) {
        return links && ['direct', 'preview'].every(key => typeof links[key] === 'string'
            && /^https:\/\/tny\.cc\.cd\/[A-Za-z0-9_-]{2,32}$/.test(links[key]));
    }
    async function update() {
        if (!selected || button.disabled) return;
        const version = ++generation;
        const image = selected;
        button.disabled = true;
        button.setAttribute('aria-busy', 'true');
        setStatus('upload.shortlinks.loading');
        try {
            if (!cache.has(image.src)) {
                const pending = (async () => {
                    const response = await fetch('/api/images/shortlinks', {
                        method: 'POST', headers: { ...getAuthHeader(), 'Content-Type': 'application/json' },
                        body: JSON.stringify({ id: image.src.slice('/file/'.length) }),
                        signal: AbortSignal.timeout(15000),
                    });
                    if (!response.ok) throw new Error('shortlinks_failed');
                    const links = await response.json();
                    if (!validateLinks(links)) throw new Error('invalid_shortlinks');
                    return links;
                })();
                cache.set(image.src, pending);
            }
            const pending = cache.get(image.src);
            let links;
            try { links = await pending; } catch (error) {
                if (cache.get(image.src) === pending) cache.delete(image.src);
                throw error;
            }
            if (version !== generation || selected !== image) return;
            writeLinks(links, image);
            setStatus('upload.shortlinks.ready');
        } catch {
            if (version !== generation || selected !== image) return;
            clearResults();
            setStatus('upload.shortlinks.error', true);
        } finally {
            if (version === generation && selected === image) {
                button.disabled = false;
                button.removeAttribute('aria-busy');
            }
        }
    }
    button.addEventListener('click', update);
    window.addEventListener('languageChanged', () => setStatus(statusKey, status.classList.contains('is-error')));
    return {
        select(result, name) {
            generation++;
            selected = { src: result.src, name };
            clearResults();
            button.disabled = result.listed === false;
            setStatus(button.disabled ? 'upload.shortlinks.unlisted' : 'upload.shortlinks.hint');
        },
        reset() {
            generation++;
            selected = null;
            cache.clear();
            clearResults();
            button.disabled = false;
            setStatus('upload.shortlinks.hint');
        },
    };
}

function initUploadModerationDialog() {
    const dialog = document.getElementById('uploadModerationDialog');
    if (!dialog) return () => {};
    const title = document.getElementById('uploadModerationTitle');
    const summary = document.getElementById('uploadModerationSummary');
    const files = document.getElementById('uploadModerationFiles');
    let failures = [];
    let returnFocus = null;
    let scrollLocked = false;

    dialog.addEventListener('close', () => {
        failures = [];
        if (scrollLocked) window.DuckShell.unlockScroll();
        scrollLocked = false;
        if (returnFocus?.isConnected) returnFocus.focus({ preventScroll: true });
    });

    return (results) => {
        const rejected = results.filter((item) => item && typeof item.error === 'string'
            && /^(图片未通过内容审核|内容审核服务异常)/.test(item.error));
        if (!rejected.length) return;
        failures.push(...rejected);
        const serviceOnly = failures.every((item) => item.error.startsWith('内容审核服务异常'));
        title.textContent = serviceOnly ? '审核服务暂时不可用' : '图片未通过内容审核';
        summary.textContent = serviceOnly
            ? `${failures.length} 张图片因审核服务异常被拦截，请稍后重试。`
            : `${failures.length} 张图片被内容审核拦截，未生成可用链接。其余上传结果不受影响。`;
        files.replaceChildren();
        for (const item of failures) {
            const row = document.createElement('li');
            const name = document.createElement('strong');
            const reason = document.createElement('span');
            name.textContent = item.fileName || '上传图片';
            reason.textContent = item.error;
            row.append(name, reason);
            files.appendChild(row);
        }
        if (!dialog.open) {
            if (typeof dialog.showModal !== 'function') {
                alert(`${title.textContent}\n${summary.textContent}`);
                failures = [];
                return;
            }
            returnFocus = document.activeElement;
            dialog.showModal();
            if (window.DuckShell) {
                window.DuckShell.lockScroll();
                scrollLocked = true;
            }
        }
    };
}

// 图片预览功能
function initImagePreview() {
    const previewImage = document.getElementById('previewImage');
    // 绑定到容器（而非仅图片），避免“点击查看大图”遮罩拦截点击
    const previewContainer = previewImage ? previewImage.closest('.image-preview') : null;
    const clickTarget = previewContainer || previewImage;

    if (clickTarget && previewImage) {
        clickTarget.style.cursor = 'zoom-in';
        clickTarget.addEventListener('click', () => {
            if (!previewImage.src) return;
            // 创建全屏预览
            const fullscreenPreview = document.createElement('div');
            fullscreenPreview.className = 'fullscreen-preview';
            fullscreenPreview.innerHTML = `
                <div class="fullscreen-preview-content">
                    <img src="${previewImage.src}" alt="${previewImage.alt}">
                    <button class="close-preview">×</button>
                </div>
            `;

            document.body.appendChild(fullscreenPreview);
            document.body.style.overflow = 'hidden';

            // 获取预览图片元素
            const previewFullImg = fullscreenPreview.querySelector('img');

            // 添加双指缩放功能（移动端）
            let initialPinchDistance = 0;
            let currentScale = 1;

            // 处理双指触摸开始
            previewFullImg.addEventListener('touchstart', (e) => {
                if (e.touches.length === 2) {
                    e.preventDefault();
                    initialPinchDistance = getPinchDistance(e);
                }
            }, { passive: false });

            // 处理双指触摸移动
            previewFullImg.addEventListener('touchmove', (e) => {
                if (e.touches.length === 2) {
                    e.preventDefault();
                    const currentPinchDistance = getPinchDistance(e);

                    if (initialPinchDistance > 0) {
                        const newScale = currentScale * (currentPinchDistance / initialPinchDistance);
                        // 限制缩放范围
                        if (newScale >= 0.5 && newScale <= 3) {
                            currentScale = newScale;
                            previewFullImg.style.transform = `scale(${currentScale})`;
                        }
                    }

                    initialPinchDistance = currentPinchDistance;
                }
            }, { passive: false });

            // 计算双指之间的距离
            function getPinchDistance(e) {
                return Math.hypot(
                    e.touches[0].pageX - e.touches[1].pageX,
                    e.touches[0].pageY - e.touches[1].pageY
                );
            }

            // 双击缩放功能
            let lastTapTime = 0;
            previewFullImg.addEventListener('click', (e) => {
                e.stopPropagation();

                const currentTime = new Date().getTime();
                const tapLength = currentTime - lastTapTime;

                if (tapLength < 300 && tapLength > 0) {
                    // 双击切换缩放
                    if (currentScale === 1) {
                        currentScale = 2;
                    } else {
                        currentScale = 1;
                    }
                    previewFullImg.style.transform = `scale(${currentScale})`;
                    e.preventDefault();
                }

                lastTapTime = currentTime;
            });

            // 添加关闭功能
            fullscreenPreview.addEventListener('click', (e) => {
                if (e.target === fullscreenPreview || e.target.classList.contains('close-preview')) {
                    document.body.removeChild(fullscreenPreview);
                    document.body.style.overflow = '';
                }
            });

            // ESC键关闭
            document.addEventListener('keydown', function escClose(e) {
                if (e.key === 'Escape') {
                    document.body.removeChild(fullscreenPreview);
                    document.body.style.overflow = '';
                    document.removeEventListener('keydown', escClose);
                }
            });
        });
    }
}

// 3D卡片效果初始化
function init3DCards() {
    const cards = document.querySelectorAll('.card');

    cards.forEach(card => {
        // 鼠标移动效果
        card.addEventListener('mousemove', handleCardMove);
        // 鼠标离开效果
        card.addEventListener('mouseleave', handleCardLeave);
    });

    // 处理卡片移动
    function handleCardMove(e) {
        const card = this;
        const cardRect = card.getBoundingClientRect();
        const cardContent = card.querySelector('.card-content');
        const icon = card.querySelector('.feature-icon');
        const title = card.querySelector('h3');
        const description = card.querySelector('p');

        // 计算鼠标在卡片上的相对位置 (从-1到1)
        const x = ((e.clientX - cardRect.left) / cardRect.width) * 2 - 1;
        const y = ((e.clientY - cardRect.top) / cardRect.height) * 2 - 1;

        // 根据鼠标位置计算旋转角度
        const rotateY = x * 10;
        const rotateX = -y * 10;

        // 普通卡片效果
        if (cardContent) {
            cardContent.style.transform = `perspective(1000px) rotateX(${rotateX * 0.5}deg) rotateY(${rotateY * 0.5}deg)`;
        } else {
            card.style.transform = `perspective(1000px) rotateX(${rotateX * 0.5}deg) rotateY(${rotateY * 0.5}deg)`;
        }

        // 内部元素的3D效果
        if (icon) icon.style.transform = `translateZ(40px) translateX(${rotateY * 0.3}px) translateY(${-rotateX * 0.3}px)`;
        if (title) title.style.transform = `translateZ(30px) translateX(${rotateY * 0.2}px) translateY(${-rotateX * 0.2}px)`;
        if (description) description.style.transform = `translateZ(20px) translateX(${rotateY * 0.1}px) translateY(${-rotateX * 0.1}px)`;

        // 动态光影效果
        const glare = card.querySelector('.card-glare') || createGlare(card);
        const glareOpacity = Math.sqrt(x*x + y*y) * 0.1 + 0.05;
        const glarePosition = {
            x: (x + 1) / 2 * 100,
            y: (y + 1) / 2 * 100
        };

        glare.style.background = `radial-gradient(circle at ${glarePosition.x}% ${glarePosition.y}%, rgba(255,255,255,${glareOpacity}), transparent 50%)`;
    }

    // 处理卡片离开
    function handleCardLeave() {
        const card = this;
        const cardContent = card.querySelector('.card-content');
        const icon = card.querySelector('.feature-icon');
        const title = card.querySelector('h3');
        const description = card.querySelector('p');

        // 重置所有变换
        card.style.transform = '';

        if (cardContent) cardContent.style.transform = '';
        if (icon) icon.style.transform = '';
        if (title) title.style.transform = '';
        if (description) description.style.transform = '';

        // 重置光影效果
        const glare = card.querySelector('.card-glare');
        if (glare) {
            glare.style.background = 'radial-gradient(circle at 50% 50%, rgba(255,255,255,0.03), transparent 50%)';
        }
    }

    // 创建光影效果元素
    function createGlare(card) {
        const glare = document.createElement('div');
        glare.className = 'card-glare';
        glare.style.position = 'absolute';
        glare.style.top = '0';
        glare.style.left = '0';
        glare.style.width = '100%';
        glare.style.height = '100%';
        glare.style.borderRadius = 'inherit';
        glare.style.pointerEvents = 'none';
        glare.style.zIndex = '1';

        card.appendChild(glare);
        return glare;
    }
}

// 滚动进度条初始化
function initScrollProgress() {
    const progressBar = document.getElementById('scrollProgress');
    if (!progressBar) return;
    // common.js 也实现了同一个进度条，两者只生效一个，避免重复 scroll 监听
    if (window.__duckScrollProgressBound) return;
    window.__duckScrollProgressBound = true;

    let ticking = false;

    // 更新进度条
    function updateProgress() {
        ticking = false;
        const scrollTop = document.documentElement.scrollTop || document.body.scrollTop;
        const scrollHeight = document.documentElement.scrollHeight - document.documentElement.clientHeight;
        const scrollPercentage = scrollHeight > 0 ? (scrollTop / scrollHeight) * 100 : 0;

        progressBar.style.width = `${scrollPercentage}%`;

        // 根据滚动位置调整进度条颜色
        const hue = 220 + (scrollPercentage * 0.4); // 从蓝色到紫色的渐变
        progressBar.style.background = `linear-gradient(to right, hsl(${hue}, 80%, 60%), hsl(${hue + 20}, 80%, 50%))`;
    }

    // rAF 节流：每帧最多算一次，避免滚动时连续读 scrollHeight 触发重排
    function onScroll() {
        if (ticking) return;
        ticking = true;
        requestAnimationFrame(updateProgress);
    }

    // 初始更新
    updateProgress();

    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });
}

// 返回顶部按钮初始化
function initBackToTop() {
    const backToTopBtn = document.getElementById('backToTop');
    if (!backToTopBtn) return;

    // 显示/隐藏按钮
    function toggleBackToTopButton() {
        const scrollTop = document.documentElement.scrollTop || document.body.scrollTop;

        // 当滚动超过300px时显示按钮
        if (scrollTop > 300) {
            backToTopBtn.classList.add('visible');
        } else {
            backToTopBtn.classList.remove('visible');
        }
    }

    // 点击返回顶部
    backToTopBtn.addEventListener('click', () => {
        // 平滑滚动到顶部
        window.scrollTo({
            top: 0,
            behavior: 'smooth'
        });
    });

    // 初始检查
    toggleBackToTopButton();

    // 滚动时检查
    window.addEventListener('scroll', toggleBackToTopButton);
}

// 平滑页面跳转函数 - 增强版
function smoothPageTransition(url) {
    // 获取页面加载动画元素
    const pageLoader = document.getElementById('pageLoader');
    const pageTransition = document.getElementById('pageTransition');

    // 保存当前滚动位置
    const scrollPosition = window.scrollY || document.documentElement.scrollTop;
    sessionStorage.setItem('scrollPosition', scrollPosition);

    // 保存当前页面URL，用于返回按钮
    const currentUrl = window.location.href;
    sessionStorage.setItem('previousPage', currentUrl);

    if (pageLoader && pageTransition) {
        // 先显示页面过渡动画
        pageTransition.classList.add('active');

        // 添加页面退出动画类
        document.body.classList.add('page-exit');

        // 延迟一小段时间再跳转，让动画显示一段时间
        setTimeout(() => {
            window.location.href = url;
        }, 500);
    } else {
        // 如果找不到动画元素，直接跳转
        window.location.href = url;
    }
}

// legacy initMobileMenu removed — use DuckShell + side-menu
