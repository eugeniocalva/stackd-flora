// Taps through the app on GitHub's pretend iPhone, because nothing else there can (.github/workflows/iphone.yml
// puts it in the page; no other build has it). It only runs when the app is started with a step to do:
// "added" adds a plant with a photo and notes that it got water, every other step expects to find that plant again,
// but "recognised" only asks the plant model what is on four photos of the library.
// "restarted" is the last one: it also draws a card and saves a backup, which leaves the share sheet open.
(async () => {
  const { Filesystem, PlantWeather, Preferences } = window.Capacitor.Plugins;
  const step = (await Preferences.get({ key: 'trial' })).value;
  if (!step) return;

  const seconds = () => `${Math.round(performance.now() / 100) / 10} s`;
  const faults = []; // what the app itself may not show
  addEventListener('securitypolicyviolation', ({ effectiveDirective, blockedURI }) => faults.push(`${effectiveDirective} refused ${blockedURI}`));
  addEventListener('error', ({ message }) => faults.push(message));
  addEventListener('unhandledrejection', ({ reason }) => faults.push(String(reason)));

  async function until(what, find) {
    const start = seconds();
    for (let i = 0; i < 600; i++) { // a minute: GitHub's Macs can be slow
      const found = find();
      if (found) return found;
      await new Promise((done) => setTimeout(done, 100));
    }
    const text = document.body.innerText.replace(/\s+/g, ' ');
    throw new Error(`no ${what} from ${start} to ${seconds()} on: ${text.slice(0, 200)} ... ${text.slice(-300)}`);
  }
  const tap = async (name) =>
    (await until(name, () => [...document.querySelectorAll('button')].findLast((one) => (one.ariaLabel ?? one.textContent).trim() === name && one.ariaDisabled !== 'true'))).click();
  const see = (part) => until(part, () => document.querySelector(part));

  async function add() {
    await tap('Add a plant');
    const search = await see('dialog input[type=search]');
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(search, 'monstera deliciosa');
    search.dispatchEvent(new Event('input', { bubbles: true }));
    (await see('dialog [data-opens=monstera-deliciosa]')).click();
    for (const chip of ['Living room', '11 to 17 cm', 'Terracotta']) await tap(chip);
    const files = new DataTransfer();
    const file = new File([await (await fetch('/plants/monstera-deliciosa.webp')).blob()], 'photo.webp', { type: 'image/webp' });
    files.items.add(file);
    const photo = await see('dialog input[type=file]');
    photo.files = files.files;
    photo.dispatchEvent(new Event('change', { bubbles: true }));
    await see('dialog img[src^="data:image/jpeg"]').catch(async ({ message }) => {
      throw new Error(`${message}. The same photo step by step: ${await stepByStep(file)}`);
    });
    await tap('Save');
  }

  /** What src/store/photos.ts does with a photo, saying how far it gets. */
  async function stepByStep(file) {
    const said = [`${file.size} bytes at ${seconds()}`];
    try {
      const image = new Image();
      said.push(await new Promise((done) => {
        image.onload = () => done(`opened ${image.naturalWidth} x ${image.naturalHeight}`);
        image.onerror = () => done('refused to open');
        setTimeout(() => done('did not open in 30 s'), 30_000);
        image.src = URL.createObjectURL(file);
      }), seconds());
      const canvas = Object.assign(document.createElement('canvas'), { width: 288, height: 288 });
      canvas.getContext('2d').drawImage(image, 0, 0, 288, 288);
      said.push(`drawn as ${canvas.toDataURL('image/jpeg', 0.82).slice(0, 40)}`, seconds());
    } catch (error) {
      said.push(String(error));
    }
    return said.join(', ');
  }

  /** The names the model gives, how sure it is, and how long it takes. */
  async function recognise() {
    const start = performance.now();
    const eye = await (await import('/recognise/eye.js')).openEye();
    const said = [`ready in ${Math.round(performance.now() - start)} ms`];
    for (const [id, name] of [['zamioculcas-zamiifolia', 'Zamioculcas zamiifolia'], ['ficus-lyrata', 'Ficus lyrata'], ['pilea-peperomioides', 'Pilea peperomioides'], ['aloe-vera', 'Aloe vera']]) {
      const photo = new Image();
      photo.src = `/plants/${id}.webp`;
      await photo.decode();
      const before = performance.now();
      const shares = eye.name(await eye.look(photo));
      const best = shares.indexOf(Math.max(...shares));
      said.push(`${eye.names[best]} ${shares[best].toFixed(3)} in ${Math.round(performance.now() - before)} ms`);
      if (eye.names[best] !== name) throw new Error(`${name} was not recognised: ${said.join(', ')}`);
    }
    eye.close();
    return said.join(', ');
  }

  /** Slides the plant's page out and in ten times. When iOS loses the page doing that, it loads it again and this starts anew. */
  async function slides() {
    let drawn = 0;
    const real = document.startViewTransition;
    document.startViewTransition = (change) => {
      const move = real.call(document, change);
      move.ready.then(() => drawn++, () => {});
      return move;
    };
    const page = (title) => until(`${title} after ${drawn} slides`, () => !document.documentElement.dataset.way && document.querySelector('main h1')?.textContent === title);
    localStorage.setItem('sliding', '1');
    for (let i = 0; i < 10; i++) {
      await tap('Back');
      await page('Your plants');
      (await see('main .row')).click();
      await page('Swiss cheese plant');
    }
    localStorage.removeItem('sliding');
    return `${drawn} slides`;
  }

  async function tour() {
    if (localStorage.getItem('sliding')) throw new Error('iOS lost the page while it slid');
    await until('end of the opening', () => !document.getElementById('opening'));
    await tap('Plants');
    await until('list', () => document.querySelector('main h1')?.textContent === 'Your plants');
    if (step === 'added') await add();
    else (await see('main .row')).click();
    await until('plant page', () => document.querySelector('main h1')?.textContent === 'Swiss cheese plant');
    await until('pot', () => document.body.innerText.includes('Terracotta, 11 to 17 cm'));
    // Its own photo, from the phone's files: the guide's photo has another address.
    const photo = await until('photo', () => [...document.querySelectorAll('img.hero')].find((one) => one.complete && one.naturalWidth && !one.src.includes('/plants/')));
    if (step === 'added') await tap('Dry, I watered it');
    await until('watering', () => document.body.innerText.includes('Watered, it was dry'));
    let report = `ok, photo ${photo.naturalWidth} x ${photo.naturalHeight} from ${photo.src.slice(0, 40)}`;
    if (step === 'added') {
      // This app is not signed by Apple, so Apple may refuse the weather. But the plugin has to answer.
      const now = Date.now();
      const answer = (call) => Promise.race([call.then(JSON.stringify, ({ code }) => code), new Promise((done) => setTimeout(done, 60_000))]);
      const town = await answer(PlantWeather.find({ text: 'Milan' }));
      const hours = await answer(PlantWeather.hours({ latitude: 45.46, longitude: 9.19, from: now - 86_400_000, to: now + 86_400_000 }));
      if ([town, hours].some((one) => !one || one === 'UNIMPLEMENTED')) throw new Error(`the weather never answered: ${town}, ${hours}`);
      report += `, town ${town.slice(0, 90)}, weather ${hours.slice(0, 60)}, ${await slides()}`;
    }
    if (step === 'restarted') {
      const size = document.documentElement.style.fontSize; // the iPhone was set to larger text before this step
      if (!(parseFloat(size) > 110)) throw new Error(`the text did not grow: ${size}`);
      await tap('Share a card');
      const card = await until('card', () => [...document.querySelectorAll('dialog img')].find((one) => one.complete && one.naturalWidth === 1080));
      await tap('Close');
      await tap('Back');
      (await see('[data-opens=backup]')).click();
      await tap('Save a backup');
      let file = '';
      for (let i = 0; i < 60 && !file.endsWith('{"end":1}\n'); i++) {
        await new Promise((done) => setTimeout(done, 500));
        const [found] = (await Filesystem.readdir({ directory: 'CACHE', path: 'share' }).catch(() => ({ files: [] }))).files;
        if (found) file = (await Filesystem.readFile({ directory: 'CACHE', path: `share/${found.name}`, encoding: 'utf8' })).data;
      }
      const lines = file.split('\n');
      if (lines.length !== 4 || !lines[1].includes('"large":"/9j/')) throw new Error(`the backup is not whole: ${lines.length} lines, ${file.length} letters`);
      report += `, text ${size}, card ${card.naturalWidth} x ${card.naturalHeight}, backup of ${file.length} letters`;
    }
    return `${report}, done after ${seconds()}`;
  }

  let report;
  try {
    report = step === 'recognised' ? `ok, ${await recognise()}` : await tour();
  } catch (error) {
    report = `failed: ${error.message}, page ${document.visibilityState}`; // iOS slows a hidden page down
  }
  if (faults.length) report += `, faults: ${faults.slice(0, 5).join(' | ')}`;
  await Filesystem.writeFile({ directory: 'LIBRARY', path: `trial-${step}.txt`, data: report, encoding: 'utf8' });
})();
