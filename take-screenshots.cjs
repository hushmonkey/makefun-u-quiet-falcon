const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');

const shots = [
  { name: '1-start.jpg', query: '?shot=start&seed=1' },
  { name: '2-play.jpg', query: '?shot=play&seed=1' },
  { name: '3-end.jpg', query: '?shot=end&seed=1' },
  { name: '4-victory.jpg', query: '?shot=victory&seed=1' }
];

const baseUrl = 'http://localhost:8080';
const outDir = path.join(__dirname, 'screenshots');

async function takeScreenshot(page, shotName, query) {
  const url = baseUrl + query;
  console.log(`Loading ${url}...`);
  
  // Capture console messages
  page.on('console', msg => console.log(`BROWSER [${msg.type()}]:`, msg.text()));
  page.on('pageerror', err => {
    console.log('BROWSER ERROR:', err.message);
    console.log('BROWSER ERROR STACK:', err.stack);
  });
  
  await page.goto(url, { waitUntil: 'networkidle' });
  
  // Wait for the game to signal it's ready for screenshot
  try {
    await page.waitForFunction(() => window.__shotReady === true, { timeout: 30000 });
  } catch (e) {
    // Check if there was an error
    const error = await page.evaluate(() => window.__lastError);
    if (error) console.log('Game error:', error);
    throw e;
  }
  
  // Give it a moment to fully render
  await page.waitForTimeout(500);
  
  // Take screenshot of the canvas element
  const canvas = await page.$('#game');
  if (!canvas) {
    throw new Error('Canvas not found');
  }
  
  await canvas.screenshot({ path: path.join(outDir, shotName), type: 'jpeg', quality: 80 });
  console.log(`Saved ${shotName}`);
  
  // Reset for next shot
  await page.evaluate(() => { window.__shotReady = false; });
}

async function main() {
  // Ensure output directory exists
  if (!fs.existsSync(outDir)) {
    fs.mkdirSync(outDir, { recursive: true });
  }
  
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  
  try {
    for (const shot of shots) {
      await takeScreenshot(page, shot.name, shot.query);
    }
  } finally {
    await browser.close();
  }
  
  console.log('All screenshots captured!');
}

main().catch(err => {
  console.error(err);
  process.exit(1);
});