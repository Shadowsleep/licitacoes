const assert = require('node:assert/strict');
const { spawn } = require('node:child_process');
const { chromium } = require('playwright');

async function testCadastro(baseUrl) {
  const browser = await chromium.launch({ channel: process.env.PLAYWRIGHT_CHANNEL || undefined });
  const results = [];
  const check = (name, actual, expected) => {
    assert.equal(actual, expected, name);
    results.push(name);
  };
  try {
    const p = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
    p.setDefaultTimeout(7000);
    const errors = [];
    p.on('pageerror', error => errors.push(error.message));
    await p.goto(baseUrl, { waitUntil: 'domcontentloaded' });
    check('24 exemplos iniciais', await p.locator('#result-count').innerText(), '24');
    check('6 categorias', await p.locator('[data-category]').count(), 6);
    for (const category of ['cleaning', 'construction', 'health', 'technology', 'food', 'services']) {
      await p.locator(`[data-category="${category}"]`).click();
      check(`4 exemplos em ${category}`, await p.locator('#result-count').innerText(), '4');
      await p.locator(`[data-category="${category}"]`).click();
    }
    await p.locator('[data-view="new-tender"]').click();
    const form = p.locator('#tender-form');
    check('Título já preenchido', (await form.locator('[name="title"]').inputValue()).length > 0, true);
    check('Descrição já preenchida', (await form.locator('[name="description"]').inputValue()).length > 0, true);
    await form.locator('[name="title"]').fill('');
    await form.locator('button[type="submit"]').click();
    check('Campo obrigatório bloqueia salvamento', await form.locator('[name="title"]').evaluate(el => !el.validity.valid), true);
    await p.locator('#reset-tender').click();
    await form.locator('[name="value"]').fill('-1');
    await form.locator('button[type="submit"]').click();
    check('Valor negativo bloqueia salvamento', await form.locator('[name="value"]').evaluate(el => !el.validity.valid), true);
    await p.locator('#reset-tender').click();
    const title = 'Exemplo QA <img src=x onerror="window.__qaXss=1">';
    await form.locator('[name="title"]').fill(title);
    await form.locator('[name="agency"]').fill('Órgão fictício <svg onload="window.__qaXss=1">');
    await form.locator('[name="city"]').fill('Brasília');
    await form.locator('[name="uf"]').selectOption('DF');
    await form.locator('[name="category"]').selectOption('technology');
    await form.locator('[name="value"]').fill('123456.78');
    await form.locator('[name="date"]').fill('2026-12-15');
    await form.locator('[name="time"]').fill('10:30');
    await form.locator('[name="uasg"]').fill('0006981443184086362915');
    await form.locator('[name="capag"]').selectOption('B+');
    await form.locator('[name="startsAt"]').fill('2026-12-09T08:30:05');
    await form.locator('[name="endsAt"]').fill('2026-12-08T13:45:20');
    await p.locator('#preview-tender').click();
    check('Prazo invertido impede a prévia', await p.locator('#tender-form-error').isVisible(), true);
    await form.locator('[name="endsAt"]').fill('2026-12-14T13:45:20');
    await form.locator('[name="publishedAt"]').fill('2026-12-08T16:02:25');
    await form.locator('[name="sentAt"]').fill('2026-12-09T10:07:41');
    await p.locator('#add-tender-item').click();
    await form.locator('[name="item-1-group"]').fill('Grupo 2');
    await form.locator('[name="item-1-number"]').fill('2');
    await form.locator('[name="item-1-description"]').fill('Serviço complementar');
    await form.locator('[name="item-1-exclusive"]').selectOption('true');
    await form.locator('[name="item-1-quantity"]').fill('2.5');
    await form.locator('[name="item-1-total"]').fill('7000');
    await p.locator('#add-tender-item').click();
    await form.getByRole('button', { name: 'Remover item 3' }).click();
    check('Inclusão e remoção de itens', await form.locator('.tender-item').count(), 2);
    check('Prévia ao vivo atualiza o item', await p.locator('#tender-live-preview').getByText('Serviço complementar').count(), 1);
    await p.locator('#preview-tender').click();
    check('Prévia abre dialog', await p.locator('#modal').evaluate(el => el.open), true);
    check('Prévia não cria HTML do usuário', await p.locator('#modal img').count(), 0);
    check('Prévia mostra a UASG com zeros à esquerda', await p.locator('#modal').getByText('0006981443184086362915').count(), 1);
    check('Prévia mostra a CAPAG', await p.locator('#modal').getByText('B+', { exact: true }).count(), 1);
    check('Prévia mostra data final com segundos', await p.locator('#modal').getByText('14/12/2026 às 13:45:20').count(), 1);
    await p.keyboard.press('Escape');
    check('Escape preserva formulário', await form.locator('[name="title"]').inputValue(), title);
    await form.locator('button[type="submit"]').click();
    if (await p.locator('#modal').evaluate(el => el.open)) await p.keyboard.press('Escape');
    await p.locator('[data-view="opportunities"]').click();
    await p.locator('#search').fill('Exemplo QA');
    check('Cadastro aparece na busca', await p.locator('#result-count').innerText(), '1');
    check('Título renderizado como texto', await p.locator('#results h3').innerText(), title);
    check('Sem imagem injetada na lista', await p.locator('#results img').count(), 0);
    await p.locator('#results [data-detail]').click();
    check('Sem HTML injetado nos detalhes', await p.locator('#modal img').count(), 0);
    check('Script de usuário não executado', await p.evaluate(() => window.__qaXss === undefined), true);
    await p.keyboard.press('Escape');
    await p.locator('#results [data-favorite]').click();
    await p.reload({ waitUntil: 'domcontentloaded' });
    check('Cadastro persiste após recarga', await p.locator('#result-count').innerText(), '25');
    await p.locator('[data-view="favorites"]').click();
    check('Favorito local persiste', await p.locator('#alternate-view .tender-card').count(), 1);
    await p.locator('#alternate-view [data-detail]').click();
    const modal = p.locator('#modal');
    check('Data inicial persiste', await modal.getByText('09/12/2026 às 08:30:05').count(), 1);
    check('Data da publicação persiste', await modal.getByText('08/12/2026 às 16:02:25').count(), 1);
    check('Data de envio persiste', await modal.getByText('09/12/2026 às 10:07:41').count(), 1);
    check('Item adicional persiste', await modal.getByText('Serviço complementar').count(), 1);
    check('Grupo do item persiste', await modal.getByText('Grupo 2').count(), 1);
    check('Exclusividade do item persiste', await modal.getByText('Sim', { exact: true }).count(), 1);
    check('Quantidade fracionária persiste', await modal.getByText('2,5', { exact: true }).count(), 1);
    check('Valor total do item persiste', await modal.getByText(/R\$\s*7\.000,00/).count(), 1);
    await p.keyboard.press('Escape');
    await p.setViewportSize({ width: 390, height: 844 });
    await p.reload({ waitUntil: 'domcontentloaded' });
    await p.locator('#menu-toggle').click();
    await p.locator('[data-view="new-tender"]').click();
    const overflow = await p.evaluate(() =>
      document.documentElement.scrollWidth > innerWidth
        ? { width: document.documentElement.scrollWidth, elements: [...document.body.querySelectorAll('*')]
          .filter(el => el.getBoundingClientRect().left + el.scrollWidth > innerWidth + 1)
          .slice(0, 16).map(el => [el.id || el.className || el.tagName, el.scrollWidth, el.clientWidth]) }
        : null);
    check(`Cadastro cabe no mobile${overflow ? ' (' + JSON.stringify(overflow) + ')' : ''}`, overflow, null);
    check('Formulário visível no mobile', await form.isVisible(), true);
    await p.locator('#preview-tender').click();
    check('Prévia dos itens cabe no mobile', await modal.evaluate(el => el.scrollWidth <= el.clientWidth), true);
    await p.evaluate(() => {
      const [record] = JSON.parse(localStorage.getItem('licitaradar.tenders'));
      const { uasg, capag, startsAt, endsAt, publishedAt, sentAt, items, ...legacy } = record;
      localStorage.setItem('licitaradar.tenders', JSON.stringify([{ ...legacy, title: 'Cadastro antigo' }]));
    });
    await p.reload({ waitUntil: 'domcontentloaded' });
    await p.locator('#search').fill('Cadastro antigo');
    check('Cadastro antigo continua disponível', await p.locator('#result-count').innerText(), '1');
    await p.locator('#results [data-detail]').click();
    check('Detalhe antigo abre sem dados adicionais', await modal.getByText('Cadastro antigo', { exact: true }).count(), 1);
    check('Sem erros JavaScript', errors.length, 0);
    return { passed: results.length, checks: results };
  } finally {
    await browser.close();
  }
}

async function main() {
  const server = spawn(process.execPath, ['server.mjs'], {
    env: { ...process.env, PORT: '0' },
    stdio: ['ignore', 'pipe', 'inherit'],
  });
  try {
    const baseUrl = await new Promise((resolve, reject) => {
      server.once('error', reject);
      server.once('exit', code => reject(new Error(`Servidor encerrou com código ${code}`)));
      let output = '';
      server.stdout.on('data', chunk => {
        output += chunk;
        const address = output.match(/http:\/\/localhost:\d+/);
        if (address) resolve(address[0].replace('localhost', '127.0.0.1'));
      });
    });
    const { passed, checks } = await testCadastro(baseUrl);
    console.log(checks.map(name => `✓ ${name}`).join('\n'));
    console.log(`\n${passed} verificações aprovadas no Playwright.`);
  } finally {
    server.kill();
  }
}

main().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
