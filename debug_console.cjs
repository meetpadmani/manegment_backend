const puppeteer = require('puppeteer');

(async () => {
    try {
        const browser = await puppeteer.launch();
        const page = await browser.newPage();
        
        const logs = [];
        page.on('console', msg => logs.push(`[${msg.type()}] ${msg.text()}`));
        page.on('pageerror', err => logs.push(`[PAGE_ERROR] ${err.message}`));
        
        await page.goto('http://localhost:5173/app/orders', { waitUntil: 'networkidle0', timeout: 15000 });
        
        console.log("== CONSOLE LOGS ==");
        console.log(logs.join('\n'));
        console.log("==================");
        
        await browser.close();
    } catch (e) {
        console.error("Puppeteer Error:", e);
        process.exit(1);
    }
})();
