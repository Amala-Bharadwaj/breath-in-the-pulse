const scrollTo = (page, selector) => page.evaluate(s => document.querySelector(s).scrollIntoView({ behavior: "smooth", block: "start" }), selector);
const hoverPoints = async (page, indices, pause = 900) => {
  for (const i of indices) {
    await page.locator('#timeline circle[r="12"]').nth(i).hover();
    await page.waitForTimeout(pause);
  }
};
const firstAbstained = page => page.evaluate(() => [...document.querySelectorAll('#timeline circle[r="5"]')].findIndex(c => c.getAttribute("fill") === "#fff"));

export default {
  title: "Breath in the Pulse (AI for Medicine)",
  root: "../docs",
  settle: 2000,
  scenes: [
    {
      seconds: 13,
      say: "Respiratory rate is the vital sign most often missed on hospital wards. But almost every patient already wears a pulse oximeter. Breath in the Pulse turns that oximeter's waveform into a breathing rate, and tells you when not to trust it.",
      action: async page => { await page.selectOption("#patient", "12"); },
    },
    {
      seconds: 17,
      say: "This is the input: the raw oximeter waveform. Each breath leaves three traces in it. The baseline drifts, the pulse gets bigger and smaller, and the heartbeat speeds up and slows down.",
      action: async page => { await scrollTo(page, "#ppg"); await page.evaluate(() => window.scrollBy({ top: -120, behavior: "smooth" })); },
    },
    {
      seconds: 17,
      say: "Breath in the Pulse measures the rhythm of each one in 32-second windows, and a gradient-boosted model combines them into one rate. Black is the human-annotated truth, blue is Breath in the Pulse, and orange is the hospital's own chest-impedance monitor.",
      action: async page => { await page.evaluate(() => window.scrollTo({ top: 0, behavior: "smooth" })); await page.waitForTimeout(900); await scrollTo(page, ".card"); await page.waitForTimeout(800); await hoverPoints(page, [3, 8, 14, 20]); },
    },
    {
      seconds: 14,
      say: "A second model predicts how wrong each estimate is likely to be. When that predicted error is too high, Breath in the Pulse abstains instead of guessing. Those are the hatched windows.",
      action: async page => {
        await page.selectOption("#patient", "35");
        await page.waitForTimeout(1200);
        const i = await firstAbstained(page);
        if (i >= 0) await hoverPoints(page, [i], 3000);
      },
    },
    {
      seconds: 21,
      say: "Everything here is from 13 patients held out from all design work. When Breath in the Pulse answers, about 80 percent of the time, it's off by 1.4 breaths per minute. That's close to the bedside monitor's 1.3, using only the oximeter. Answering every time, it's 2.1. The common rule of abstaining when the three signals disagree did worse.",
      action: async page => { await page.mouse.move(5, 5); await scrollTo(page, "#split"); },
    },
    {
      seconds: 19,
      say: "And here's where it fails. It's accurate between 12 and 20 breaths a minute, but it misses fast breathing. It caught 1 of the 9 fast-breathing windows it answered, against 90 percent for the monitor. Mostly it abstains there, which is safer than guessing. But it is not an alarm.",
      action: async page => { await scrollTo(page, "#risk"); await page.evaluate(() => window.scrollBy({ top: -90, behavior: "smooth" })); },
    },
    {
      seconds: 14,
      say: "This is that patient: breathing at 22 to 25, and Breath in the Pulse pulled toward normal. The first fix I'd try is training that doesn't drown rare fast rates in normal ones.",
      action: async page => { await page.evaluate(() => window.scrollTo({ top: 0, behavior: "smooth" })); await page.selectOption("#patient", "24"); await page.waitForTimeout(800); await scrollTo(page, ".card"); },
    },
    {
      seconds: 11,
      say: "Who benefits and who could be harmed, the limitations, and the full evaluation are in the repo. It reruns in under a minute.",
      action: async page => { await page.evaluate(() => window.scrollTo({ top: document.body.scrollHeight, behavior: "smooth" })); },
    },
  ],
};
