const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const test = require('node:test');
const assert = require('node:assert/strict');

const root = path.resolve(__dirname, '..');

async function loadBuildScorm() {
  return import(pathToFileURL(path.join(root, 'scripts', 'build-scorm.mjs')).href);
}
async function loadCourseLib() {
  return import(pathToFileURL(path.join(root, 'scripts', 'lib', 'load-course.mjs')).href);
}

function mkTmp(prefix) {
  return fs.mkdtempSync(path.join(os.tmpdir(), prefix));
}

// Minimal, dependency-free well-formedness check: every start tag has a matching end tag (or is
// self-closing), tags nest properly, there is no stray unescaped '&', and (except for the leading XML
// declaration) there is a single root element.
function assertWellFormedXml(xmlText, label) {
  const body = xmlText.replace(/^<\?xml[^?]*\?>\s*/, '');
  const strayAmpersand = /&(?!amp;|lt;|gt;|quot;|apos;|#\d+;|#x[0-9a-fA-F]+;)/;
  assert.doesNotMatch(body, strayAmpersand, `${label}: unescaped '&' makes the XML invalid`);
  const stack = [];
  const tagPattern = /<(\/?)([A-Za-z_][\w:.-]*)(?:\s+[^<>]*?)?(\/?)>/g;
  let match;
  let rootCount = 0;
  while ((match = tagPattern.exec(body))) {
    const closing = match[1];
    const name = match[2];
    const selfClosing = match[3];
    if (closing) {
      const top = stack.pop();
      assert.equal(top, name, `${label}: mismatched closing tag </${name}>`);
    } else if (selfClosing) {
      if (stack.length === 0) rootCount += 1;
    } else {
      if (stack.length === 0) rootCount += 1;
      stack.push(name);
    }
  }
  assert.equal(stack.length, 0, `${label}: unclosed tag(s): ${stack.join(', ')}`);
  assert.equal(rootCount, 1, `${label}: expected exactly one root element, found ${rootCount}`);
}

// Reads a store-only (uncompressed) zip built by zipStore, via its central directory, and verifies
// every entry's declared CRC-32 and size against its actual bytes.
function readStoredZip(buffer, crc32) {
  const eocdSignature = 0x06054b50;
  let eocdOffset = -1;
  for (let index = buffer.length - 22; index >= 0; index -= 1) {
    if (buffer.readUInt32LE(index) === eocdSignature) { eocdOffset = index; break; }
  }
  assert.ok(eocdOffset >= 0, 'zip is missing its end-of-central-directory record');
  const entryCount = buffer.readUInt16LE(eocdOffset + 10);
  const centralOffset = buffer.readUInt32LE(eocdOffset + 16);
  const entries = new Map();
  let cursor = centralOffset;
  for (let index = 0; index < entryCount; index += 1) {
    assert.equal(buffer.readUInt32LE(cursor), 0x02014b50, 'central directory record has a bad signature');
    const compressedSize = buffer.readUInt32LE(cursor + 20);
    const uncompressedSize = buffer.readUInt32LE(cursor + 24);
    const nameLength = buffer.readUInt16LE(cursor + 28);
    const extraLength = buffer.readUInt16LE(cursor + 30);
    const commentLength = buffer.readUInt16LE(cursor + 32);
    const declaredCrc = buffer.readUInt32LE(cursor + 16);
    const localOffset = buffer.readUInt32LE(cursor + 42);
    const name = buffer.toString('utf8', cursor + 46, cursor + 46 + nameLength);
    assert.equal(buffer.readUInt32LE(localOffset), 0x04034b50, `local header for ${name} has a bad signature`);
    const localNameLength = buffer.readUInt16LE(localOffset + 26);
    const localExtraLength = buffer.readUInt16LE(localOffset + 28);
    const dataStart = localOffset + 30 + localNameLength + localExtraLength;
    const data = buffer.subarray(dataStart, dataStart + compressedSize);
    assert.equal(compressedSize, uncompressedSize, `${name} must be stored, not compressed`);
    assert.equal(data.length, uncompressedSize, `${name} has the wrong size in the zip`);
    assert.equal(crc32(data), declaredCrc, `${name} has the wrong CRC-32 in the zip`);
    entries.set(name, data);
    cursor += 46 + nameLength + extraLength + commentLength;
  }
  return entries;
}

function fileHrefsIn(manifestXml) {
  return [...manifestXml.matchAll(/<file href="([^"]*)"\/>/g)].map((match) => match[1].replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"'));
}

test('both SCORM manifests are well-formed and declare one SCO per module with distinct identifiers and hrefs', async () => {
  const { manifestFor, moduleItemId, moduleResourceId, launcherFileName, publicFiles } = await loadBuildScorm();
  const { findRepositoryRoot, loadCourse } = await loadCourseLib();
  const course = loadCourse(findRepositoryRoot(root));
  assert.ok(course.modules.length > 1, 'the real course must have more than one module for this test to mean anything');

  for (const version of ['1.2', '2004']) {
    const manifestXml = manifestFor(course, version);
    assertWellFormedXml(manifestXml, `SCORM ${version} manifest`);

    const scoAttr = version === '1.2' ? 'adlcp:scormtype="sco"' : 'adlcp:scormType="sco"';
    const scoCount = manifestXml.split(scoAttr).length - 1;
    assert.equal(scoCount, course.modules.length, `SCORM ${version}: expected one SCO per module`);

    const itemIds = new Set();
    const resourceIds = new Set();
    const hrefs = new Set();
    for (const module of course.modules) {
      const itemId = moduleItemId(module);
      const resourceId = moduleResourceId(module);
      const href = launcherFileName(module);
      assert.ok(manifestXml.includes(`identifier="${itemId}"`), `SCORM ${version}: missing item identifier for ${module.id}`);
      assert.ok(manifestXml.includes(`identifierref="${resourceId}"`), `SCORM ${version}: item for ${module.id} must reference its own resource`);
      assert.ok(manifestXml.includes(`identifier="${resourceId}"`), `SCORM ${version}: missing resource identifier for ${module.id}`);
      assert.ok(manifestXml.includes(`href="${href}"`), `SCORM ${version}: missing launcher href for ${module.id}`);
      assert.ok(!itemIds.has(itemId), `SCORM ${version}: duplicate item identifier ${itemId}`);
      assert.ok(!resourceIds.has(resourceId), `SCORM ${version}: duplicate resource identifier ${resourceId}`);
      assert.ok(!hrefs.has(href), `SCORM ${version}: duplicate launcher href ${href}`);
      itemIds.add(itemId);
      resourceIds.add(resourceId);
      hrefs.add(href);
    }
    assert.equal(itemIds.size, course.modules.length);

    // The shared course files are declared once, in one dependency-of resource, not duplicated per SCO.
    assert.equal(manifestXml.match(/<resource identifier="res-shared"/g).length, 1);
    for (const name of publicFiles) assert.ok(manifestXml.includes(`href="${name}"`) || fileHrefsIn(manifestXml).includes(name), `res-shared must list ${name}`);
    assert.ok(publicFiles.includes('data/course-data-figures.js'), 'the shared resource lists the lesson figures file');
    assert.ok(publicFiles.indexOf('data/course-data-flow-examples.js') < publicFiles.indexOf('data/course-data-figures.js') && publicFiles.indexOf('data/course-data-figures.js') < publicFiles.indexOf('data/course-data-resources.js'), 'in browser load order');
    assert.equal((manifestXml.match(/<dependency identifierref="res-shared"\/>/g) || []).length, course.modules.length, 'every module SCO must depend on the shared resource');
  }
});

test('a module id containing characters needing escaping produces a well-formed manifest, a safe launcher filename, and a working route', async () => {
  const { manifestFor, moduleItemId, moduleResourceId, launcherFileName, launcherHtml, moduleRoute, safeToken } = await loadBuildScorm();
  const trickyModule = { id: 'a & b <c> "d" e/f', number: 3, title: 'Tricky & <Module> "Title"' };
  const course = { modules: [trickyModule] };

  for (const version of ['1.2', '2004']) {
    const manifestXml = manifestFor(course, version);
    assertWellFormedXml(manifestXml, `SCORM ${version} manifest with a tricky module id`);
    assert.ok(manifestXml.includes(moduleItemId(trickyModule)));
    assert.ok(manifestXml.includes(moduleResourceId(trickyModule)));
  }

  const token = safeToken(trickyModule.id);
  assert.match(token, /^[A-Za-z_][A-Za-z0-9_.-]*$/, 'safeToken must produce an XML-NCName-safe, filename-safe token');
  const href = launcherFileName(trickyModule);
  assert.match(href, /^launch-[A-Za-z0-9_.-]+\.html$/, 'the launcher filename must contain no characters unsafe for a zip entry name or URL');

  const html = launcherHtml(trickyModule);
  const route = moduleRoute(trickyModule);
  assert.ok(route.startsWith('#/module/'));
  assert.equal(decodeURIComponent(route.slice('#/module/'.length, route.indexOf('/lesson/'))), trickyModule.id, 'the route must decode back to the exact original module id');
  assert.ok(html.includes('index.html' + route), 'the launcher must redirect to the module\'s canonical lesson route');
  assert.ok(html.includes('location.replace('), 'the launcher must redirect immediately when scripting is available');
  assert.match(html, /<meta http-equiv="refresh"/, 'the launcher must also work without scripting');
});

test('built SCORM 1.2 and 2004 packages are readable zips whose entries match declared sizes and checksums, including every launcher and referenced file', async () => {
  const { buildScormPackages, crc32, launcherFileName, moduleRoute } = await loadBuildScorm();
  const { findRepositoryRoot, loadCourse } = await loadCourseLib();
  const repoRoot = findRepositoryRoot(root);
  const course = loadCourse(repoRoot);
  const tmp = mkTmp('build-scorm-package-');
  try {
    const written = buildScormPackages(repoRoot, tmp);
    assert.equal(written.length, 2);

    for (const zipPath of written) {
      const buffer = fs.readFileSync(zipPath);
      const entries = readStoredZip(buffer, crc32);
      assert.ok(entries.has('imsmanifest.xml'), `${zipPath} must contain imsmanifest.xml`);
      const manifestXml = entries.get('imsmanifest.xml').toString('utf8');

      // Every <file> the manifest references must actually be present in the zip.
      for (const href of fileHrefsIn(manifestXml)) {
        assert.ok(entries.has(href), `${path.basename(zipPath)}: manifest references ${href}, which is missing from the zip`);
      }

      // The CSP meta (connect-src 'self') would block xAPI to a configured LRS inside an LMS, so exports drop it.
      const packagedIndex = entries.get('index.html').toString('utf8');
      // Every script the packaged page loads is in the zip, the lesson figures among them, in load order.
      const scripts = [...packagedIndex.matchAll(/<script[^>]*\ssrc="([^"]+)"/g)].map((match) => match[1]);
      assert.ok(scripts.includes('data/course-data-figures.js'), 'the packaged page loads data/course-data-figures.js');
      assert.ok(scripts.indexOf('data/course-data-flow-examples.js') < scripts.indexOf('data/course-data-figures.js') && scripts.indexOf('data/course-data-figures.js') < scripts.indexOf('data/course-data-resources.js'), 'figures load after the flow examples and before the resources');
      for (const src of scripts) assert.ok(entries.has(src), `${path.basename(zipPath)}: the page loads ${src}, which is missing from the zip`);
      assert.ok(entries.get('data/course-data-figures.js').toString('utf8').includes('figure'), 'the packaged figures file has content');
      assert.doesNotMatch(packagedIndex, /Content-Security-Policy/i, 'packaged index.html must not carry the CSP meta');
      assert.ok(packagedIndex.includes('<script>(function'), 'packaged index.html keeps the theme bootstrap');

      // Every module gets a launcher file, present in the zip, pointing at its own route.
      for (const module of course.modules) {
        const href = launcherFileName(module);
        assert.ok(entries.has(href), `${path.basename(zipPath)}: launcher for ${module.id} is missing from the zip`);
        const launcherText = entries.get(href).toString('utf8');
        assert.ok(launcherText.includes('index.html' + moduleRoute(module)), `${path.basename(zipPath)}: launcher for ${module.id} does not point at its module route`);
      }
    }
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});
