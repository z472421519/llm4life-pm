import { existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { chromium } from 'playwright';

const dashboardUrl = process.env.DASHBOARD_URL || 'http://127.0.0.1:3000';
const expectedDashboardProject = process.env.EXPECTED_DASHBOARD_PROJECT || 'SPEED';
const expectedDashboardTitle = process.env.EXPECTED_DASHBOARD_TITLE || 'SPEED Evaluation Progress';
const expectedDashboardAnchor = process.env.EXPECTED_DASHBOARD_ANCHOR || '#benchmark-byteorder';
const macChrome = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const executablePath = process.env.CHROME_PATH || (existsSync(macChrome) ? macChrome : undefined);
const viewports = [
  { name: 'ipad-portrait', width: 768, height: 1024, mobile: true },
  { name: 'ipad-landscape', width: 1024, height: 768, mobile: true },
  { name: 'desktop', width: 1440, height: 900, mobile: false },
];

const browser = await chromium.launch({ headless: true, executablePath });

try {
  for (const viewport of viewports) {
    const context = await browser.newContext({
      viewport: { width: viewport.width, height: viewport.height },
      deviceScaleFactor: 1,
      hasTouch: viewport.mobile,
      isMobile: viewport.mobile,
    });
    const page = await context.newPage();
    const browserErrors = [];
    page.on('pageerror', error => browserErrors.push(error.message));

    await page.goto(dashboardUrl, { waitUntil: 'networkidle' });
    await page.locator('.dashboard').waitFor();
    await assertLayout(page, viewport.name, '.dashboard-title');
    const collapseButton = page.locator('.collapse-btn');
    await collapseButton.click();
    await page.locator('.todo-collapsed-summary').waitFor();
    await page.reload({ waitUntil: 'networkidle' });
    await page.locator('.todo-collapsed-summary').waitFor();
    await page.locator('.collapse-btn').click();
    await page.locator('.todo-project-groups').waitFor();

    const todoGroups = page.locator('.todo-project-group');
    for (let index = 0; index < await todoGroups.count(); index += 1) {
      const rowCount = await todoGroups.nth(index).locator('.todo-row').count();
      if (rowCount > 1) throw new Error(`${viewport.name}: collapsed Todo group shows ${rowCount} rows`);
    }
    const expandAll = page.locator('.todo-expand-all');
    if (await expandAll.count()) {
      await expandAll.click();
      for (let index = 0; index < await todoGroups.count(); index += 1) {
        const group = todoGroups.nth(index);
        const total = Number(await group.getAttribute('data-total'));
        const rowCount = await group.locator('.todo-row').count();
        if (rowCount !== total) throw new Error(`${viewport.name}: expanded Todo group shows ${rowCount}/${total} rows`);
      }
      await expandAll.click();
    }
    const expandableGroup = page.locator('.todo-project-group:has(.todo-group-toggle)').first();
    if (await expandableGroup.count()) {
      const total = Number(await expandableGroup.getAttribute('data-total'));
      await expandableGroup.locator('.todo-group-toggle').click();
      if (await expandableGroup.locator('.todo-row').count() !== total) {
        throw new Error(`${viewport.name}: per-project Todo expansion did not show all rows`);
      }
      await expandableGroup.locator('.todo-group-toggle').click();

      const projectName = await expandableGroup.getAttribute('data-todo-project');
      if (projectName) {
        await page.locator('.search-field input').fill(projectName);
        const searchedGroup = page.locator('.todo-project-group', { hasText: projectName });
        if (await searchedGroup.locator('.todo-row').count() !== total) {
          throw new Error(`${viewport.name}: Todo search did not reveal all matching project rows`);
        }
        await page.locator('.search-field input').fill('');
      }
    }

    if (await page.locator('.archived-tag').count()) {
      throw new Error(`${viewport.name}: archived project is visible in the active project list`);
    }
    const closedToggle = page.locator('.quiet-toggle');
    await closedToggle.click();
    const archivedCards = page.locator('.project-card:has(.archived-tag)');
    for (let index = 0; index < await archivedCards.count(); index += 1) {
      const projectName = (await archivedCards.nth(index).locator('h3').textContent())?.trim();
      if (projectName && await page.locator('.todo-project-group', { hasText: projectName }).count()) {
        throw new Error(`${viewport.name}: archived project ${projectName} is still present in Todo`);
      }
    }
    await closedToggle.click();

    await verifyProjectHtml(page, viewport.name);

    await page.screenshot({
      path: path.join(tmpdir(), `project-dashboard-${viewport.name}.png`),
      fullPage: true,
    });

    const firstProject = page.locator('.project-card').first();
    if (await firstProject.count()) {
      await firstProject.click();
      await page.locator('.project-detail').waitFor();
      const scrollTop = await page.evaluate(() => window.scrollY);
      if (scrollTop !== 0) throw new Error(`${viewport.name}: project detail did not reset scroll position`);
      await assertLayout(page, `${viewport.name} project detail`, '.detail-title-block');
      await page.screenshot({
        path: path.join(tmpdir(), `project-detail-${viewport.name}.png`),
        fullPage: true,
      });
    }

    if (browserErrors.length > 0) {
      throw new Error(`${viewport.name}: browser errors: ${browserErrors.join(' | ')}`);
    }
    await context.close();
    console.log(`PASS ${viewport.name}`);
  }
} finally {
  await browser.close();
}

async function assertLayout(page, label, titleSelector) {
  const result = await page.evaluate(selector => {
    const root = document.documentElement;
    const nav = document.querySelector('.top-nav')?.getBoundingClientRect();
    const title = document.querySelector(selector)?.getBoundingClientRect();
    const overlaps = Boolean(nav && title
      && nav.left < title.right
      && nav.right > title.left
      && nav.top < title.bottom
      && nav.bottom > title.top);
    return {
      pageOverflow: root.scrollWidth > root.clientWidth + 1,
      overlaps,
      titleVisible: Boolean(title && title.width > 0 && title.height > 0),
    };
  }, titleSelector);

  if (result.pageOverflow) throw new Error(`${label}: page has horizontal overflow`);
  if (result.overlaps) throw new Error(`${label}: navigation overlaps the page title`);
  if (!result.titleVisible) throw new Error(`${label}: page title is not visible`);
}

async function verifyProjectHtml(page, label) {
  const search = page.locator('.search-field input');
  await search.fill(expectedDashboardProject);
  const projectCard = page.locator('.project-card', { hasText: expectedDashboardProject }).first();

  if (!await projectCard.count()) {
    throw new Error(`${label}: expected dashboard project ${expectedDashboardProject} is missing`);
  }

  await projectCard.click();
  await page.locator('.project-detail').waitFor();
  await page.getByRole('button', { name: /^HTML/ }).click();
  await page.locator('.html-browser').waitFor();

  const htmlSearch = page.locator('.html-search-field input');
  if (!await htmlSearch.count()) {
    throw new Error(`${label}: ${expectedDashboardProject} has no manifest-indexed HTML files`);
  }

  await htmlSearch.fill(expectedDashboardTitle);
  const fileButton = page.locator('.html-file-list button', { hasText: expectedDashboardTitle }).first();
  if (!await fileButton.count()) {
    throw new Error(`${label}: ${expectedDashboardTitle} is missing from the HTML index`);
  }
  await fileButton.click();

  const iframe = page.locator('.html-preview iframe');
  await iframe.waitFor();
  const frameBody = page.frameLocator('.html-preview iframe').locator('body');
  await frameBody.waitFor();
  await page.frameLocator('.html-preview iframe').locator('h1').first().waitFor();
  const bodyBox = await frameBody.boundingBox();
  const bodyText = (await frameBody.innerText()).trim();
  if (!bodyBox || bodyBox.width < 1 || bodyBox.height < 1 || bodyText.length < 20) {
    throw new Error(`${label}: ${expectedDashboardTitle} preview is blank`);
  }

  const sourceHash = await page.frameLocator('.html-preview iframe')
    .locator('meta[name="generator-source-sha256"]')
    .getAttribute('content');
  if (!sourceHash || !/^[a-f0-9]{64}$/.test(sourceHash)) {
    throw new Error(`${label}: dashboard generator source hash is missing or malformed`);
  }

  const flowTarget = page.frameLocator('.html-preview iframe')
    .locator(`a.flow-node[href="${expectedDashboardAnchor}"]`)
    .first();
  if (!await flowTarget.count()) {
    throw new Error(`${label}: dashboard flow anchor ${expectedDashboardAnchor} is missing`);
  }
  await flowTarget.click();
  const activeHash = await frameBody.evaluate(() => window.location.hash);
  if (activeHash !== expectedDashboardAnchor) {
    throw new Error(`${label}: flow block did not navigate to ${expectedDashboardAnchor}`);
  }

  await waitForFrameTheme(frameBody, 'light', label);
  await page.getByRole('button', { name: '切换到深色模式' }).click();
  await waitForFrameTheme(frameBody, 'dark', label);
  await page.frameLocator('.html-preview iframe').locator('#theme-toggle').click();
  await page.getByRole('button', { name: '切换到深色模式' }).waitFor();
  const outerDark = await page.evaluate(() => document.documentElement.classList.contains('dark'));
  if (outerDark) {
    throw new Error(`${label}: iframe theme change did not update the outer dashboard`);
  }

  await assertLayout(page, `${label} HTML browser`, '.detail-title-block');
  await page.getByRole('button', { name: '隐藏顶部栏' }).click();
  await page.locator('.project-detail.html-focus-mode').waitFor();
  await page.frameLocator('.html-preview iframe').locator('h1').first().waitFor();
  const restoreBox = await page.locator('.html-focus-restore').boundingBox();
  const iframeThemeBox = await page.frameLocator('.html-preview iframe').locator('#theme-toggle').boundingBox();
  if (!restoreBox || !iframeThemeBox) {
    throw new Error(`${label}: focus-mode controls are not visible`);
  }
  if (boxesOverlap(restoreBox, iframeThemeBox)) {
    throw new Error(`${label}: outer restore control overlaps the iframe theme control`);
  }
  const focusLayout = await page.evaluate(() => {
    const detail = document.querySelector('.project-detail')?.getBoundingClientRect();
    const header = document.querySelector('.detail-header');
    const htmlToolbar = document.querySelector('.html-browser-toolbar');
    const fileList = document.querySelector('.html-file-list');
    const previewPath = document.querySelector('.html-preview-path');
    const preview = document.querySelector('.html-preview iframe')?.getBoundingClientRect();
    return {
      coversViewport: Boolean(detail
        && Math.abs(detail.top) < 1
        && Math.abs(detail.left) < 1
        && Math.abs(detail.width - window.innerWidth) < 1
        && Math.abs(detail.height - window.innerHeight) < 1),
      headerHidden: Boolean(header && getComputedStyle(header).display === 'none'),
      controlsHidden: Boolean(htmlToolbar
        && fileList
        && previewPath
        && getComputedStyle(htmlToolbar).display === 'none'
        && getComputedStyle(fileList).display === 'none'
        && getComputedStyle(previewPath).display === 'none'),
      previewFillsViewport: Boolean(preview
        && Math.abs(preview.top) < 1
        && Math.abs(preview.left) < 1
        && Math.abs(preview.width - window.innerWidth) < 1
        && Math.abs(preview.height - window.innerHeight) < 1),
    };
  });
  if (!focusLayout.coversViewport || !focusLayout.headerHidden || !focusLayout.controlsHidden || !focusLayout.previewFillsViewport) {
    throw new Error(`${label}: HTML focus mode did not maximize the preview`);
  }
  await page.screenshot({
    path: path.join(tmpdir(), `project-dashboard-html-focus-${label}.png`),
    fullPage: false,
  });
  await page.getByRole('button', { name: '恢复顶部栏' }).click();
  await page.locator('.project-detail:not(.html-focus-mode)').waitFor();
  await page.frameLocator('.html-preview iframe').locator('h1').first().waitFor();
  await page.screenshot({
    path: path.join(tmpdir(), `project-dashboard-html-${label}.png`),
    fullPage: false,
  });
  await page.getByRole('button', { name: '返回项目看板' }).click();
  await page.locator('.dashboard').waitFor();
  await search.fill('');
}

async function waitForFrameTheme(bodyLocator, expectedTheme, label) {
  const deadline = Date.now() + 3000;
  while (Date.now() < deadline) {
    if (await bodyLocator.getAttribute('data-theme') === expectedTheme) return;
    await new Promise(resolve => setTimeout(resolve, 50));
  }
  throw new Error(`${label}: iframe theme did not become ${expectedTheme}`);
}

function boxesOverlap(left, right) {
  return left.x < right.x + right.width
    && left.x + left.width > right.x
    && left.y < right.y + right.height
    && left.y + left.height > right.y;
}
