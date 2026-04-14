const puppeteer = require('puppeteer');

(async () => {
    try {
        const browser = await puppeteer.launch();
        const page = await browser.newPage();
        
        await page.goto('http://localhost:5173/app/orders', { waitUntil: 'networkidle0', timeout: 15000 });
        
        const html = await page.evaluate(() => document.body.innerHTML);
        console.log("== HTML ==");
        console.log(html.substring(0, 2000));
        console.log("==================");
        
        await browser.close();
    } catch (e) {
        console.error("Puppeteer Error:", e);
        process.exit(1);
    }
})();
