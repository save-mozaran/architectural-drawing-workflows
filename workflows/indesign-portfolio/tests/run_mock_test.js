// Runs both scripts against a small stand-in for InDesign. It checks script logic, file handling and ES3 syntax.
// It does NOT show that the scripts work in InDesign: layout, fonts, export and packaging are only imitated.
//   npm install && npm test
const fs = require('fs'), os = require('os'), path = require('path'), vm = require('vm'), assert = require('assert'), acorn = require('acorn');
const HOME = path.resolve(__dirname, '..');
const SCRIPTS = ['RUN_Build.jsx', 'RUN_Finalise.jsx', 'common/layout_config.jsxinc', 'common/indesign_helpers.jsxinc', 'project/content.jsxinc', 'project/finalise_settings.jsxinc'];
const MM = 72 / 25.4;

for (const f of SCRIPTS) {
  const text = fs.readFileSync(path.join(HOME, 'scripts', f), 'utf8');
  acorn.parse(text.replace(/^#.*$/mg, ''), { ecmaVersion: 3 });
  assert(/^[\x00-\x7f]*$/.test(text), f + ' must be plain ASCII');
}

// ---- files ----
class MockFile {
  constructor(p) { this.p = String(p); }
  get fsName() { return this.p; }
  get name() { return encodeURI(path.basename(this.p)); }
  get parent() { return new MockFolder(path.dirname(this.p)); }
  get exists() { return fs.existsSync(this.p); }
  get length() { return this.exists ? fs.statSync(this.p).size : 0; }
  get modified() { return this.exists ? fs.statSync(this.p).mtimeMs : 0; }
  open() { this.buffer = ''; return true; }
  write(s) { this.buffer += s; }
  close() { fs.writeFileSync(this.p, this.buffer); }
  remove() { fs.unlinkSync(this.p); }
  copy(t) { fs.copyFileSync(this.p, t); return true; }
}
class MockFolder {
  constructor(p) { this.p = String(p); }
  get fsName() { return this.p; }
  get parent() { return new MockFolder(path.dirname(this.p)); }
  get exists() { return fs.existsSync(this.p); }
  create() { fs.mkdirSync(this.p); return true; }
  remove() { fs.rmSync(this.p, { recursive: true }); }
  getFiles(mask) { return fs.readdirSync(this.p).filter(f => !mask || f.endsWith('.otf')).map(f => new MockFile(path.join(this.p, f))); }
}
const File = function (p) { return p instanceof MockFile ? p : new MockFile(p); };
Object.defineProperty(File, Symbol.hasInstance, { value: o => o instanceof MockFile });
const Folder = function (p) { return new MockFolder(p); };

// ---- documents ----
class Coll extends Array {
  item(i) { return i < 0 ? this[this.length + i] : this[i]; }
  itemByName(n) { return this.find(x => x.name === n) || { isValid: false, name: n }; }
}
const constants = n => new Proxy({}, { get: (_, k) => n + '.' + String(k) });

function makeDocument(state) {
  const d = { viewPreferences: {}, documentPreferences: {}, transparencyPreferences: {}, metadataPreferences: {}, sections: [{}], isValid: true };
  for (const k of ['links', 'stories', 'fonts', 'colors', 'layers', 'paragraphStyles', 'characterStyles', 'objectStyles', 'swatches', 'spreads', 'masterSpreads']) d[k] = new Coll();
  for (const n of ['None', 'Paper', 'Black']) d.swatches.push({ name: n, isValid: true });
  const adder = (c, extra) => { c.add = (...a) => { const o = Object.assign({ isValid: true, move() {}, pageItems: new Coll() }, ...a.filter(x => x && typeof x === 'object' && !Array.isArray(x))); if (extra) extra(o); c.push(o); return o; }; };
  adder(d.colors, o => d.swatches.push(o)); adder(d.layers); adder(d.paragraphStyles); adder(d.characterStyles); adder(d.objectStyles, o => { o.textFramePreferences = {}; });
  d.layers.push({ name: 'Layer 1', isValid: true, pageItems: new Coll(), visible: true });
  const must = (s, what) => { if (!s || !s.isValid) throw new Error('invalid ' + what); };

  const makePage = spread => {
    const p = { marginPreferences: {}, isValid: true, pageItems: new Coll(), get bounds() { const i = spread.pages.indexOf(p); return [0, i * 420 * MM, 297 * MM, (i + 1) * 420 * MM]; }, remove() { spread.pages.splice(spread.pages.indexOf(p), 1); recount(); } };
    for (const kind of ['rectangles', 'textFrames', 'ovals', 'polygons', 'graphicLines']) {
      p[kind] = new Coll();
      p[kind].add = layer => {
        if (layer) must(layer, 'layer');
        const o = { isValid: true, parentPage: p, itemLayer: layer, paths: [{}], frameFittingOptions: {}, textFramePreferences: {}, allGraphics: [], geometricBounds: [p.bounds[0] + 1, p.bounds[1] + 1, p.bounds[0] + 2, p.bounds[1] + 2], applyObjectStyle: s => must(s, 'object style') };
        o.place = f => {
          if (!f.exists) throw new Error('no file'); state.placed.push(o); o.source = f;
          const g = { parent: o, absoluteHorizontalScale: 100, absoluteVerticalScale: 100 }; o.allGraphics.push(g);
          d.links.push({ name: path.basename(f.p), status: 'LinkStatus.NORMAL', linkType: 'mock', parent: g, get filePath() { return state.packaged ? path.join(state.linksOutside ? os.tmpdir() : path.join(state.packaged, 'Links'), this.name) : f.p; } });
        };
        if (kind === 'textFrames') {
          o.parentStory = { overflows: false, get contents() { return o.contents; }, texts: [{ applyParagraphStyle: s => must(s, 'paragraph style'), applyCharacterStyle: s => must(s, 'character style') }],
            characters: new Proxy({}, { get: (_, i) => ({ set contents(v) { o.contents = o.contents.slice(0, +i) + v + o.contents.slice(+i + 1); } }) }) };
          d.stories.push(o.parentStory); o.lines = [{ get contents() { return o.contents; } }];
        }
        p[kind].push(o); p.pageItems.push(o); if (layer) layer.pageItems.push(o);
        o.remove = () => { state.placed.splice(state.placed.indexOf(o), 1); };
        return o;
      };
    }
    return p;
  };
  const makeSpread = () => {
    const s = { pages: new Coll() };
    s.remove = () => { for (const c of [d.spreads, d.masterSpreads]) { const i = c.indexOf(s); if (i >= 0) c.splice(i, 1); } recount(); };
    s.pages.push(makePage(s)); s.pages.add = () => { const p = makePage(s); s.pages.push(p); recount(); return p; };
    return s;
  };
  const recount = () => { d.pages = new Coll(); d.spreads.forEach(s => s.pages.forEach(p => { p.documentOffset = d.pages.length; d.pages.push(p); })); };
  d.spreads.push(makeSpread()); d.spreads.add = () => { const s = makeSpread(); d.spreads.push(s); recount(); return s; }; recount();
  d.masterSpreads.push(makeSpread()); d.masterSpreads.add = (n, o) => { const s = Object.assign(makeSpread(), o); d.masterSpreads.push(s); return s; };
  d.save = f => { state.main = d; if (f) d.fullName = f; fs.writeFileSync(d.fullName.p, 'INDD'); };
  d.close = () => {}; d.recompose = () => {};
  d.exportFile = (type, f) => {
    let n = 3000; // an empty page plus the size of every visible placed file
    for (const o of state.placed) if (!(state.lostDrawings && /Drawings/.test(o.source.p)) && !(o.itemLayer && o.itemLayer.visible === false)) n += o.source.length;
    fs.writeFileSync(f.p, 'x'.repeat(n));
  };
  d.packageForPrint = f => { fs.mkdirSync(path.join(f.p, 'Links')); fs.writeFileSync(path.join(f.p, path.basename(d.fullName.p)), 'INDD'); state.packaged = f.p; return true; };
  return d;
}

// ---- one complete run in a temporary copy ----
function run(options = {}) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'indesign-mock-'));
  try {
    fs.cpSync(path.join(HOME, 'scripts'), path.join(root, 'scripts'), { recursive: true });
    for (const d of ['Fonts', 'Links/Drawings', 'Links/Renderings']) fs.mkdirSync(path.join(root, d), { recursive: true });
    for (const w of ['Regular', 'SemiBold', 'Bold']) fs.writeFileSync(path.join(root, 'Fonts', 'Inter-' + w + '.otf'), 'font');
    for (const f of ['Drawings/plan_1-200.pdf', 'Drawings/section_1-100.pdf', 'Renderings/example_image.png']) if (f !== options.missing) fs.writeFileSync(path.join(root, 'Links', f), 'd'.repeat(5000));
    const state = { placed: [], lostDrawings: options.lostDrawings, linksOutside: options.linksOutside }, alerts = [];
    const documents = []; documents.add = () => makeDocument(state);
    const known = options.noFont ? [] : ['Inter\tRegular', 'Inter\tSemiBold', 'Inter\tBold'];
    const ctx = { File, Folder, alert: m => alerts.push(m), $: { os: 'mock', locale: 'en_GB', fileName: '' } };
    ctx.app = { version: '21.0', name: 'mock', filePath: Folder(root), scriptPreferences: {}, pdfPlacePreferences: {}, pdfExportPreferences: {}, pngExportPreferences: {}, languagesWithVendors: { itemByName: () => ({ isValid: true }) },
      fonts: { everyItem: () => ({ name: known }), item: i => ({ isValid: true, status: 'ok', name: known[i] }), itemByName: n => ({ isValid: known.includes(n), status: 'ok', name: n }) },
      documents, open: f => { state.main.fullName = f; state.main.name = path.basename(f.p); return state.main; }, preflightProfiles: [{ name: 'mock' }], preflightProcesses: { add: () => ({ waitForProcess() {}, processResults: 'None', aggregatedResults: ['', '', []], saveReport() {}, remove() {} }) } };
    for (const n of 'RulerOrigin MeasurementUnits BlendingSpace ColorModel ColorSpace LocationOptions Justification LeadingModel CharacterAlignment GridAlignment EndJoin OutlineJoin VerticalJustification EmptyFrameFittingOptions FirstBaseline AutoSizingReferenceEnum AutoSizingTypeEnum StrokeAlignment LinkStatus FontStatus PageRange AcrobatCompatibility Sampling BitmapCompression CompressionQuality ExportFormat PNGExportRangeEnum PNGQualityEnum UserInteractionLevels SaveOptions SpecialCharacters PageNumberStyle PDFCrop ScriptLanguage PDFColorSpace'.split(' ')) ctx[n] = constants(n);
    vm.createContext(ctx); ctx.$.global = ctx;
    const execute = p => vm.runInContext(fs.readFileSync(p, 'utf8').replace(/^#/mg, '//#'), ctx, { filename: p });
    ctx.$.evalFile = f => execute(f.p);
    const start = name => { ctx.$.fileName = path.join(root, 'scripts', name); execute(ctx.$.fileName); };
    const result = folder => { const p = path.join(root, folder, 'RUN_RESULT.json'); return fs.existsSync(p) ? JSON.parse(fs.readFileSync(p, 'utf8')) : null; };
    const o = { alerts };
    start('RUN_Build.jsx'); o.build = result('Build_R01');
    if (options.twice) { state.placed = []; start('RUN_Build.jsx'); o.second = result('Build_R02'); }
    if (!options.buildOnly) {
      start('RUN_Finalise.jsx'); o.final = result('Final_R01'); o.files = fs.readdirSync(path.join(root, 'Final_R01'));
      o.credit = state.main.pages[1].textFrames.map(t => t.contents).find(s => String(s).startsWith('Example credit'));
      o.tag = state.main.layers.itemByName('REVIEW_TAGS');
    }
    return o;
  } finally { fs.rmSync(root, { recursive: true, force: true }); }
}

const tests = {
  'build and finalise without errors'() {
    const r = run();
    assert.deepStrictEqual(r.build.errors, []); assert.strictEqual(r.build.stoppedAt, ''); assert.strictEqual(r.build.check.pages, 4);
    assert.deepStrictEqual(r.final.errors, []); assert.strictEqual(r.final.stoppedAt, '');
    for (const f of ['Example_Portfolio_Final.indd', 'Example_Portfolio_Final.idml', 'Example_Portfolio_Final_High_Quality.pdf', 'Example_Portfolio_Final_Optimised.pdf', 'Package']) assert(r.files.includes(f), f + ' missing');
    assert(r.credit.includes('\u00a9\u00a0Example')); assert.strictEqual(r.tag.visible, false); assert.strictEqual(r.tag.printable, false);
  },
  'a second run uses a new folder'() { const r = run({ twice: true, buildOnly: true }); assert(r.build && r.second); },
  'a missing link stops the build'() { const r = run({ missing: 'Drawings/plan_1-200.pdf', buildOnly: true }); assert.strictEqual(r.build.stoppedAt, '1_CHECK'); assert(/plan_1-200/.test(r.build.errors[0])); },
  'a missing font stops the build'() { const r = run({ noFont: true, buildOnly: true }); assert.strictEqual(r.build.stoppedAt, '2_DOCUMENT_FONTS'); },
  'drawings that vanish on export stop the build'() { const r = run({ lostDrawings: true, buildOnly: true }); assert.strictEqual(r.build.stoppedAt, '4A_TEST_DRAWINGS'); },
  'links outside the package are an error'() { const r = run({ linksOutside: true }); assert(r.final.errors.some(e => /outside the package/.test(e))); }
};
let failed = 0;
for (const [name, fn] of Object.entries(tests)) { try { fn(); console.log('ok   ' + name); } catch (e) { failed++; console.log('FAIL ' + name + '\n     ' + e.message); } }
console.log((Object.keys(tests).length - failed) + ' passed, ' + failed + ' failed');
process.exit(failed ? 1 : 0);
