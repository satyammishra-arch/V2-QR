import JSZip from 'jszip';
import qrCodeStylingUmd from 'qr-code-styling/lib/qr-code-styling.js?raw';
import { BRANDING_CONFIG, BrandingConfig } from '../config/branding';
import { prepareLogoDataUrl, triggerBlobDownload } from './qrGenerator';

export interface StaticExportBundle {
  html: string;
  js: string;
  css: string;
  mergedHtml: string;
  htaccess: string;
  fallback404: string;
}

function escapeInlineScript(js: string): string {
  return js
    .replace(/<\/script/gi, '<\\/script')
    .replace(/<\?/g, '\\x3c?');
}

export async function buildStaticExportBundle(
  config: BrandingConfig = BRANDING_CONFIG,
  basePath = '/',
  defaultName = config.defaultName
): Promise<StaticExportBundle> {
  const cleanBase =
    basePath.trim() === '' || basePath.trim() === '/'
      ? '/'
      : `/${basePath.trim().replace(/^\/+|\/+$/g, '')}/`;

  const embeddedLogo =
    (await prepareLogoDataUrl(config.logoPath, config.backgroundColor)) || '';

  const css = `*,
*::before,
*::after {
  box-sizing: border-box;
  margin: 0;
  padding: 0;
}

html,
body {
  height: 100%;
  background-color: ${config.backgroundColor};
  color: ${config.foregroundColor};
  font-family: 'Lato', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
  -webkit-font-smoothing: antialiased;
}

.qr-page {
  min-height: 100vh;
  width: 100%;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 16px;
  background-color: ${config.backgroundColor};
}

#qr-root {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 100%;
  max-width: 340px;
}

#qr-root canvas,
#qr-root img {
  width: 100% !important;
  height: auto !important;
  max-width: 340px;
  display: block;
}

.qr-name {
  margin-top: 12px;
  max-width: 340px;
  text-align: center;
  font-size: 16px;
  font-weight: 700;
  color: ${config.foregroundColor};
  word-break: break-word;
}

.qr-empty {
  width: 100%;
  max-width: 360px;
  text-align: center;
}

.qr-hint {
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 12px;
  color: #5C4943;
  margin-bottom: 14px;
}

.qr-form {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.qr-form-row {
  display: flex;
  gap: 8px;
}

.qr-input {
  flex: 1;
  border: 1px solid #E5D4C3;
  border-radius: 8px;
  padding: 9px 12px;
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 13px;
  color: #421E18;
  outline: none;
}

.qr-input:focus {
  border-color: #AB4531;
}

.qr-btn {
  border: none;
  border-radius: 8px;
  background-color: #421E18;
  color: #FFFFFF;
  font-weight: 700;
  font-size: 12px;
  padding: 9px 16px;
  cursor: pointer;
}

.qr-btn:hover {
  background-color: #AB4531;
}

.qr-downloads {
  margin-top: 20px;
  display: flex;
  gap: 10px;
}

.qr-dl-btn {
  border-radius: 8px;
  padding: 8px 16px;
  font-size: 12px;
  font-weight: 700;
  cursor: pointer;
  border: 1px solid #421E18;
}

.qr-dl-png {
  background-color: #421E18;
  color: #FFFFFF;
}

.qr-dl-svg {
  background-color: #FFFFFF;
  color: #421E18;
}
`;

  const appLogic = `
(function () {
  /* To set a fixed Form Name in code, edit "defaultName" inside CONFIG below (e.g. "defaultName":"Alumni Form") */
  var CONFIG = ${JSON.stringify({
    basePath: cleanBase,
    defaultName: (defaultName || '').trim(),
    foregroundColor: config.foregroundColor,
    cornerColor: config.cornerColor,
    backgroundColor: config.backgroundColor,
    dotsType: config.dotsType,
    cornersSquareType: config.cornersSquareType,
    cornersDotType: config.cornersDotType,
    errorCorrectionLevel: config.errorCorrectionLevel,
    logoSize: config.logoSize,
    qrSize: config.qrSize,
    exportScale: config.exportScale,
    logoDataUrl: embeddedLogo,
  })};

  function safeDecode(str) {
    try {
      return decodeURIComponent(str);
    } catch (e) {
      return str;
    }
  }

  function restoreProtocol(str) {
    return str.replace(/^(https?:)\\/([^/])/i, '$1//$2');
  }

  function extractQrData() {
    var originalPathname = window.location.pathname || '/';
    var pathname = originalPathname;
    var search = window.location.search || '';
    var hash = window.location.hash || '';

    var base = CONFIG.basePath.replace(/\\/+$/, '');
    if (base && pathname.indexOf(base) === 0) {
      pathname = pathname.slice(base.length) || '/';
    }

    var params = new URLSearchParams(search);
    var queryName = params.get('name');
    var queryDl = params.get('download');

    if (params.has('data')) {
      return {
        value: params.get('data') || '',
        name: queryName || '',
        download: queryDl
      };
    }

    var qrIdx = pathname.indexOf('/qr/');
    var sourcePath = pathname;
    if (qrIdx === -1) {
      qrIdx = originalPathname.indexOf('/qr/');
      sourcePath = originalPathname;
    }

    if (qrIdx !== -1) {
      var tail = sourcePath.slice(qrIdx + 4);
      if (tail) {
        var decoded = restoreProtocol(safeDecode(tail));
        params.delete('download');
        params.delete('name');
        var restSearch = params.toString() ? '?' + params.toString() : '';
        return {
          value: decoded + restSearch + hash,
          name: queryName || '',
          download: queryDl
        };
      }
    }

    if (hash && hash.length > 1) {
      var rawHash = hash.slice(1);
      var qIdx = rawHash.indexOf('?');
      var hashPath = qIdx !== -1 ? rawHash.slice(0, qIdx) : rawHash;
      var hashSearch = qIdx !== -1 ? rawHash.slice(qIdx + 1) : '';
      var hashParams = new URLSearchParams(hashSearch);
      var hashName = hashParams.get('name') || queryName || '';
      var hashDl = hashParams.get('download') || queryDl;

      if (hashParams.has('data')) {
        return {
          value: hashParams.get('data') || '',
          name: hashName,
          download: hashDl
        };
      }

      var decodedHashPath = safeDecode(hashPath);
      if (decodedHashPath.indexOf('/qr/') === 0) {
        decodedHashPath = decodedHashPath.slice(4);
      } else if (decodedHashPath.indexOf('qr/') === 0) {
        decodedHashPath = decodedHashPath.slice(3);
      }
      hashParams.delete('download');
      hashParams.delete('name');
      var restHashSearch = hashParams.toString() ? '?' + hashParams.toString() : '';
      return {
        value: decodedHashPath + restHashSearch,
        name: hashName,
        download: hashDl
      };
    }

    return { value: '', name: queryName || '', download: queryDl };
  }

  function createQrInstance(value, renderSize, renderType) {
    var safeLogoSize = value.length <= 12
      ? Math.min(CONFIG.logoSize, 0.26)
      : Math.min(CONFIG.logoSize, 0.32);

    return new window.QRCodeStyling({
      width: renderSize,
      height: renderSize,
      type: renderType,
      data: value,
      image: CONFIG.logoDataUrl || undefined,
      margin: Math.max(12, Math.round(renderSize * 0.04)),
      qrOptions: {
        typeNumber: 0,
        mode: 'Byte',
        errorCorrectionLevel: CONFIG.errorCorrectionLevel
      },
      imageOptions: {
        hideBackgroundDots: true,
        imageSize: safeLogoSize,
        margin: Math.max(3, Math.round(renderSize * 0.01)),
        crossOrigin: 'anonymous'
      },
      dotsOptions: {
        color: CONFIG.foregroundColor,
        type: CONFIG.dotsType
      },
      backgroundOptions: {
        color: CONFIG.backgroundColor
      },
      cornersSquareOptions: {
        color: CONFIG.cornerColor,
        type: CONFIG.cornersSquareType
      },
      cornersDotOptions: {
        color: CONFIG.foregroundColor,
        type: CONFIG.cornersDotType
      }
    });
  }

  var currentRenderSeq = 0;

  function wrapLines(ctx, text, maxWidth) {
    var words = text.trim().split(/\\s+/).filter(Boolean);
    if (!words.length) return [];
    var lines = [];
    var cur = words[0];
    for (var i = 1; i < words.length; i++) {
      var cand = cur + ' ' + words[i];
      if (ctx.measureText(cand).width <= maxWidth) {
        cur = cand;
      } else {
        lines.push(cur);
        cur = words[i];
      }
    }
    lines.push(cur);
    return lines;
  }

  function composeWithLabel(qrBlob, label) {
    var trimmed = (label || '').trim();
    if (!trimmed) return Promise.resolve(qrBlob);
    return new Promise(function (resolve) {
      var objUrl = URL.createObjectURL(qrBlob);
      var img = new Image();
      img.onload = function () {
        URL.revokeObjectURL(objUrl);
        var w = img.naturalWidth || 1024;
        var h = img.naturalHeight || 1024;
        var fontSize = Math.max(24, Math.round(w * 0.046));
        var font = '700 ' + fontSize + 'px Lato, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif';
        var probe = document.createElement('canvas').getContext('2d');
        if (!probe) { resolve(qrBlob); return; }
        probe.font = font;
        var sidePad = Math.round(w * 0.06);
        var lines = wrapLines(probe, trimmed, Math.max(100, w - sidePad * 2));
        if (!lines.length) { resolve(qrBlob); return; }
        var lineHeight = Math.round(fontSize * 1.32);
        var topGap = Math.round(w * 0.008);
        var bottomPad = Math.round(w * 0.04);
        var outCanvas = document.createElement('canvas');
        outCanvas.width = w;
        outCanvas.height = h + topGap + lines.length * lineHeight + bottomPad;
        var ctx = outCanvas.getContext('2d');
        if (!ctx) { resolve(qrBlob); return; }
        ctx.fillStyle = CONFIG.backgroundColor || '#FFFFFF';
        ctx.fillRect(0, 0, outCanvas.width, outCanvas.height);
        ctx.drawImage(img, 0, 0, w, h);
        ctx.font = font;
        ctx.fillStyle = CONFIG.foregroundColor || '#421E18';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'top';
        for (var i = 0; i < lines.length; i++) {
          ctx.fillText(lines[i], w / 2, h + topGap + i * lineHeight);
        }
        outCanvas.toBlob(function (b) {
          resolve(b || qrBlob);
        }, 'image/png');
      };
      img.onerror = function () {
        URL.revokeObjectURL(objUrl);
        resolve(qrBlob);
      };
      img.src = objUrl;
    });
  }

  function blobToDataUrl(blob) {
    return new Promise(function (resolve, reject) {
      var reader = new FileReader();
      reader.onload = function () {
        resolve(typeof reader.result === 'string' ? reader.result : '');
      };
      reader.onerror = function () {
        reject(new Error('PNG encode failed'));
      };
      reader.readAsDataURL(blob);
    });
  }

  function triggerBlobSave(blob, filename) {
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
  }

  function render() {
    var seq = ++currentRenderSeq;
    var root = document.getElementById('qr-root');
    var nameEl = document.getElementById('qr-name');
    var empty = document.getElementById('qr-empty');
    var downloads = document.getElementById('qr-downloads');
    var data = extractQrData();
    var value = data.value;
    var displayName = (data.name || CONFIG.defaultName || '').trim();

    if (!value) {
      root.innerHTML = '';
      if (nameEl) {
        nameEl.textContent = '';
        nameEl.style.display = 'none';
      }
      downloads.style.display = 'none';
      empty.style.display = 'block';
      return;
    }

    empty.style.display = 'none';
    if (nameEl) {
      nameEl.textContent = '';
      nameEl.style.display = 'none';
    }

    var pngSize = Math.min(2048, CONFIG.qrSize * CONFIG.exportScale);
    var qr = createQrInstance(value, pngSize, 'canvas');
    var latestPngBlob = null;

    qr.getRawData('png')
      .then(function (raw) {
        if (!raw) throw new Error('Empty PNG');
        var rawBlob = raw instanceof Blob ? raw : new Blob([raw], { type: 'image/png' });
        return composeWithLabel(rawBlob, displayName);
      })
      .then(function (finalBlob) {
        latestPngBlob = finalBlob;
        return blobToDataUrl(finalBlob);
      })
      .then(function (dataUrl) {
        if (seq !== currentRenderSeq) return;
        root.innerHTML = '';
        var img = document.createElement('img');
        img.src = dataUrl;
        img.alt = displayName ? 'QR code for ' + value + ' — ' + displayName : 'QR code for ' + value;
        root.appendChild(img);
      })
      .catch(function () {
        if (seq !== currentRenderSeq) return;
        root.innerHTML = '';
        createQrInstance(value, 680, 'canvas').append(root);
        if (nameEl && displayName) {
          nameEl.textContent = displayName;
          nameEl.style.display = 'block';
        }
      });

    var dl = data.download;
    if (dl === '1' || dl === 'true') {
      downloads.style.display = 'flex';
      document.getElementById('dl-png').onclick = function () {
        if (latestPngBlob) {
          triggerBlobSave(latestPngBlob, value + '.png');
          return;
        }
        createQrInstance(value, pngSize, 'canvas').getRawData('png').then(function (raw) {
          if (!raw) return;
          var rawBlob = raw instanceof Blob ? raw : new Blob([raw], { type: 'image/png' });
          return composeWithLabel(rawBlob, displayName);
        }).then(function (finalBlob) {
          if (finalBlob) triggerBlobSave(finalBlob, value + '.png');
        });
      };
      document.getElementById('dl-svg').onclick = function () {
        createQrInstance(value, CONFIG.qrSize, 'svg').download({ name: value, extension: 'svg' });
      };
    } else {
      downloads.style.display = 'none';
    }
  }

  function init() {
    var form = document.getElementById('qr-form');
    if (form) {
      form.addEventListener('submit', function (e) {
        e.preventDefault();
        var input = document.getElementById('qr-input');
        var nameInput = document.getElementById('qr-name-input');
        var val = (input && input.value ? input.value : '').trim();
        var nameVal = (nameInput && nameInput.value ? nameInput.value : '').trim();
        if (!val) return;
        var prefix = CONFIG.basePath.replace(/\\/+$/, '');
        var target = prefix + '/qr/' + encodeURIComponent(val) + (nameVal ? '?name=' + encodeURIComponent(nameVal) : '');
        window.history.pushState({}, '', target);
        render();
      });
    }
    window.addEventListener('popstate', render);
    window.addEventListener('hashchange', render);
    window.addEventListener('pageshow', render);
    render();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
`;

  const js = `/* SmartQR Standalone Bundle (qr-code-styling UMD + SmartQR URL Router) */
${qrCodeStylingUmd}
${appLogic}`;

  const bodyMarkup = `  <main class="qr-page">
    <div id="qr-root"></div>
    <p id="qr-name" class="qr-name" style="display:none;"></p>
    <div id="qr-downloads" class="qr-downloads" style="display:none;">
      <button id="dl-png" type="button" class="qr-dl-btn qr-dl-png">PNG</button>
      <button id="dl-svg" type="button" class="qr-dl-btn qr-dl-svg">SVG</button>
    </div>
    <div id="qr-empty" class="qr-empty" style="display:none;">
      <p class="qr-hint">Append /qr/YOUR_ID?name=FORM_NAME or ?data=YOUR_ID&amp;name=FORM_NAME</p>
      <form id="qr-form" class="qr-form">
        <div class="qr-form-row">
          <input id="qr-input" type="text" class="qr-input" placeholder="IITKDF20261234" />
          <button type="submit" class="qr-btn">Open</button>
        </div>
        <input id="qr-name-input" type="text" class="qr-input" placeholder="Form / Display Name (optional)" />
      </form>
    </div>
  </main>`;

  const spaRestoreScript = `  <script>
    (function (l) {
      if (l.search[1] === '/') {
        var decoded = l.search.slice(1).split('&').map(function (s) {
          return s.replace(/~and~/g, '&');
        }).join('?');
        var basePrefix = l.pathname.endsWith('/') ? l.pathname.slice(0, -1) : l.pathname;
        window.history.replaceState(null, '', basePrefix + decoded + l.hash);
      }
    })(window.location);
  </script>`;

  const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>SmartQR</title>
  <link rel="stylesheet" href="${cleanBase}style.css" />
${spaRestoreScript}
</head>
<body>
${bodyMarkup}
  <script src="${cleanBase}app.js" defer></script>
</body>
</html>
`;

  const mergedHtml = `<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>SmartQR</title>
  <style>
${css}
  </style>
${spaRestoreScript}
</head>
<body>
${bodyMarkup}
  <script>
${escapeInlineScript(js)}
  </script>
</body>
</html>
`;

  const htaccess = `<IfModule mod_rewrite.c>
  RewriteEngine On
  RewriteBase ${cleanBase}
  RewriteRule ^index\\.html$ - [L]
  RewriteCond %{REQUEST_FILENAME} !-f
  RewriteCond %{REQUEST_FILENAME} !-d
  RewriteRule . ${cleanBase}index.html [L]
</IfModule>
`;

  const fallback404 = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>SmartQR</title>
  <script>
    var l = window.location;
    var firstSegment = l.pathname.split('/')[1] || '';
    var isRepoSubpath = l.hostname.endsWith('.github.io') && firstSegment !== '' && firstSegment !== 'qr';
    var pathSegmentsToKeep = isRepoSubpath ? 1 : 0;
    l.replace(
      l.protocol + '//' + l.hostname + (l.port ? ':' + l.port : '') +
      l.pathname.split('/').slice(0, 1 + pathSegmentsToKeep).join('/') + '/?/' +
      l.pathname.slice(1).split('/').slice(pathSegmentsToKeep).join('/').replace(/&/g, '~and~') +
      (l.search ? '&' + l.search.slice(1).replace(/&/g, '~and~') : '') + l.hash
    );
  </script>
</head>
<body></body>
</html>
`;

  return { html, js, css, mergedHtml, htaccess, fallback404 };
}

export async function downloadThreeFilesZip(bundle: StaticExportBundle): Promise<void> {
  const zip = new JSZip();
  zip.file('index.html', bundle.html);
  zip.file('app.js', bundle.js);
  zip.file('style.css', bundle.css);
  zip.file('htaccess.example.txt', bundle.htaccess);
  zip.file('404.html', bundle.fallback404);
  const blob = await zip.generateAsync({ type: 'blob' });
  triggerBlobDownload(blob, 'smartqr-3-files.zip');
}

export function downloadMergedSingleFile(bundle: StaticExportBundle): void {
  const blob = new Blob([bundle.mergedHtml], { type: 'text/html;charset=utf-8' });
  triggerBlobDownload(blob, 'index.html');
}

export function downloadIndividualFile(
  content: string,
  filename: string,
  mimeType: string
): void {
  const blob = new Blob([content], { type: mimeType });
  triggerBlobDownload(blob, filename);
}
