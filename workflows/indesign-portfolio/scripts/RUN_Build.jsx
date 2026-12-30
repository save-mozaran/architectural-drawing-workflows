#target indesign

var SCRIPT_HOME = ($.global.PORTFOLIO_SCRIPT_HOME) ? new Folder($.global.PORTFOLIO_SCRIPT_HOME) : new File($.fileName).parent;
$.evalFile(new File(SCRIPT_HOME.fsName + "/common/layout_config.jsxinc"));
$.evalFile(new File(SCRIPT_HOME.fsName + "/common/indesign_helpers.jsxinc"));
$.evalFile(new File(SCRIPT_HOME.fsName + "/project/content.jsxinc"));

// Builds the document in a NEW folder (Build_R01, Build_R02 ...). Nothing is overwritten.
(function () {
  var root = SCRIPT_HOME.parent, run = null, doc = null, out = {}, stopped = "";
  var linkRoot = new Folder(root.fsName + "/" + PROJECT.linkFolder), fontRoot = new Folder(root.fsName + "/Fonts");
  var oldLevel = app.scriptPreferences.userInteractionLevel, oldUnit = app.scriptPreferences.measurementUnit;
  try {
    // the log starts before anything else, next to the scripts
    LOG.stage = "0_LOG"; run = nextRunFolder(root, "Build_R"); LOG.file = new File(run.fsName + "/RUN_LOG.txt"); log("run folder " + run.fsName);

    stage("1_CHECK", true, function () {
      var i, j, q, f, missing = [], seen = {}, major = parseInt(app.version, 10);
      log("InDesign " + app.version + " | " + app.name + " | " + $.os); log("installed at " + app.filePath.fsName); log("locale " + $.locale);
      out.app = { version: app.version, path: app.filePath.fsName, os: $.os, locale: $.locale };
      if (!app.filePath.exists) { throw new Error("InDesign application folder not found"); }
      if (major < 18) { throw new Error("InDesign 2023 or newer is needed, found " + app.version); }
      if (!linkRoot.exists) { throw new Error("Link folder not found: " + linkRoot.fsName); }
      for (i = 0; i < PROJECT.pages.length; i++) { for (j = 0; j < PROJECT.pages[i].items.length; j++) { q = PROJECT.pages[i].items[j]; if (q.file && !seen[q.file]) { seen[q.file] = 1; f = new File(linkRoot.fsName + "/" + q.file); if (!f.exists || f.length < 1) { missing.push(q.file); } } } }
      if (missing.length) { throw new Error("Missing link files: " + missing.join(", ")); }
      var c = 0, k; for (k in seen) { if (seen.hasOwnProperty(k)) { c++; } } log("link files found: " + c);
      if (!fontRoot.exists || fontRoot.getFiles("*.otf").length < 3) { throw new Error("Font folder is incomplete: " + fontRoot.fsName); }
      log(LAYOUT.font.family + " in this computer's font list: " + (findFont(LAYOUT.font.family, LAYOUT.font.regular) ? "yes" : "no, the document fonts will be used"));
      if (LAYOUT.page.pages !== PROJECT.pages.length) { throw new Error("Page count in the settings and the content differ"); }
    });

    app.scriptPreferences.userInteractionLevel = UserInteractionLevels.NEVER_INTERACT;
    app.scriptPreferences.measurementUnit = MeasurementUnits.POINTS;
    var inddFile = new File(run.fsName + "/" + PROJECT.fileName + ".indd"), idmlFile = new File(run.fsName + "/" + PROJECT.fileName + ".idml"), pdfFile = new File(run.fsName + "/" + PROJECT.fileName + "_Review.pdf");

    stage("2_DOCUMENT_FONTS", true, function () {
      // fonts beside the INDD are loaded by InDesign when the file is opened
      log("fonts copied: " + copyFonts(fontRoot, subFolder(run, "Document fonts")));
      doc = makeDocument(LAYOUT); doc.save(inddFile);
      if (!findFont(LAYOUT.font.family, LAYOUT.font.regular)) { doc.close(SaveOptions.YES); doc = app.open(inddFile); }
      var w = ["regular", "semibold", "bold"], i;
      logFonts(LAYOUT.font.family);
      for (i = 0; i < w.length; i++) { if (!findFont(LAYOUT.font.family, LAYOUT.font[w[i]])) { throw new Error("FONT_NOT_LOADED " + LAYOUT.font.family + " " + LAYOUT.font[w[i]] + ". Install the files in the Fonts folder, restart InDesign and run again"); } }
      log("fonts ready");
    });

    stage("3_STYLES_GRID_PARENTS", true, function () {
      addColours(doc, LAYOUT); addLayers(doc, LAYOUT); addStyles(doc, LAYOUT);
      setGrid(doc.pages[0], LAYOUT);
      var old = doc.masterSpreads[0], A, mp; old.namePrefix = "Z";
      A = doc.masterSpreads.add(1, { namePrefix: "A", baseName: "Base" }); while (A.pages.length > 1) { A.pages.item(-1).remove(); }
      mp = usePage(A.pages[0]); setGrid(mp, LAYOUT);
      var m = LAYOUT.margin, W = LAYOUT.page.w, F = LAYOUT.folio;
      shapeItem(doc, mp, { k: "line", p: [[m.left, F.ruleY], [W - m.right, F.ruleY]], sw: F.ruleWeight, st: "Grey_Line", layer: "FOLIO", n: "Folio rule" });
      var t = textItem(doc, mp, { s: [PROJECT.runningTitle], x: m.left, y: F.textY, st: "Folio_Text", a: "start", w: 110 }, LAYOUT); t.itemLayer = doc.layers.itemByName("FOLIO"); t.name = "Running title";
      t = textItem(doc, mp, { s: ["00"], x: W - m.right, y: F.textY, st: "Folio_Number", a: "end", w: 12 }, LAYOUT); t.contents = SpecialCharacters.AUTO_PAGE_NUMBER; t.itemLayer = doc.layers.itemByName("FOLIO"); t.name = "Page number";
      var B = doc.masterSpreads.add(1, { namePrefix: "B", baseName: "Full_Width_Image" }); attempt("parent B", function () { while (B.pages.length > 1) { B.pages.item(-1).remove(); } B.pages[0].appliedMaster = A; setGrid(B.pages[0], LAYOUT); });
      addSpreads(doc, LAYOUT); doc.sections[0].pageNumberStyle = PageNumberStyle.SINGLE_LEADING_ZEROS;
      for (var i = 0; i < doc.pages.length; i++) { doc.pages[i].appliedMaster = PROJECT.pages[i].parent === "B" ? B : A; setGrid(doc.pages[i], LAYOUT); }
      attempt("old parent", function () { old.remove(); });
    });

    stage("4A_TEST_DRAWINGS", true, function () {
      var list = [], i, j, bad = [], tmp = subFolder(run, "_test");
      for (i = 0; i < PROJECT.pages.length; i++) { for (j = 0; j < PROJECT.pages[i].items.length; j++) { if (PROJECT.pages[i].items[j].k === "drawing") { list.push(PROJECT.pages[i].items[j]); } } }
      out.drawingTest = probeDrawings(list, linkRoot, tmp, LAYOUT, LAYOUT.drawingForms);
      for (i = 0; i < out.drawingTest.length; i++) { if (!out.drawingTest[i].form) { bad.push(out.drawingTest[i].id); } }
      try { tmp.remove(); } catch (e) {}
      if (bad.length) { throw new Error("These drawings disappear on export in every form: " + bad.join(", ")); }
    });
    stage("4_PAGES", true, function () {
      var i, j, q, pg, n = 0; app.activeDocument = doc;
      for (i = 0; i < PROJECT.pages.length; i++) {
        pg = usePage(doc.pages[i]);
        for (j = 0; j < PROJECT.pages[i].items.length; j++) {
          q = PROJECT.pages[i].items[j];
          try {
            if (q.k === "image" || q.k === "drawing") { placeLink(doc, pg, q, linkRoot, q.k); }
            else if (q.k === "text") { textItem(doc, pg, q, LAYOUT); }
            else { shapeItem(doc, pg, q); }
            n++;
          } catch (e) { e.message = "page " + (i + 1) + ", item " + (j + 1) + " (" + (q.id || (q.s && q.s[0]) || q.k) + "): " + e.message; throw e; }
        }
        log("page " + (i + 1) + ": " + PROJECT.pages[i].items.length + " items, page origin " + r3(OX) + ", " + r3(OY));
      }
      out.items = n;
    });

    stage("5_CHECK_DOCUMENT", false, function () {
      doc.recompose(); out.check = inspect(doc);
      var i, j, q, t, ex = [], s; out.lineBreaks = [];
      for (i = 0; i < PROJECT.pages.length; i++) { ex = PROJECT.pages[i].items; for (j = 0; j < ex.length; j++) { q = ex[j]; if (q.k === "text" && q.s.length > 1 && !q.hard) { s = doc.pages[i].textFrames.itemByName(q.st + ": " + q.s[0].substr(0, 40)); if (s.isValid && s.lines.length !== q.s.length) { out.lineBreaks.push({ page: i + 1, text: q.s[0], planned: q.s.length, actual: s.lines.length }); } } } }
      log("items checked: " + out.check.itemsChecked + ", problems: " + out.check.problems + ", changed line counts: " + out.lineBreaks.length);
    });
    stage("6_SAVE_INDD", true, function () { doc.save(); if (!inddFile.exists) { throw new Error("INDD was not written"); } log("saved " + inddFile.length + " bytes"); });
    stage("7_EXPORT_IDML", false, function () { doc.exportFile(ExportFormat.INDESIGN_MARKUP, idmlFile, false); if (!idmlFile.exists) { throw new Error("IDML was not written"); } });
    stage("8_EXPORT_PDF", false, function () { exportPdf(doc, pdfFile, LAYOUT); log("review PDF " + pdfFile.length + " bytes"); });
    stage("8B_DRAWINGS_IN_PDF", false, function () {
      // the same document without its drawings must give a clearly smaller PDF
      var y = doc.layers.itemByName("DRAWINGS"), t = new File(run.fsName + "/_without_drawings.pdf"), src = 0, i;
      y.visible = false; try { exportPdf(doc, t, LAYOUT); } finally { y.visible = true; }
      out.drawingsInPdf = pdfFile.length - t.length; t.remove();
      for (i = 0; i < out.check.links.length; i++) { if (/\.pdf$/i.test(out.check.links[i].name)) { src++; } }
      log("drawings add " + out.drawingsInPdf + " bytes, " + src + " drawing links");
      if (src && out.drawingsInPdf < LAYOUT.pdf.minDrawingBytes) { throw new Error("The drawings are missing from the exported PDF"); }
    });
    stage("9_PREVIEWS", false, function () { exportPreviews(doc, subFolder(run, "Previews"), LAYOUT); });
    stage("10_PREFLIGHT", false, function () { out.preflight = runPreflight(doc, new File(run.fsName + "/Preflight_Report.pdf")); log("errors " + out.preflight.errorCount + ", PDF report " + (out.preflight.pdfReport ? "saved" : "not written by InDesign"));
      writeText(new File(run.fsName + "/Preflight_Result.txt"), ["InDesign preflight", "Document: " + inddFile.name, "InDesign " + app.version, "Date: " + stamp(), "Profile: " + out.preflight.profile, "Result: " + out.preflight.result.replace(/\s+$/, ""), "Errors: " + out.preflight.errorCount, out.preflight.errors.join("\n"), "", "Script checks", "Links: " + out.check.links.length + ", items: " + out.check.itemsChecked + ", problems: " + out.check.problems, "Overset text: " + out.check.overset.length, "Items outside their page: " + out.check.offPage.length].join("\n") + "\n"); });
    stage("11_PACKAGE", false, function () { doc.save(); makePackage(doc, subFolder(run, "Package")); });
    stage("12_REOPEN", false, function () {
      doc.close(SaveOptions.YES); doc = null; var x, r;
      x = app.open(idmlFile); try { r = inspect(x); out.reopenIdml = { pages: r.pages, links: r.links.length, problems: r.problems }; } finally { x.close(SaveOptions.NO); }
      doc = app.open(inddFile); r = inspect(doc); out.reopenIndd = { pages: r.pages, links: r.links.length, problems: r.problems };
      log("IDML " + out.reopenIdml.pages + " pages, INDD " + out.reopenIndd.pages + " pages");
    });
  } catch (e) { stopped = LOG.stage; if (!/^STOPPED_AT_/.test(e.message)) { fail(e); } }
  finally { try { app.scriptPreferences.userInteractionLevel = oldLevel; app.scriptPreferences.measurementUnit = oldUnit; } catch (e9) {} }

  LOG.stage = "END"; out.finished = stamp(); out.stoppedAt = stopped; out.errors = LOG.errors; out.warnings = LOG.warnings; log(stopped ? "stopped at " + stopped : "finished, errors " + LOG.errors.length + ", warnings " + LOG.warnings.length);
  if (run) { writeText(new File(run.fsName + "/RUN_RESULT.json"), toJson(out)); }
  alert((stopped ? "Stopped at " + stopped + "\n\n" + LOG.errors.join("\n") : (LOG.errors.length ? "The document was built, but some stages failed.\n\n" + LOG.errors.join("\n") : "Finished without errors. View the exported PDF before using it.\n\nResult folder:")) + "\n\n" + (run ? run.fsName : ""), "Portfolio build");
}());
