/**
 * 用户认证相关功能
 */

// 页面跳转：auth 页可能不加载 app.js，提供轻量回退
function goTo(url) {
    if (typeof smoothPageTransition === 'function') {
        smoothPageTransition(url);
    } else {
        window.location.href = url;
    }
}

// UTF-8 安全解析 JWT 载荷（兼容中文用户名 / 旧标准 base64 token）
function decodeJwtPayload(token) {
    let s = String(token.split('.')[1] || '').replace(/-/g, '+').replace(/_/g, '/');
    s += '='.repeat((4 - (s.length % 4)) % 4);
    const bin = atob(s);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return JSON.parse(new TextDecoder().decode(bytes));
}

// 检查用户是否已登录
function checkAuth() {
    const token = localStorage.getItem('token');
    const user = JSON.parse(localStorage.getItem('user') || 'null');

    // 如果没有令牌或用户信息，则未登录
    if (!token || !user) {
        return false;
    }

    // 检查令牌是否过期
    try {
        const payload = decodeJwtPayload(token);
        const now = Math.floor(Date.now() / 1000);

        if (payload.exp && payload.exp < now) {
            // 令牌已过期，清除本地存储
            localStorage.removeItem('token');
            localStorage.removeItem('user');
            return false;
        }

        return true;
    } catch (error) {
        console.error('令牌解析错误:', error);
        return false;
    }
}

// 获取认证头
function getAuthHeader() {
    const token = localStorage.getItem('token');
    return token ? { 'Authorization': `Bearer ${token}` } : {};
}

// 初始化认证状态
function initAuth() {
    // 获取当前页面路径
    const path = window.location.pathname;

    // 检查是否已登录
    const isAuthenticated = checkAuth();

    // 获取用户下拉菜单和登录/注册链接
    const userDropdown = document.getElementById('userDropdown');
    const userDisplayName = document.getElementById('userDisplayName');
    const navLinks = document.querySelectorAll('.nav-link');
    const mobileNavLinks = document.querySelectorAll('.mobile-nav-link');

    if (isAuthenticated) {
        // 用户已登录
        const user = JSON.parse(localStorage.getItem('user'));

        // 更新用户显示名称
        if (userDisplayName) {
            userDisplayName.textContent = user.username;
        }

        // 显示用户下拉菜单
        if (userDropdown) {
            userDropdown.style.display = 'block';
        }

        // 更新桌面端导航链接
        navLinks.forEach(link => {
            if (link.textContent === '登录') {
                link.textContent = '我的图片';
                link.href = '/dashboard.html';
            }
        });

        // 更新移动端导航链接
        mobileNavLinks.forEach(link => {
            if (link.textContent === '登录') {
                link.textContent = '我的图片';
                link.href = '/dashboard.html';
            }
        });

        // 添加移动端退出登录链接（如果不存在）
        const mobileNav = document.querySelector('.mobile-nav');
        if (mobileNav && !document.getElementById('mobileLogoutBtn')) {
            const logoutLink = document.createElement('a');
            logoutLink.href = '/';
            logoutLink.id = 'mobileLogoutBtn';
            logoutLink.className = 'mobile-nav-link';
            logoutLink.textContent = '退出登录';
            mobileNav.appendChild(logoutLink);
        }

        // 如果当前页面是登录或注册页面，重定向到首页
        if (path === '/login.html' || path === '/register.html') {
            goTo('/');
        }

        // 如果当前页面是仪表盘，但令牌无效，重定向到登录页面
        if (path === '/dashboard.html') {
            validateToken().catch(() => {
                localStorage.removeItem('token');
                localStorage.removeItem('user');
                goTo('/login.html');
            });
        }

        // 如果用户已登录，更新头像显示
        updateUserAvatar();
    } else {
        // 用户未登录

        // 隐藏用户下拉菜单
        if (userDropdown) {
            userDropdown.style.display = 'none';
        }

        // 更新桌面端导航链接
        navLinks.forEach(link => {
            if (link.textContent === '我的图片') {
                link.textContent = '登录';
                link.href = '/login.html';
            }
        });

        // 更新移动端导航链接
        mobileNavLinks.forEach(link => {
            if (link.textContent === '我的图片') {
                link.textContent = '登录';
                link.href = '/login.html';
            }
        });

        // 移除移动端退出登录链接（如果存在）
        const mobileLogoutBtn = document.getElementById('mobileLogoutBtn');
        if (mobileLogoutBtn) {
            mobileLogoutBtn.parentNode.removeChild(mobileLogoutBtn);
        }

        // 如果当前页面是仪表盘，重定向到登录页面
        if (path === '/dashboard.html') {
            goTo('/login.html');
        }
    }
}

// 验证令牌
async function validateToken() {
    const token = localStorage.getItem('token');

    if (!token) {
        throw new Error('未找到令牌');
    }

    const response = await fetch('/api/auth/user', {
        headers: {
            'Authorization': `Bearer ${token}`
        }
    });

    if (!response.ok) {
        throw new Error('令牌无效');
    }

    const data = await response.json();
    return data.user;
}

// 登录表单处理
function initLoginForm() {
    const loginForm = document.getElementById('loginForm');
    const loginError = document.getElementById('loginError');
    const authToggle = document.getElementById('authToggle');

    // 幂等：避免被多处重复初始化导致重复绑定、重复提交
    if (loginForm && !loginForm.dataset.bound) {
        loginForm.dataset.bound = '1';
        loginForm.addEventListener('submit', async (e) => {
            e.preventDefault();

            // 获取表单数据
            const username = document.getElementById('username').value;
            const password = document.getElementById('password').value;

            // 验证输入
            if (!username || !password) {
                showError(loginError, '用户名和密码都是必填项');
                return;
            }

            try {
                // 发送登录请求
                const response = await fetch('/api/auth/login', {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json'
                    },
                    body: JSON.stringify({ username, password })
                });

                const data = await response.json();

                // 需要邮箱验证：弹出验证码界面
                if (response.status === 403 && data.needVerify) {
                    const tips = [];
                    if (data.warning) tips.push(data.warning);
                    if (data.devCode) tips.push(`开发验证码：${data.devCode}`);
                    if (data.error) tips.push(data.error);
                    if (tips.length) showError(loginError, tips.join('；'));
                    showVerifyModal(data.email, data.username || username, data.devCode, {
                        initialCooldown: !data.warning && !data.devCode,
                        initialNotice: data.warning ? `验证码邮件发送失败：${data.warning}，可点击下方重新发送` : '',
                    });
                    return;
                }

                if (response.status === 429) {
                    throw new Error(data.error || '尝试过多，请稍后再试');
                }

                if (!response.ok) {
                    throw new Error(data.error || data.message || `登录失败(${response.status})`);
                }

                if (!data.token) {
                    throw new Error('登录响应异常：未返回令牌');
                }

                // 保存令牌和用户信息
                localStorage.setItem('token', data.token);
                localStorage.setItem('user', JSON.stringify(data.user));

                // 重定向到首页
                goTo('/');
            } catch (error) {
                showError(loginError, error.message);
            }
        });
    }

    // 忘记密码链接（幂等绑定）
    const forgotLink = document.getElementById('forgotPasswordLink');
    if (forgotLink && !forgotLink.dataset.bound) {
        forgotLink.dataset.bound = '1';
        forgotLink.addEventListener('click', (e) => {
            e.preventDefault();
            showForgotPasswordModal();
        });
    }
}

// 忘记密码：两步弹窗（发送重置码 → 输入验证码 + 新密码）
function showForgotPasswordModal() {
    if (document.getElementById('forgotOverlay')) return;
    const overlay = document.createElement('div');
    overlay.id = 'forgotOverlay';
    overlay.style.cssText = 'position:fixed;inset:0;background:var(--scrim,rgba(0,0,0,0.55));backdrop-filter:blur(4px);display:flex;align-items:center;justify-content:center;z-index:99999;padding:20px;';
    overlay.innerHTML = `
        <div style="position:relative;background:var(--card-bg,#fff);color:var(--text-color,#1f2937);border:1px solid var(--border-color,rgba(0,0,0,0.1));border-radius:var(--radius-md,14px);max-width:400px;width:100%;padding:26px;box-shadow:var(--shadow-lg,0 20px 50px rgba(0,0,0,0.3));font-family:var(--font-sans,-apple-system,Segoe UI,Roboto,sans-serif);">
            <button id="fpClose" title="关闭" style="position:absolute;top:12px;right:14px;background:none;border:none;font-size:1.4rem;line-height:1;color:var(--text-light,#9ca3af);cursor:pointer;">&times;</button>
            <div style="display:flex;align-items:center;gap:8px;margin-bottom:14px;padding-right:24px;">
                <i class="ri-lock-unlock-line" style="color:var(--primary-color,#18181b);font-size:1.25rem;"></i>
                <h3 style="margin:0;font-size:1.1rem;font-weight:600;color:var(--text-color,#1f2937);">找回密码</h3>
            </div>
            <div id="fpMsg" style="font-size:0.85rem;margin-bottom:10px;min-height:18px;"></div>
            <input id="fpAccount" type="text" placeholder="注册邮箱或用户名" style="width:100%;box-sizing:border-box;padding:0.625rem 0.8rem;margin-bottom:10px;border:1px solid var(--border-color,#d1d5db);border-radius:var(--radius-sm,8px);background:var(--bg-color,#f7f7f6);color:var(--text-color,#1f2937);font-size:16px;outline:none;">
            <button id="fpSend" style="width:100%;min-height:42px;padding:0.65rem;background:var(--primary-color,#18181b);color:var(--text-on-primary,#fff);border:none;border-radius:var(--radius-sm,8px);font-size:0.9375rem;font-weight:600;cursor:pointer;">发送重置验证码</button>
            <div id="fpStep2" style="display:none;margin-top:12px;">
                <input id="fpCode" type="text" inputmode="numeric" maxlength="6" placeholder="6 位验证码" style="width:100%;box-sizing:border-box;padding:0.625rem 0.8rem;margin-bottom:10px;border:1px solid var(--border-color,#d1d5db);border-radius:var(--radius-sm,8px);background:var(--bg-color,#f7f7f6);color:var(--text-color,#1f2937);font-size:16px;outline:none;">
                <input id="fpPwd" type="password" minlength="8" placeholder="新密码（至少 8 位）" style="width:100%;box-sizing:border-box;padding:0.625rem 0.8rem;margin-bottom:10px;border:1px solid var(--border-color,#d1d5db);border-radius:var(--radius-sm,8px);background:var(--bg-color,#f7f7f6);color:var(--text-color,#1f2937);font-size:16px;outline:none;">
                <input id="fpPwd2" type="password" placeholder="确认新密码" style="width:100%;box-sizing:border-box;padding:0.625rem 0.8rem;margin-bottom:10px;border:1px solid var(--border-color,#d1d5db);border-radius:var(--radius-sm,8px);background:var(--bg-color,#f7f7f6);color:var(--text-color,#1f2937);font-size:16px;outline:none;">
                <button id="fpReset" style="width:100%;min-height:42px;padding:0.65rem;background:var(--success-color,#15803d);color:#fff;border:none;border-radius:var(--radius-sm,8px);font-size:0.9375rem;font-weight:600;cursor:pointer;">重置密码</button>
            </div>
        </div>`;
    document.body.appendChild(overlay);

    const $ = (id) => document.getElementById(id);
    const msg = (t, ok) => { const m = $('fpMsg'); m.textContent = t || ''; m.style.color = ok ? 'var(--success-color,#15803d)' : 'var(--error-color,#dc2626)'; };
    const close = () => overlay.remove();
    overlay.addEventListener('click', (e) => { if (e.target === overlay) close(); });
    $('fpClose').addEventListener('click', close);

    const sendBtn = $('fpSend');
    let cd = null;
    const startCooldown = () => {
        let left = 60; sendBtn.disabled = true;
        const tick = () => {
            sendBtn.textContent = `重新发送(${left}s)`;
            if (left <= 0) { clearInterval(cd); sendBtn.disabled = false; sendBtn.textContent = '重新发送验证码'; return; }
            left--;
        };
        tick(); cd = setInterval(tick, 1000);
    };

    sendBtn.addEventListener('click', async () => {
        const account = $('fpAccount').value.trim();
        if (!account) { msg('请输入邮箱或用户名'); return; }
        sendBtn.disabled = true;
        try {
            const body = account.includes('@') ? { email: account } : { username: account };
            const res = await fetch('/api/auth/forgot-password', {
                method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body)
            });
            const data = await res.json();
            if (!res.ok) throw new Error(data.error || '发送失败');
            $('fpStep2').style.display = 'block';
            if (data.devCode) { $('fpCode').value = data.devCode; msg(`邮件服务未配置，验证码为：${data.devCode}`, true); }
            else { msg('若该账户存在，验证码已发送至其邮箱', true); }
            startCooldown();
        } catch (e) {
            msg(e.message); sendBtn.disabled = false;
        }
    });

    $('fpReset').addEventListener('click', async () => {
        const account = $('fpAccount').value.trim();
        const code = $('fpCode').value.trim();
        const newPassword = $('fpPwd').value;
        const newPassword2 = $('fpPwd2').value;
        if (!code || !newPassword) { msg('请填写验证码和新密码'); return; }
        if (newPassword.length < 8) { msg('新密码至少 8 位'); return; }
        if (newPassword !== newPassword2) { msg('两次输入的新密码不一致'); return; }
        try {
            const body = account.includes('@') ? { email: account, code, newPassword } : { username: account, code, newPassword };
            const res = await fetch('/api/auth/reset-password', {
                method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body)
            });
            const data = await res.json();
            if (!res.ok) throw new Error(data.error || '重置失败');
            if (cd) clearInterval(cd);
            msg('密码重置成功，请用新密码登录', true);
            setTimeout(() => {
                close();
                const u = document.getElementById('username'); if (u) u.focus();
            }, 1500);
        } catch (e) {
            msg(e.message);
        }
    });
}

// 注册表单处理
function initRegisterForm() {
    const registerForm = document.getElementById('registerForm');
    const loginError = document.getElementById('loginError');
    const authToggle = document.getElementById('authToggle');

    // 幂等：避免被多处重复初始化导致一次提交发两次验证码
    if (registerForm && !registerForm.dataset.bound) {
        registerForm.dataset.bound = '1';
        registerForm.addEventListener('submit', async (e) => {
            e.preventDefault();

            // 获取表单数据 - 适应新的注册表单字段ID
            const username = document.getElementById('regUsername') ?
                document.getElementById('regUsername').value :
                document.getElementById('username').value;
            
            const email = document.getElementById('regEmail') ? 
                document.getElementById('regEmail').value : 
                document.getElementById('email').value;
            
            const password = document.getElementById('regPassword') ? 
                document.getElementById('regPassword').value : 
                document.getElementById('password').value;
            
            // 确认密码可能不存在于新表单中
            const confirmPassword = document.getElementById('confirmPassword') ? 
                document.getElementById('confirmPassword').value : 
                password; // 如果没有确认密码字段，使用密码值

            // 验证输入
            if (!username || !email || !password) {
                showError(loginError, '所有字段都是必填项');
                return;
            }

            if (confirmPassword && password !== confirmPassword) {
                showError(loginError, '两次输入的密码不一致');
                return;
            }

            // 防止并发/连点重复提交（一次注册只发一次验证码）
            if (registerForm.dataset.submitting === '1') return;
            registerForm.dataset.submitting = '1';
            const submitBtn = registerForm.querySelector('button[type="submit"]');
            const origBtnText = submitBtn ? submitBtn.textContent : '';
            if (submitBtn) {
                submitBtn.disabled = true;
                submitBtn.textContent = '提交中...';
            }

            try {
                // 发送注册请求
                const response = await fetch('/api/auth/register', {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json'
                    },
                    body: JSON.stringify({ username, email, password })
                });

                const data = await response.json();

                // 发信临时失败（502）但后端已保存待注册记录：仍弹出验证窗方便用户直接重试发码，避免重填表消耗注册限流
                if (!response.ok && !(response.status === 502 && data && data.needVerify)) {
                    throw new Error((data && data.error) || '注册失败');
                }

                // 注册需要邮箱验证：弹出验证码界面（此时账号尚未创建，验证通过才算注册成功）
                if (data && data.needVerify) {
                    const sendFailedMsg = !response.ok ? (data.error || '验证码邮件发送失败') : (data.warning || '');
                    if (data.devCode) {
                        showError(loginError, `邮件服务未配置，验证码为：${data.devCode}`);
                    } else if (sendFailedMsg) {
                        showError(loginError, `验证码邮件发送失败：${sendFailedMsg}`);
                    } else {
                        showSuccessMessage('验证码已发送，请查收邮箱完成注册');
                    }
                    showVerifyModal(data.email, data.username || username, data.devCode, {
                        initialCooldown: !sendFailedMsg && !data.devCode,
                        initialNotice: sendFailedMsg ? `邮件发送失败（${sendFailedMsg}），请点击下方「重新发送」重试` : '',
                    });
                    return;
                }

                // 管理员或无需验证：直接登录
                if (data.token) {
                    localStorage.setItem('token', data.token);
                    localStorage.setItem('user', JSON.stringify(data.user));
                    if (window.DuckSiteStats && typeof window.DuckSiteStats.bumpUsers === 'function') {
                        window.DuckSiteStats.bumpUsers(1);
                    }
                    goTo('/');
                }
            } catch (error) {
                showError(loginError, error.message);
            } finally {
                registerForm.dataset.submitting = '';
                if (submitBtn) {
                    submitBtn.disabled = false;
                    submitBtn.textContent = origBtnText;
                }
            }
        });
    }
}

// 退出登录
function initLogout() {
    const logoutBtn = document.getElementById('logoutBtn');
    const mobileLogoutBtn = document.getElementById('mobileLogoutBtn');

    // 退出登录函数
    const logout = (e) => {
        e.preventDefault();

        // 清除本地存储
        localStorage.removeItem('token');
        localStorage.removeItem('user');

        // 重定向到首页
        goTo('/');
    };

    // 桌面端退出按钮
    if (logoutBtn) {
        logoutBtn.addEventListener('click', logout);
    }

    // 移动端退出按钮
    if (mobileLogoutBtn) {
        mobileLogoutBtn.addEventListener('click', logout);
    }
}

// 显示错误信息
function showError(element, message) {
    if (element) {
        element.textContent = message;
        element.style.display = 'block';
        element.classList.add('show');

        // 添加震动效果
        element.classList.add('shake');
        setTimeout(() => {
            element.classList.remove('shake');
        }, 500);

        // 5秒后自动隐藏错误
        setTimeout(() => {
            element.classList.remove('show');
            setTimeout(() => {
                element.style.display = 'none';
            }, 300);
        }, 5000);
    } else {
        // 如果没有找到错误元素，回退到alert
        alert(message);
    }
}

// 更新用户头像显示（顶栏等）
function updateUserAvatar() {
    const user = JSON.parse(localStorage.getItem('user') || 'null');
    const userAvatars = document.querySelectorAll('.user-avatar');

    if (user && user.avatarUrl) {
        userAvatars.forEach(avatar => {
            avatar.innerHTML = '';
            avatar.classList.add('has-photo');
            const img = document.createElement('img');
            img.src = user.avatarUrl;
            img.alt = '用户头像';
            img.className = 'user-avatar-img';
            img.onerror = function () {
                this.remove();
                avatar.classList.remove('has-photo');
                avatar.innerHTML = '<i class="ri-user-3-line"></i>';
            };
            avatar.appendChild(img);
        });
    } else {
        userAvatars.forEach(avatar => {
            avatar.classList.remove('has-photo');
            avatar.innerHTML = '<i class="ri-user-3-line"></i>';
        });
    }
}

// 仅保存头像 URL（上传文件或自定义链接共用）
async function setAvatarUrl(avatarUrl) {
    const url = String(avatarUrl || '').trim();
    if (!url) throw new Error('头像链接不能为空');
    if (!/^https?:\/\//i.test(url) && !url.startsWith('/')) {
        throw new Error('请输入有效的图片链接（http/https）');
    }

    const updateResponse = await fetch('/api/auth/avatar', {
        method: 'PUT',
        headers: {
            'Content-Type': 'application/json',
            ...getAuthHeader()
        },
        body: JSON.stringify({ avatarUrl: url })
    });

    if (!updateResponse.ok) {
        const errorData = await updateResponse.json().catch(() => ({}));
        throw new Error(errorData.error || '头像更新失败');
    }

    const result = await updateResponse.json();
    localStorage.setItem('user', JSON.stringify(result.user));
    updateUserAvatar();
    return result;
}

// 上传本地图片作为头像
async function uploadAvatar(file) {
    try {
        const formData = new FormData();
        formData.append('file', file);

        const uploadResponse = await fetch('/upload', {
            method: 'POST',
            headers: getAuthHeader(),
            body: formData
        });

        if (!uploadResponse.ok) {
            throw new Error('图片上传失败');
        }

        const uploadResult = await uploadResponse.json();

        if (!uploadResult || uploadResult.length === 0 || !uploadResult[0].src) {
            throw new Error('上传结果无效');
        }

        // 相对路径转绝对，便于跨页显示
        const src = uploadResult[0].src;
        const avatarUrl = src.startsWith('http') ? src : (window.location.origin + src);

        return await setAvatarUrl(avatarUrl);
    } catch (error) {
        console.error('上传头像错误:', error);
        throw error;
    }
}
window.__authUploadAvatar = uploadAvatar;

// 顶栏头像不再绑定「点击上传」（仅资料页管理头像）
function initAvatarUpload() {
    // no-op kept for compatibility with callers
}

// 显示成功消息
function showSuccessMessage(message) {
    // 创建成功消息元素
    const successDiv = document.createElement('div');
    successDiv.className = 'success-message';
    successDiv.textContent = message;
    successDiv.style.cssText = `
        position: fixed;
        top: 20px;
        right: 20px;
        background: #10b981;
        color: white;
        padding: 12px 20px;
        border-radius: 8px;
        box-shadow: 0 4px 12px rgba(0, 0, 0, 0.15);
        z-index: 10000;
        opacity: 0;
        transform: translateX(100%);
        transition: all 0.3s ease;
    `;
    
    document.body.appendChild(successDiv);
    
    // 显示动画
    setTimeout(() => {
        successDiv.style.opacity = '1';
        successDiv.style.transform = 'translateX(0)';
    }, 100);
    
    // 3秒后自动隐藏
    setTimeout(() => {
        successDiv.style.opacity = '0';
        successDiv.style.transform = 'translateX(100%)';
        setTimeout(() => {
            document.body.removeChild(successDiv);
        }, 300);
    }, 3000);
}

// 显示邮箱验证码弹窗（自包含，自动适配当前明暗与主题配色）
function showVerifyModal(email, username, devCode, opts = {}) {
    const { initialCooldown = true, initialNotice = '' } = opts || {};
    // 移除已存在的弹窗
    const existing = document.getElementById('verifyModalOverlay');
    if (existing) existing.remove();

    const overlay = document.createElement('div');
    overlay.id = 'verifyModalOverlay';
    overlay.style.cssText = `
        position: fixed; inset: 0; background: var(--scrim, rgba(0,0,0,0.55));
        backdrop-filter: blur(4px);
        display: flex; align-items: center; justify-content: center;
        z-index: 100000; padding: 20px;
    `;

    overlay.innerHTML = `
        <div role="dialog" aria-modal="true" aria-labelledby="verifyModalTitle" style="background:var(--card-bg,#fff);color:var(--text-color,#1f2937);border:1px solid var(--border-color,rgba(0,0,0,0.1));border-radius:var(--radius-md,14px);max-width:390px;width:100%;padding:26px;box-shadow:var(--shadow-lg,0 20px 50px rgba(0,0,0,0.3));font-family:var(--font-sans,-apple-system,Segoe UI,Roboto,sans-serif);">
            <h3 id="verifyModalTitle" style="margin:0 0 8px;font-size:1.15rem;font-weight:600;color:var(--text-color,#1f2937);">邮箱验证</h3>
            <p style="margin:0 0 16px;font-size:0.875rem;line-height:1.55;color:var(--text-light,#666);">验证码已发送至 <b id="verifyEmailText" style="color:var(--text-color,#1f2937);"></b>，请输入 6 位验证码完成验证。</p>
            <input id="verifyCodeInput" type="text" inputmode="numeric" autocomplete="one-time-code" maxlength="6" placeholder="6 位验证码"
                style="width:100%;padding:0.75rem 1rem;border:1px solid var(--border-color,#d1d5db);border-radius:var(--radius-sm,8px);background:var(--bg-color,#f7f7f6);color:var(--text-color,#1f2937);font-size:1.1rem;letter-spacing:4px;text-align:center;box-sizing:border-box;outline:none;">
            <div id="verifyModalError" style="color:var(--error-color,#dc2626);font-size:0.84rem;margin-top:8px;min-height:18px;line-height:1.45;"></div>
            <button id="verifyConfirmBtn" style="width:100%;min-height:42px;margin-top:8px;padding:0.7rem;background:var(--primary-color,#18181b);color:var(--text-on-primary,#fff);border:none;border-radius:var(--radius-sm,8px);font-size:0.95rem;font-weight:600;cursor:pointer;">验证并登录</button>
            <div style="display:flex;justify-content:space-between;align-items:center;margin-top:14px;font-size:0.85rem;">
                <button id="verifyResendBtn" style="background:none;border:none;color:var(--primary-color,#18181b);cursor:pointer;padding:4px 0;">重新发送</button>
                <button id="verifyCancelBtn" style="background:none;border:none;color:var(--text-light,#888);cursor:pointer;padding:4px 0;">取消</button>
            </div>
        </div>
    `;

    document.body.appendChild(overlay);

    document.getElementById('verifyEmailText').textContent = email || '您的邮箱';
    const codeInput = document.getElementById('verifyCodeInput');
    const errorEl = document.getElementById('verifyModalError');
    const confirmBtn = document.getElementById('verifyConfirmBtn');
    const resendBtn = document.getElementById('verifyResendBtn');
    const cancelBtn = document.getElementById('verifyCancelBtn');

    if (devCode) codeInput.value = devCode;
    codeInput.focus();

    const showMsg = (msg, ok = false) => {
        errorEl.textContent = msg || '';
        errorEl.style.color = ok ? 'var(--success-color, #15803d)' : 'var(--error-color, #dc2626)';
    };
    if (initialNotice) showMsg(initialNotice, false);

    let resendTimer = null;
    const cleanup = () => {
        if (resendTimer) { clearInterval(resendTimer); resendTimer = null; }
        document.removeEventListener('keydown', onKeydown);
        overlay.remove();
    };
    const onKeydown = (e) => {
        if (e.key === 'Escape') cleanup();
    };
    document.addEventListener('keydown', onKeydown);

    // 确认验证
    confirmBtn.addEventListener('click', async () => {
        const code = codeInput.value.trim();
        if (!code) { showMsg('请输入验证码'); return; }

        confirmBtn.disabled = true;
        confirmBtn.textContent = '验证中...';
        try {
            const res = await fetch('/api/auth/verify-code', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ email, username, code })
            });
            const data = await res.json();
            if (!res.ok) throw new Error(data.error || '验证失败');

            // 验证成功，自动登录
            localStorage.setItem('token', data.token);
            localStorage.setItem('user', JSON.stringify(data.user));
            if (window.DuckSiteStats && typeof window.DuckSiteStats.bumpUsers === 'function') {
                window.DuckSiteStats.bumpUsers(1);
            }
            cleanup();
            goTo('/');
        } catch (err) {
            showMsg(err.message);
            confirmBtn.disabled = false;
            confirmBtn.textContent = '验证并登录';
        }
    });

    codeInput.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
            e.preventDefault();
            confirmBtn.click();
        }
    });

    // 重新发送（前端 60s 冷却；服务端另有独立限流）
    const startResendCooldown = () => {
        if (resendTimer) clearInterval(resendTimer);
        let left = 60;
        resendBtn.disabled = true;
        resendBtn.style.opacity = '0.55';
        resendBtn.style.cursor = 'not-allowed';
        const tick = () => {
            resendBtn.textContent = `重新发送(${left}s)`;
            if (left <= 0) {
                clearInterval(resendTimer);
                resendTimer = null;
                resendBtn.disabled = false;
                resendBtn.style.opacity = '';
                resendBtn.style.cursor = 'pointer';
                resendBtn.textContent = '重新发送';
                return;
            }
            left--;
        };
        tick();
        resendTimer = setInterval(tick, 1000);
    };

    if (initialCooldown) {
        startResendCooldown();
    }

    resendBtn.addEventListener('click', async () => {
        resendBtn.disabled = true;
        showMsg('');
        try {
            const res = await fetch('/api/auth/send-code', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ email, username })
            });
            const data = await res.json();
            if (!res.ok && !data.devCode) throw new Error(data.error || '发送失败');
            if (data.devCode) {
                codeInput.value = data.devCode;
                showMsg(`邮件服务未配置，验证码为：${data.devCode}`, true);
            } else {
                showMsg('验证码已重新发送，请查收邮箱', true);
            }
            startResendCooldown();
        } catch (err) {
            showMsg(err.message);
            resendBtn.disabled = false;
        }
    });

    cancelBtn.addEventListener('click', cleanup);
}

// 页面加载时初始化
document.addEventListener('DOMContentLoaded', () => {
    // 初始化认证状态
    initAuth();

    // 初始化登录表单
    initLoginForm();

    // 初始化注册表单
    initRegisterForm();

    // 初始化退出登录
    initLogout();

    // 初始化头像上传功能
    initAvatarUpload();
});
