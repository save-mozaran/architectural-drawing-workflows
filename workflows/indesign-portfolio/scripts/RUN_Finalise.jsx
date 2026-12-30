#target indesign

// Copies an approved build, hides the review layer, applies the settings in project/finalise_settings.jsxinc,
// exports the digital files, packages the document and checks the packaged INDD by opening it.
// The approved build is only read. Every run writes to a new Final_RNN folder.
var FINAL_HOME = ($.global.PORTFOLIO_FINAL_HOME) ? new Folder($.global.PORTFOLIO_FINAL_HOME) : new File($.fileName).parent;
$.evalFile(new File(FINAL_HOME.fsName + "/common/layout_config.jsxinc"));
$.evalFile(new File(FINAL_HOME.fsName + "/common/indesign_helpers.jsxinc"));
$.evalFile(new File(FINAL_HOME.fsName + "/project/finalise_settings.jsxinc"));

(function () {
  var root = FINAL_HOME.parent, run = null, doc = null, out = {}, stopped = "", srcFolder = new Folder(root.fsName + "/" + FINAL.source), srcFile = new File(srcFolder.fsName + "/" + FINAL.sourceName), before;
  var oldLevel = app.scriptPreferences.userInteractionLevel, oldUnit = app.scriptPreferences.measurementUnit;
  function withPdf(o) { return { pdf: o }; }
  try {
    LOG.stage = "0_LOG"; run = nextRunFolder(root, "Final_R"); LOG.file = new File(run.fsName + "/RUN_LOG.txt"); log("run folder " + run.fsName);
    var indd = new File(run.fsName + "/" + FINAL.name + ".indd"), idml = new File(run.fsName + "/" + FINAL.name + ".idml"), hq = new File(run.fsName + "/" + FINAL.name + "_High_Quality.pdf"), op = new File(run.fsName + "/" + FINAL.name + "_Optimised.pdf"), pack = null;

    stage("1_CHECK", true, function () {
      var i, w = ["regular", "semibold", "bold"], fonts;
      log("InDesign " + app.version + " | " + $.os); log("installed at " + app.filePath.fsName);
      if (!app.filePath.exists) { throw new Error("InDesign application folder not found"); }
      if (!srcFile.exists) { throw new Error("Approved document not found: " + srcFile.fsName); }
      before = { bytes: srcFile.length, modified: String(srcFile.modified) }; out.source = { file: srcFile.fsName, before: before };
      for (i = 0; i < app.documents.length; i++) { if (app.documents[i].saved && app.documents[i].fullName.fsName === srcFile.fsName && app.documents[i].modified) { throw new Error("The approved document is open with unsaved changes. Close it and run again"); } }
      fonts = new Folder(srcFolder.fsName + "/Document fonts"); if (!fonts.exists || fonts.getFiles("*.otf").length < 3) { throw new Error("Document fonts are missing beside the approved document"); }
      for (i = 0; i < w.length; i++) { log("font " + LAYOUT.font[w[i]] + ": " + (findFont(LAYOUT.font.family, LAYOUT.font[w[i]]) ? "installed" : "from the document folder")); }
    });
    app.scriptPreferences.userInteractionLevel = UserInteractionLevels.NEVER_INTERACT; app.scriptPreferences.measurementUnit = MeasurementUnits.POINTS;

    stage("2_NEW_VERSION", true, function () {
      copyFonts(new Folder(srcFolder.fsName + "/Document fonts"), subFolder(run, "Document fonts"));
      if (!srcFile.copy(indd.fsName)) { throw new Error("Cannot copy the approved document"); }
      doc = app.open(indd); log("opened " + doc.name + ", pages " + doc.pages.length + ", links " + doc.links.length);
      if (doc.pages.length !== LAYOUT.page.pages) { throw new Error("Unexpected page count"); }
    });

    stage("3_CORRECTIONS", true, function () {
      var y = doc.layers.itemByName(FINAL.hideLayer), i, k, t, s, r, n, hit;
      if (!y.isValid) { throw new Error("Layer not found: " + FINAL.hideLayer); }
      out.reviewTags = y.pageItems.length; y.visible = false; y.printable = false; log(FINAL.hideLayer + " hidden and not printable, items " + out.reviewTags);
      // a non-breaking space keeps two words on one line, for example a copyright sign and a name
      for (n = 0; n < FINAL.keepTogether.length; n++) {
        r = FINAL.keepTogether[n]; t = doc.pages[r.page - 1].textFrames; hit = 0;
        for (i = 0; i < t.length; i++) {
          s = t[i].contents; if (s.indexOf(r.frameStartsWith) !== 0) { continue; }
          k = s.indexOf(r.before + " "); if (k < 0) { throw new Error("Text not found: " + r.before); }
          t[i].parentStory.characters[k + r.before.length].contents = "\u00A0"; hit++;
        }
        if (hit !== 1) { throw new Error("Text frames corrected for \"" + r.frameStartsWith + "\": " + hit); }
        log("kept together: " + r.before + " on page " + r.page);
      }
      doc.recompose();
      attempt("metadata", function () { doc.metadataPreferences.documentTitle = FINAL.title; doc.metadataPreferences.author = FINAL.author; });
    });

    stage("4_CHECK_AND_SAVE", true, function () { out.check = inspect(doc); log("items " + out.check.itemsChecked + ", links " + out.check.links.length + ", problems " + out.check.problems); if (out.check.problems) { throw new Error("The final document has problems"); } doc.save(); });
    stage("5_IDML", false, function () { doc.exportFile(ExportFormat.INDESIGN_MARKUP, idml, false); if (!idml.exists) { throw new Error("IDML was not written"); } });
    stage("6_PDF_HIGH_QUALITY", false, function () { exportPdf(doc, hq, withPdf(FINAL.highQuality)); log(hq.length + " bytes"); out.highQuality = hq.length; });
    stage("7_PDF_OPTIMIZED", false, function () {
      var i, o, tmp; out.optimizedTests = [];
      for (i = 0; i < FINAL.optimized.length; i++) {
        o = FINAL.optimized[i]; tmp = new File(run.fsName + "/_test_" + o.downsample + ".pdf"); exportPdf(doc, tmp, withPdf(o));
        log(o.downsample + " ppi, " + o.quality + ": " + tmp.length + " bytes"); out.optimizedTests.push({ ppi: o.downsample, quality: o.quality, bytes: tmp.length });
        if (tmp.length <= FINAL.targetBytes || i === FINAL.optimized.length - 1) { if (!tmp.copy(op.fsName)) { throw new Error("Cannot write the optimized PDF"); } tmp.remove(); out.optimized = { ppi: o.downsample, bytes: op.length }; break; }
        tmp.remove();
      }
    });
    stage("8_PREVIEWS", false, function () { exportPreviews(doc, subFolder(run, "Previews"), LAYOUT); });
    stage("9_PREFLIGHT", false, function () { out.preflight = runPreflight(doc, new File(run.fsName + "/Preflight_Report.pdf")); log("errors " + out.preflight.errorCount); });
    stage("10_PACKAGE", true, function () { doc.save(); pack = subFolder(run, "Package"); makePackage(doc, pack); doc.close(SaveOptions.YES); doc = null; });

    stage("11_OPEN_PACKAGED_INDD", false, function () {
      var f = new File(pack.fsName + "/" + indd.name), x, i, p, base = new Folder(pack.fsName + "/Links").fsName, outside = [], fontPlaces = [];
      if (!f.exists) { throw new Error("The package has no INDD"); }
      x = app.open(f);
      try {
        var r = inspect(x);
        for (i = 0; i < x.links.length; i++) { p = new File(x.links[i].filePath).fsName; if (p.toLowerCase().indexOf(base.toLowerCase()) !== 0) { outside.push(x.links[i].name + " -> " + p); } }
        for (i = 0; i < x.fonts.length; i++) { try { fontPlaces.push(x.fonts[i].name.replace("\t", " ") + " -> " + x.fonts[i].location); } catch (e) {} }
        var pf = runPreflight(x, new File(run.fsName + "/_p.pdf"));
        out.packageCheck = { file: f.fsName, pages: r.pages, links: r.links.length, linksOutsidePackage: outside, fonts: r.fonts, fontPlaces: fontPlaces, overset: r.overset.length, problems: r.problems, preflightErrors: pf.errorCount, preflightResult: pf.result, reviewLayerVisible: x.layers.itemByName(FINAL.hideLayer).visible };
        log("pages " + r.pages + ", links " + r.links.length + ", links outside the package " + outside.length + ", overset " + r.overset.length + ", problems " + r.problems + ", preflight errors " + pf.errorCount);
        if (outside.length) { throw new Error("Links outside the package: " + outside.join("; ")); }
        if (r.problems || pf.errorCount) { throw new Error("The packaged document has problems"); }
      } finally { x.close(SaveOptions.NO); }
    });
    stage("12_REOPEN_IDML_AND_INDD", false, function () {
      var x = app.open(idml), r; try { r = inspect(x); out.reopenIdml = { pages: r.pages, links: r.links.length, problems: r.problems, reviewLayerVisible: x.layers.itemByName(FINAL.hideLayer).visible }; } finally { x.close(SaveOptions.NO); }
      doc = app.open(indd); r = inspect(doc); out.reopenIndd = { pages: r.pages, links: r.links.length, problems: r.problems };
      log("IDML " + out.reopenIdml.pages + " pages, INDD " + out.reopenIndd.pages + " pages");
    });
    stage("13_SOURCE_UNCHANGED", false, function () { var a = new File(srcFile.fsName); out.source.after = { bytes: a.length, modified: String(a.modified) }; if (a.length !== before.bytes || String(a.modified) !== before.modified) { throw new Error("The approved file changed during the run"); } log("the approved document is unchanged"); });
    writeText(new File(run.fsName + "/Preflight_Result.txt"), ["InDesign preflight", "InDesign " + app.version, "Date: " + stamp(), "", "Final document: errors " + (out.preflight ? out.preflight.errorCount : "not run"), "Packaged document, opened from the package: errors " + (out.packageCheck ? out.packageCheck.preflightErrors : "not run"), "Profile: " + (out.preflight ? out.preflight.profile : ""), "Packaged document: links " + (out.packageCheck ? out.packageCheck.links + ", outside the package " + out.packageCheck.linksOutsidePackage.length + ", overset text " + out.packageCheck.overset + ", problems " + out.packageCheck.problems : "not run")].join("\n") + "\n");
  } catch (e) { stopped = LOG.stage; if (!/^STOPPED_AT_/.test(e.message)) { fail(e); } }
  finally { try { app.scriptPreferences.userInteractionLevel = oldLevel; app.scriptPreferences.measurementUnit = oldUnit; } catch (e9) {} }
  LOG.stage = "END"; out.finished = stamp(); out.stoppedAt = stopped; out.errors = LOG.errors; out.warnings = LOG.warnings; log(stopped ? "stopped at " + stopped : "finished, errors " + LOG.errors.length + ", warnings " + LOG.warnings.length);
  if (run) { writeText(new File(run.fsName + "/RUN_RESULT.json"), toJson(out)); }
  alert((stopped ? "Stopped at " + stopped + "\n\n" + LOG.errors.join("\n") : (LOG.errors.length ? "Some stages failed.\n\n" + LOG.errors.join("\n") : "Finished without errors. View both PDFs before using them.\n\nResult folder:")) + "\n\n" + (run ? run.fsName : ""), "Portfolio finalise");
}());
