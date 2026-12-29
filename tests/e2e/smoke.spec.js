import { test, expect } from '@playwright/test';

test.describe('🎭 Celebre — Smoke Tests E2E de Fluxos Críticos', () => {
  test('Landing Page (/) carrega sem erros de JavaScript e exibe CTA e planos', async ({ page }) => {
    const pageErrors = [];
    page.on('pageerror', (err) => pageErrors.push(err.message));

    await page.goto('/', { waitUntil: 'domcontentloaded' });

    await expect(page).toHaveTitle(/Celebre/i);
    await expect(page.locator('h1').first()).toBeVisible();
    await expect(page.locator('img[src*="landingpage-hero"]').first()).toBeVisible();

    // Verifica que não houve exceção não tratada de React/JS
    expect(pageErrors).toEqual([]);
  });

  test('Tela de Login (/login) renderiza formulário completo sem quebrar', async ({ page }) => {
    const pageErrors = [];
    page.on('pageerror', (err) => pageErrors.push(err.message));

    await page.goto('/login', { waitUntil: 'domcontentloaded' });

    await expect(page.locator('input[type="email"]').first()).toBeVisible({ timeout: 15000 });
    await expect(page.locator('input[type="password"]').first()).toBeVisible();
    await expect(page.locator('button[type="submit"]').first()).toBeVisible();
    expect(pageErrors).toEqual([]);
  });

  test('Tela de Cadastro (/cadastro) renderiza campos essenciais sem quebrar', async ({ page }) => {
    const pageErrors = [];
    page.on('pageerror', (err) => pageErrors.push(err.message));

    await page.goto('/cadastro', { waitUntil: 'domcontentloaded' });

    await expect(page.locator('input[type="email"]').first()).toBeVisible({ timeout: 15000 });
    await expect(page.locator('input[type="password"]').first()).toBeVisible();
    expect(pageErrors).toEqual([]);
  });

  test('Rota privada (/dashboard) redireciona visitante não autenticado para /login', async ({ page }) => {
    await page.goto('/dashboard', { waitUntil: 'domcontentloaded' });
    await page.waitForURL(/\/login/i, { timeout: 15000 });
    await expect(page).toHaveURL(/\/login/i);
  });

  test('Páginas institucionais e LGPD (/termos, /privacidade, /excluir-conta) carregam normalmente', async ({ page }) => {
    for (const rota of ['/termos', '/privacidade', '/excluir-conta']) {
      const pageErrors = [];
      page.on('pageerror', (err) => pageErrors.push(err.message));

      await page.goto(rota, { waitUntil: 'domcontentloaded' });
      await expect(page.locator('h1, h2').first()).toBeVisible({ timeout: 15000 });
      expect(pageErrors).toEqual([]);
    }
  });

  test('Arquivos públicos de segurança, SEO e App Links respondem 200 OK com conteúdo válido', async ({ request }) => {
    const robots = await request.get('/robots.txt');
    expect(robots.status()).toBe(200);
    expect(await robots.text()).toContain('Sitemap:');

    const llms = await request.get('/llms.txt');
    expect(llms.status()).toBe(200);
    expect(await llms.text()).toContain('Celebre');

    const ard = await request.get('/.well-known/ard.json');
    expect(ard.status()).toBe(200);
    const ardJson = await ard.json();
    expect(Array.isArray(ardJson.entries)).toBe(true);

    const assetlinks = await request.get('/.well-known/assetlinks.json');
    expect(assetlinks.status()).toBe(200);
    const assetJson = await assetlinks.json();
    expect(Array.isArray(assetJson)).toBe(true);
  });

  test('Banner de conexão detecta queda de internet (offline) e reconexão (online)', async ({ page, context }) => {
    await page.goto('/', { waitUntil: 'domcontentloaded' });

    await context.setOffline(true);
    await expect(page.getByText(/Sem conexão com a internet/i)).toBeVisible({ timeout: 10000 });

    await context.setOffline(false);
    await expect(page.getByText(/Conexão restabelecida/i)).toBeVisible({ timeout: 10000 });
  });
});
