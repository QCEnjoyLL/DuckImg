/**
 * 认证端点返回码与限流的回归测试。
 *
 * 覆盖两个真实问题：
 *  1. send-code 对「邮箱域名不可收信 / 一次性邮箱」返回 500 —— 那是用户输入问题，
 *     应为 4xx；当成 500 会把"邮箱写错了"显示成"网站坏了"。
 *  2. 发码的账号维度限流要有短冷却 + 窗口上限两层，且不能一上来就锁 15 分钟。
 */
import { env, exports } from 'cloudflare:workers';
import { describe, expect, it } from 'vitest';
import { createVerificationCode, hashPassword } from '../src/functions/utils/auth.js';
import { kvPut } from '../src/functions/utils/db.js';
import { saveUser } from '../src/functions/utils/users.js';

const jsonHeaders = { 'content-type': 'application/json' };

function post(path, body, init = {}) {
  return exports.default.fetch(`https://duckimg.test${path}`, {
    method: 'POST',
    headers: jsonHeaders,
    body: JSON.stringify(body),
    ...init,
  });
}

describe('send-code 返回码语义', () => {
  it('一次性邮箱域名 → 400（客户端输入问题，不是 500）', async () => {
    const res = await post('/api/auth/send-code', { email: `probe-${Date.now()}@mailinator.com` });
    const body = await res.json();
    expect(res.status).toBe(400);
    expect(String(body.error || '')).toMatch(/一次性|临时邮箱/);
  });

  it('格式非法的邮箱 → 400', async () => {
    const res = await post('/api/auth/send-code', { email: 'not-an-email' });
    expect(res.status).toBe(400);
  });

  it('缺少邮箱与用户名 → 400', async () => {
    const res = await post('/api/auth/send-code', {});
    expect(res.status).toBe(400);
  });
});

describe('发码限流分层', () => {
  it('同一邮箱短时间重复请求会被短冷却拦下（且重试秒数很短）', async () => {
    // 用一次性域名会先在 clientError 处返回 400，所以这里用真实域名走限流路径；
    // 由于限流在发信之前判定，即使域名不可达也不会真的发信。
    const email = `cool-${crypto.randomUUID()}@mailinator.com`;
    // 第一次可能因一次性域名返回 400，但限流计数已经发生
    await post('/api/auth/send-code', { email });
    const second = await post('/api/auth/send-code', { email });
    expect(second.status).toBe(429);
    const body = await second.json();
    // 短冷却（60 秒窗口）应给出很小的重试秒数，而不是 800+
    const secs = Number((String(body.error).match(/(\d+)\s*秒/) || [])[1] || 0);
    expect(secs).toBeGreaterThan(0);
    expect(secs).toBeLessThanOrEqual(60);
  });
});

describe('邮箱验证安全与边界', () => {
  it('拒绝向无待注册记录且不存在的外部邮箱发送验证码', async () => {
    const email = `stranger-${crypto.randomUUID()}@example.com`;
    await kvPut(env, 'mxok:example.com', '1', { expirationTtl: 86400 });
    const res = await post('/api/auth/send-code', { email });
    const body = await res.json();
    expect(res.status).toBe(400);
    expect(String(body.error || '')).toMatch(/没有待验证的注册请求/);
  });

  it('拒绝已封禁或已验证账号通过 verify-code 换取登录令牌', async () => {
    const pwd = await hashPassword('test-only-password');
    const bannedEmail = `banned-${crypto.randomUUID()}@example.com`;
    await saveUser(env, {
      id: crypto.randomUUID(),
      username: `ban_${crypto.randomUUID().slice(0, 8)}`,
      email: bannedEmail,
      password: pwd,
      status: 'banned',
      emailVerified: false,
      uploadLimit: null,
      tokenVersion: 0,
    });
    const bannedCode = await createVerificationCode(env, bannedEmail, 'verify');
    const bannedRes = await post('/api/auth/verify-code', { email: bannedEmail, code: bannedCode });
    expect(bannedRes.status).toBe(403);

    const verifiedEmail = `verified-${crypto.randomUUID()}@example.com`;
    await saveUser(env, {
      id: crypto.randomUUID(),
      username: `ver_${crypto.randomUUID().slice(0, 8)}`,
      email: verifiedEmail,
      password: pwd,
      status: 'active',
      emailVerified: true,
      uploadLimit: null,
      tokenVersion: 0,
    });
    const verifiedCode = await createVerificationCode(env, verifiedEmail, 'verify');
    const verifiedRes = await post('/api/auth/verify-code', { email: verifiedEmail, code: verifiedCode });
    expect(verifiedRes.status).toBe(400);
    expect(String((await verifiedRes.json()).error || '')).toMatch(/已完成验证/);
  });

  it('verify-code 归一化大小写邮箱并完成待注册建号', async () => {
    const email = `case-${crypto.randomUUID()}@example.com`;
    const username = `u_${crypto.randomUUID().slice(0, 8)}`;
    const pwd = await hashPassword('test-only-password');
    await kvPut(env, `pendingreg:${email}`, {
      username,
      email,
      password: pwd,
      expiresAt: Date.now() + 30 * 60 * 1000,
    }, { expirationTtl: 1800 });
    const code = await createVerificationCode(env, email, 'verify');

    const res = await post('/api/auth/verify-code', {
      email: `  ${email.toUpperCase()}  `,
      username,
      code,
    });
    const body = await res.json();
    expect(res.status).toBe(200);
    expect(body.token).toEqual(expect.any(String));
    expect(body.user.username).toBe(username);
    expect(body.user.emailVerified).toBe(true);
  });
});
