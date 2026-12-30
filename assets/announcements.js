const DailyAnnouncements = (() => {
  // 零敏感信息设计：公开仓库绝不写入私人文件夹 ID、邮箱、Client ID、令牌或私有索引。
  // 所有 OAuth 客户端 ID 与目录绑定均仅保存在当前用户本机浏览器 localStorage。
  const CFG_KEY = 'tradelog_announcements_drive_cfg_v1';
  const CACHE_KEY = 'tradelog_announcements_index_v1';
  const TOKEN_KEY = 'tradelog_announcements_token_v1';
  const DB_NAME = 'tradelog_announcements_pdf_cache';
  const DB_STORE = 'pdfs';
  const DRIVE_SCOPE = 'https://www.googleapis.com/auth/drive.readonly';
  const GIS_SRC = 'https://accounts.google.com/gsi/client';
  const DRIVE_API = 'https://www.googleapis.com/drive/v3/files';

  const DEFAULT_CFG = {
    clientId: '',
    rootTarget: 'TradeLog_PRO_每日公告',
    papersTarget: '期货交易研究综述',
    briefingTarget: '期货交易简报',
    resolvedIds: {}
  };

  const LANES = [
    {
      key: 'papers',
      title: '期货交易研究综述',
      subtitle: 'Gemini 任务「生成期货交易论文简报PDF」· 工作日约 09:00',
      icon: 'file-lines',
      cfgField: 'papersTarget'
    },
    {
      key: 'briefing',
      title: '期货交易简报',
      subtitle: 'Gemini 任务「每日英文期货交易简报」· 每天约 08:00',
      icon: 'newspaper',
      cfgField: 'briefingTarget'
    }
  ];

  let rootEl = null;
  let dialogEl = null;
  let dbPromise = null;
  let gisPromise = null;
  let busy = false;
  let openingId = '';
  let studySyncRunning = false;
  let viewMode = 'both'; // 'both' | 'papers' | 'briefing'
  let searchQuery = '';
  let statusText = '';
  let statusKind = ''; // '' | 'syncing' | 'error' | 'ok'
  let tokenState = loadSessionToken();
  let cachedBlobIds = new Set();
  let state = loadIndexCache();

  const safe = v => (typeof escapeHtml === 'function' ? escapeHtml(String(v ?? '')) : String(v ?? '').replace(/[&<>"']/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m])));
  const icon = name => `<i class="fa-solid fa-${name}" aria-hidden="true"></i>`;

  function loadCfg() {
    try {
      const raw = JSON.parse(localStorage.getItem(CFG_KEY) || '{}');
      return {
        clientId: typeof raw.clientId === 'string' ? raw.clientId.trim() : '',
        rootTarget: typeof raw.rootTarget === 'string' && raw.rootTarget.trim() ? raw.rootTarget.trim() : DEFAULT_CFG.rootTarget,
        papersTarget: typeof raw.papersTarget === 'string' && raw.papersTarget.trim() ? raw.papersTarget.trim() : DEFAULT_CFG.papersTarget,
        briefingTarget: typeof raw.briefingTarget === 'string' && raw.briefingTarget.trim() ? raw.briefingTarget.trim() : DEFAULT_CFG.briefingTarget,
        resolvedIds: raw.resolvedIds && typeof raw.resolvedIds === 'object' ? { ...raw.resolvedIds } : {}
      };
    } catch {
      return { ...DEFAULT_CFG, resolvedIds: {} };
    }
  }

  function saveCfg(cfg) {
    try {
      localStorage.setItem(CFG_KEY, JSON.stringify(cfg));
    } catch {}
  }

  function loadIndexCache() {
    try {
      const raw = JSON.parse(localStorage.getItem(CACHE_KEY) || '{}');
      return {
        papers: Array.isArray(raw.papers) ? raw.papers : [],
        briefing: Array.isArray(raw.briefing) ? raw.briefing : [],
        syncedAt: Number.isFinite(raw.syncedAt) ? raw.syncedAt : 0,
        warnings: Array.isArray(raw.warnings) ? raw.warnings : []
      };
    } catch {
      return { papers: [], briefing: [], syncedAt: 0, warnings: [] };
    }
  }

  function saveIndexCache() {
    try {
      localStorage.setItem(CACHE_KEY, JSON.stringify(state));
    } catch {}
  }

  function loadSessionToken() {
    try {
      const raw = JSON.parse(sessionStorage.getItem(TOKEN_KEY) || 'null');
      if (raw && typeof raw.token === 'string' && Number.isFinite(raw.expiresAt) && raw.expiresAt > Date.now() + 15000) {
        return raw;
      }
    } catch {}
    return null;
  }

  function saveSessionToken(token, expiresInSec) {
    tokenState = {
      token,
      expiresAt: Date.now() + Math.max(60, Number(expiresInSec) || 3500) * 1000
    };
    try {
      sessionStorage.setItem(TOKEN_KEY, JSON.stringify(tokenState));
    } catch {}
  }

  function clearSessionToken() {
    tokenState = null;
    try {
      sessionStorage.removeItem(TOKEN_KEY);
    } catch {}
  }

  function hasValidToken() {
    return !!(tokenState && tokenState.token && tokenState.expiresAt > Date.now() + 15000);
  }

  function openDb() {
    if (dbPromise) return dbPromise;
    dbPromise = new Promise((resolve, reject) => {
      const req = indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = () => {
        if (!req.result.objectStoreNames.contains(DB_STORE)) {
          req.result.createObjectStore(DB_STORE);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
    return dbPromise;
  }

  async function cacheKey(file) {
    return `${file.id}::${file.modifiedTime || file.size || 0}`;
  }

  async function readCachedPdf(file) {
    try {
      const db = await openDb();
      const key = await cacheKey(file);
      return await new Promise((resolve, reject) => {
        const tx = db.transaction(DB_STORE, 'readonly');
        const req = tx.objectStore(DB_STORE).get(key);
        req.onsuccess = () => resolve(req.result || null);
        req.onerror = () => reject(req.error);
      });
    } catch {
      return null;
    }
  }

  async function writeCachedPdf(file, blob) {
    try {
      const db = await openDb();
      const key = await cacheKey(file);
      await new Promise((resolve, reject) => {
        const tx = db.transaction(DB_STORE, 'readwrite');
        tx.objectStore(DB_STORE).put(blob, key);
        tx.oncomplete = () => resolve();
        tx.onerror = tx.onabort = () => reject(tx.error);
      });
      cachedBlobIds.add(file.id);
    } catch {}
  }

  async function refreshCachedIds() {
    try {
      const db = await openDb();
      const keys = await new Promise((resolve, reject) => {
        const tx = db.transaction(DB_STORE, 'readonly');
        const req = tx.objectStore(DB_STORE).getAllKeys();
        req.onsuccess = () => resolve(req.result || []);
        req.onerror = () => reject(req.error);
      });
      cachedBlobIds = new Set(keys.map(k => String(k).split('::')[0]));
    } catch {
      cachedBlobIds = new Set();
    }
  }

  async function clearPdfCache() {
    try {
      const db = await openDb();
      await new Promise((resolve, reject) => {
        const tx = db.transaction(DB_STORE, 'readwrite');
        tx.objectStore(DB_STORE).clear();
        tx.oncomplete = () => resolve();
        tx.onerror = tx.onabort = () => reject(tx.error);
      });
    } catch {}
    cachedBlobIds.clear();
    state = { papers: [], briefing: [], syncedAt: 0, warnings: [] };
    localStorage.removeItem(CACHE_KEY);
  }

  function formatSize(bytes) {
    const n = Number(bytes) || 0;
    if (!n) return '';
    if (n >= 1048576) return (n / 1048576).toFixed(1) + ' MB';
    if (n >= 1024) return Math.round(n / 1024) + ' KB';
    return n + ' B';
  }

  function formatClock(ts) {
    if (!ts) return '';
    return new Date(ts).toLocaleString('zh-CN', {
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false
    });
  }

  function todayStr() {
    const d = new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }

  // 从文件名（如 futures_papers_2026_12_23.pdf、futures_papers_2026_12_18_19.pdf、futures_briefing_20261223.pdf）提取标准日期用于倒序排序
  function extractReportDate(name, modifiedTime) {
    const str = String(name || '');
    let m = str.match(/(20\d{2})[_-](\d{2})[_-](\d{2})(?:[_-](\d{2}))?/);
    if (m) {
      const endDay = m[4] && Number(m[4]) >= 1 && Number(m[4]) <= 31 ? m[4] : m[3];
      return {
        sortKey: `${m[1]}-${m[2]}-${endDay}`,
        label: m[4] ? `${m[1]}-${m[2]}-${m[3]}~${m[4]}` : `${m[1]}-${m[2]}-${m[3]}`
      };
    }
    m = str.match(/(20\d{2})(\d{2})(\d{2})/);
    if (m) {
      const iso = `${m[1]}-${m[2]}-${m[3]}`;
      return { sortKey: iso, label: iso };
    }
    if (modifiedTime) {
      const d = new Date(modifiedTime);
      if (!Number.isNaN(d.getTime())) {
        const iso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
        return { sortKey: iso, label: iso };
      }
    }
    return { sortKey: '0000-00-00', label: '未知日期' };
  }

  // 支持输入文件夹名称、文件夹 ID 或完整 Google Drive 链接
  function parseDriveTarget(input) {
    const raw = String(input || '').trim();
    if (!raw) return { kind: 'empty', value: '' };
    const urlMatch = raw.match(/\/folders\/([A-Za-z0-9_-]{10,})/) || raw.match(/[?&]id=([A-Za-z0-9_-]{10,})/);
    if (urlMatch) return { kind: 'id', value: urlMatch[1] };
    if (/^[A-Za-z0-9_-]{20,}$/.test(raw) && !/^TradeLog/i.test(raw)) {
      return { kind: 'id', value: raw };
    }
    return { kind: 'name', value: raw };
  }

  function escapeDriveQuery(val) {
    return String(val).replace(/\\/g, '\\\\').replace(/'/g, "\\'");
  }

  function loadGisScript() {
    if (window.google?.accounts?.oauth2) return Promise.resolve();
    if (gisPromise) return gisPromise;
    gisPromise = new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = GIS_SRC;
      script.async = true;
      script.defer = true;
      script.onload = () => {
        if (window.google?.accounts?.oauth2) resolve();
        else reject(new Error('Google 登录组件未能初始化'));
      };
      script.onerror = () => {
        gisPromise = null;
        reject(new Error('无法加载 Google 身份验证服务，请检查网络连通性'));
      };
      document.head.appendChild(script);
    });
    return gisPromise;
  }

  async function requestAccessToken(clientId, prompt = '') {
    await loadGisScript();
    return new Promise((resolve, reject) => {
      let settled = false;
      const timer = setTimeout(() => {
        if (!settled) {
          settled = true;
          reject(new Error('Google 授权超时或窗口被拦截，请允许弹窗后重试'));
        }
      }, 120000);
      const tokenClient = window.google.accounts.oauth2.initTokenClient({
        client_id: clientId,
        scope: DRIVE_SCOPE,
        callback: resp => {
          if (settled) return;
          settled = true;
          clearTimeout(timer);
          if (resp.error) {
            reject(new Error(`Google 授权失败：${resp.error_description || resp.error}`));
            return;
          }
          saveSessionToken(resp.access_token, resp.expires_in);
          resolve(resp.access_token);
        },
        error_callback: err => {
          if (settled) return;
          settled = true;
          clearTimeout(timer);
          reject(new Error(err?.type === 'popup_closed' ? '已取消 Google 登录' : 'Google 登录窗口被阻止，请允许弹窗后重试'));
        }
      });
      tokenClient.requestAccessToken({ prompt });
    });
  }

  async function driveJson(params, token) {
    const url = new URL(DRIVE_API);
    for (const [k, v] of Object.entries(params)) {
      if (v !== undefined && v !== null && v !== '') url.searchParams.set(k, String(v));
    }
    const res = await fetch(url.toString(), {
      headers: { Authorization: `Bearer ${token}` },
      cache: 'no-store'
    });
    if (res.status === 401) {
      clearSessionToken();
      throw new Error('Google 登录状态已过期，请重新点击「立即同步」授权');
    }
    if (!res.ok) {
      let detail = '';
      try {
        const body = await res.json();
        detail = body?.error?.message || '';
      } catch {}
      throw new Error(`Google Drive 接口错误 (${res.status})${detail ? '：' + detail : ''}`);
    }
    return res.json();
  }

  async function findFolderByName(name, parentId, token) {
    const parts = [
      `name = '${escapeDriveQuery(name)}'`,
      "mimeType = 'application/vnd.google-apps.folder'",
      'trashed = false'
    ];
    if (parentId) parts.push(`'${escapeDriveQuery(parentId)}' in parents`);
    const data = await driveJson({
      q: parts.join(' and '),
      fields: 'files(id,name,modifiedTime)',
      orderBy: 'modifiedTime desc',
      pageSize: 10,
      supportsAllDrives: true,
      includeItemsFromAllDrives: true
    }, token);
    return data.files?.[0]?.id || '';
  }

  async function resolveLaneFolders(cfg, token) {
    const nextResolved = { ...(cfg.resolvedIds || {}) };
    const rootParsed = parseDriveTarget(cfg.rootTarget);
    let rootId = rootParsed.kind === 'id' ? rootParsed.value : (nextResolved[`root:${rootParsed.value}`] || '');

    if (!rootId && rootParsed.kind === 'name') {
      rootId = await findFolderByName(rootParsed.value, '', token);
      if (rootId) nextResolved[`root:${rootParsed.value}`] = rootId;
    }

    const folderIds = {};
    for (const lane of LANES) {
      const target = parseDriveTarget(cfg[lane.cfgField]);
      if (target.kind === 'id') {
        folderIds[lane.key] = target.value;
        continue;
      }
      const cacheKeyName = `${lane.key}:${rootId || 'any'}:${target.value}`;
      let id = nextResolved[cacheKeyName] || '';
      if (!id && rootId) {
        id = await findFolderByName(target.value, rootId, token);
      }
      if (!id) {
        id = await findFolderByName(target.value, '', token);
      }
      if (id) nextResolved[cacheKeyName] = id;
      folderIds[lane.key] = id;
    }

    cfg.resolvedIds = nextResolved;
    saveCfg(cfg);
    return folderIds;
  }

  async function listFolderPdfs(folderId, token) {
    const files = [];
    let pageToken = '';
    do {
      const data = await driveJson({
        q: `'${escapeDriveQuery(folderId)}' in parents and trashed = false and (mimeType = 'application/pdf' or name contains '.pdf')`,
        fields: 'nextPageToken,files(id,name,size,modifiedTime,createdTime,mimeType,md5Checksum)',
        orderBy: 'modifiedTime desc',
        pageSize: 100,
        pageToken,
        supportsAllDrives: true,
        includeItemsFromAllDrives: true
      }, token);
      if (Array.isArray(data.files)) files.push(...data.files);
      pageToken = data.nextPageToken || '';
    } while (pageToken && files.length < 500);

    // 同名文件去重（保留最新修订），并严格按报告日期倒序
    const byName = new Map();
    for (const f of files) {
      if (!f || !f.id || !f.name) continue;
      const normName = f.name.toLowerCase();
      const prev = byName.get(normName);
      if (!prev || String(f.modifiedTime || '') > String(prev.modifiedTime || '')) {
        const dt = extractReportDate(f.name, f.modifiedTime || f.createdTime);
        byName.set(normName, {
          id: f.id,
          name: f.name,
          size: Number(f.size) || 0,
          modifiedTime: f.modifiedTime || f.createdTime || '',
          reportDate: dt.sortKey,
          dateLabel: dt.label
        });
      }
    }

    return [...byName.values()].sort((a, b) =>
      b.reportDate.localeCompare(a.reportDate) ||
      String(b.modifiedTime).localeCompare(String(a.modifiedTime)) ||
      b.name.localeCompare(a.name)
    );
  }

  async function fetchPdfBlob(file, interactive = true) {
    const cached = await readCachedPdf(file);
    if (cached) return cached;

    const cfg = loadCfg();
    if (!cfg.clientId) throw new Error('请先在「私密配置」中填入 Google OAuth 客户端 ID');

    let token = hasValidToken() ? tokenState.token : '';
    if (!token) {
      if (!interactive) throw new Error('登录状态已过期，请点击「立即同步」重新授权');
      token = await requestAccessToken(cfg.clientId, '');
    }

    let res = await fetch(`${DRIVE_API}/${encodeURIComponent(file.id)}?alt=media&supportsAllDrives=true`, {
      headers: { Authorization: `Bearer ${token}` },
      cache: 'no-store'
    });
    if (res.status === 401) {
      clearSessionToken();
      if (interactive) {
        token = await requestAccessToken(cfg.clientId, '');
        res = await fetch(`${DRIVE_API}/${encodeURIComponent(file.id)}?alt=media&supportsAllDrives=true`, {
          headers: { Authorization: `Bearer ${token}` },
          cache: 'no-store'
        });
      }
      if (res.status === 401) {
        clearSessionToken();
        throw new Error('Google 授权已过期，请点击「立即同步」后重试打开');
      }
    }
    if (!res.ok) throw new Error(`下载 PDF 失败 (${res.status})`);
    const rawBlob = await res.blob();
    if (!rawBlob || rawBlob.size === 0) throw new Error('下载到的 PDF 文件为空，请稍后重试');
    const pdfBlob = rawBlob.type === 'application/pdf' ? rawBlob : new Blob([rawBlob], { type: 'application/pdf' });
    await writeCachedPdf(file, pdfBlob);
    return pdfBlob;
  }

  async function syncNow(forcePrompt = false) {
    const cfg = loadCfg();
    if (!cfg.clientId) {
      openConfigDialog();
      return;
    }
    if (busy) return;
    busy = true;
    setStatus('正在连接私人 Google 云端硬盘并拉取最新公告…', 'syncing');
    render();
    try {
      const token = !forcePrompt && hasValidToken()
        ? tokenState.token
        : await requestAccessToken(cfg.clientId, forcePrompt ? 'consent' : '');

      setStatus('正在检索两栏私人归档目录…', 'syncing');
      render();

      const folderIds = await resolveLaneFolders(cfg, token);
      const warnings = [];
      const next = { papers: [], briefing: [], syncedAt: Date.now(), warnings };

      for (const lane of LANES) {
        const fid = folderIds[lane.key];
        if (!fid) {
          warnings.push(`未在 Google 云端硬盘找到「${cfg[lane.cfgField]}」目录（可点右上角「私密配置」核对名称或直接粘贴文件夹链接）`);
          continue;
        }
        next[lane.key] = await listFolderPdfs(fid, token);
      }

      state = next;
      saveIndexCache();
      await refreshCachedIds();
      updateHeaderBadge();
      const addedStudyCount = pushPapersMetadataToStudyCalendar(true);

      if (warnings.length) {
        setStatus(warnings[0], 'error');
      } else {
        const studyHint = state.papers.length
          ? (addedStudyCount > 0 ? `（新增 ${addedStudyCount} 份已入学习日历）` : '（已同步至学习日历）')
          : '';
        setStatus(`已同步私人云端硬盘 · 论文简报 ${state.papers.length} 份${studyHint} · 市场简报 ${state.briefing.length} 份 · ${formatClock(state.syncedAt)}`, 'ok');
      }

      if (state.papers.length) {
        extractPendingPaperReportsToStudyCalendar();
      }
    } catch (err) {
      setStatus(err?.message || '同步失败，请检查网络与 OAuth 配置', 'error');
    } finally {
      busy = false;
      render();
    }
  }

  const CJK_RADICAL_MAP = {
    '⺟': '母', '⺠': '民', '⺫': '目', '⺼': '肉', '⻁': '虎', '⻂': '衣', '⻃': '西', '⻄': '西',
    '⻅': '见', '⻆': '角', '⻉': '贝', '⻊': '足', '⻋': '车', '⻐': '钅', '⻓': '长', '⻔': '门',
    '⻗': '雨', '⻘': '青', '⻙': '韦', '⻚': '页', '⻛': '风', '⻜': '飞', '⻠': '食', '⻢': '马',
    '⻣': '骨', '⻤': '鬼', '⻥': '鱼', '⻦': '鸟', '⻧': '卤', '⻨': '麦', '⻩': '黄', '⻪': '齐',
    '⻫': '齐', '⻬': '齐', '⻭': '齿', '⻮': '齿', '⻯': '龙', '⻰': '龙', '⻲': '龟', '⻳': '龟'
  };
  const CJK_RADICAL_RE = new RegExp('[' + Object.keys(CJK_RADICAL_MAP).join('') + ']', 'g');

  function normalizePdfText(raw) {
    return String(raw || '')
      .replace(/[\u2F00-\u2FDF\uF900-\uFAFF\uFB00-\uFB06]/g, ch => ch.normalize('NFKC'))
      .replace(CJK_RADICAL_RE, ch => CJK_RADICAL_MAP[ch] || ch)
      .replace(/[\u2012\u2013\u2212]/g, '-')
      .replace(/\r\n?/g, '\n')
      // 清理 PDF 两端对齐在中文字符与中文标点间插入的多余空格（保留 ｜ 与 · 分隔符）
      .replace(/([\u4e00-\u9fff，。！？；：、（）《》“”‘’【】])[ \t]+(?=[\u4e00-\u9fff，。！？；：、（）《》“”‘’【】])/g, '$1')
      .replace(/([（《“‘【，。！？；：、])[ \t]+/g, '$1')
      .replace(/[ \t]+([）》”’】])/g, '$1');
  }

  function joinUrlOrLine(prev, next) {
    if (!prev) return next;
    if (!next) return prev;
    if (/https?:\/\/\S*$/.test(prev) && !/\s/.test(next) && !/^https?:\/\//i.test(next)) {
      return prev + next;
    }
    const tail = (prev.match(/\S+$/) || [''])[0];
    const head = next.split(/\s/)[0];
    if (tail && head && /^https?:\/\//i.test(tail + head) && !/^https?:\/\//i.test(tail)) {
      return prev + next;
    }
    return null;
  }

  function smartJoinLines(prev, next) {
    if (!prev) return next;
    if (!next) return prev;
    const urlJoined = joinUrlOrLine(prev, next);
    if (urlJoined !== null) return urlJoined;
    if (/[A-Za-z0-9]-$/.test(prev) && /^[A-Za-z0-9]/.test(next)) return prev + next;
    const a = prev[prev.length - 1];
    const b = next[0];
    if (/[A-Za-z0-9.,;:!?=)\]]/.test(a) && /[A-Za-z0-9(\[]/.test(b)) return prev + ' ' + next;
    return prev + next;
  }

  function isMetricHeadline(line) {
    const s = String(line || '').trim();
    if (!s || s.length > 26 || /[。！？；：:]$/.test(s)) return false;
    return /\d/.test(s) && !/^(?:第[一二三四五六七八九十]|一、|二、|三、)/.test(s);
  }

  function reflowPdfParagraphs(lines) {
    const blocks = [];
    let curBlock = [];
    for (const raw of lines) {
      const line = String(raw || '').trim();
      if (!line) {
        if (curBlock.length) {
          blocks.push(curBlock);
          curBlock = [];
        }
        continue;
      }
      curBlock.push(line);
    }
    if (curBlock.length) blocks.push(curBlock);

    const isExplicitList = line => /^(?:[•·\-]\s|\d+[\.、\)]\s)/.test(line);
    const isLabelBlock = line => /^(?:第[一二三四五六七八九十]+[，,、]|[^\s：:]{2,32}[：:])/.test(line);

    const paras = [];
    let prevWasMetric = false;
    for (const blk of blocks) {
      // 识别横向 KPI 指标卡：首行为简短数字指标，后续为无句号说明
      if (blk.length >= 2 && isMetricHeadline(blk[0]) && blk.slice(1).every(l => l.length <= 32)) {
        const desc = blk.slice(1).reduce((acc, l) => smartJoinLines(acc, l), '');
        if (desc && desc.length <= 84 && !/[。！？]$/.test(desc)) {
          paras.push(`• ${blk[0]}：${desc}`);
          prevWasMetric = true;
          continue;
        }
      }
      let cur = '';
      for (const line of blk) {
        if (!cur) { cur = line; continue; }
        const curDone = /[。！？；]$/.test(cur);
        if (curDone || isExplicitList(line) || (/[。！？；”’）]$/.test(cur) && isLabelBlock(line))) {
          paras.push(cur);
          cur = line;
        } else {
          cur = smartJoinLines(cur, line);
        }
      }
      if (cur) {
        // 若上一块不是指标卡且以半截句子结尾（跨页/跨栏截断），且当前块非列表项，则续接回上一段
        if (!prevWasMetric && paras.length && !/[。！？；：:”’）\]]$/.test(paras[paras.length - 1]) && !isExplicitList(cur)) {
          paras[paras.length - 1] = smartJoinLines(paras[paras.length - 1], cur);
        } else {
          paras.push(cur);
        }
        prevWasMetric = false;
      }
    }
    return paras.join('\n');
  }

  function parseReferenceSection(lines) {
    const refs = new Map();
    const startIdx = lines.findIndex(x => x.line && /^(?:[三四五六]、\s*)?(?:原始论文参考链接|参考来源链接|参考文献)/.test(x.line));
    if (startIdx < 0) return refs;
    let curNum = 0;
    let buf = [];
    const flush = () => {
      if (!curNum || !buf.length) return;
      const joined = buf.reduce((acc, s) => {
        if (!acc) return s;
        const urlJoined = joinUrlOrLine(acc, s);
        if (urlJoined !== null) return urlJoined;
        if (/[A-Za-z0-9]-$/.test(acc) && /^[A-Za-z0-9]/.test(s)) return acc + s;
        return acc + ' ' + s;
      }, '');
      const urlMatch = joined.match(/https?:\/\/[^\s)）\]】]+/);
      const url = urlMatch ? urlMatch[0].replace(/[.,;。，；]+$/, '') : '';
      let englishTitle = '';
      const m = joined.match(/\(\d{4}\)\.\s*(.+?)\.(?:\s+(?:Preprints\.org|MDPI|arXiv|SSRN|Economies|JRFM|Journal|Working|Documento|Report|http)|\s*$)/i);
      if (m) {
        englishTitle = m[1].replace(/\s+/g, ' ').trim();
      }
      refs.set(curNum, { fullRef: joined, url, englishTitle });
    };
    for (let i = startIdx + 1; i < lines.length; i++) {
      const line = lines[i].line;
      if (!line) continue;
      const m = line.match(/^(\d{1,2})\.\s+(.+)$/);
      if (m) {
        flush();
        curNum = Number(m[1]);
        buf = [m[2]];
      } else if (curNum) {
        buf.push(line);
      }
    }
    flush();
    return refs;
  }

  function extractPreTagChips(preTag) {
    if (!preTag) return [];
    const cleaned = preTag
      .replace(/^(?:全新收录|核心批次|48小时扩展|扩展收录)\s*[·•]?\s*/g, '')
      .replace(/20\d{2}-\d{2}-\d{2}(?:\/\d{2})?\s*(?:批次)?\s*/g, '')
      .trim();
    if (!cleaned) return [];
    return cleaned
      .split(/[·•|｜]/)
      .map(s => s.trim())
      .filter(s => s.length >= 2 && s.length <= 18 && !/^\d+$/.test(s))
      .slice(0, 3);
  }

  const META_KEY_RE = /^(英文原题|英文标题|原文标题|原题|作者与出处|作者与来源|作者|来源|出处|期刊|发表|原文链接|原文|链接|URL)\s*[：:]\s*(.*)$/i;
  const META_INLINE_SPLIT_RE = /\s*[|｜]\s*(?=(?:英文原题|英文标题|原文标题|原题|作者与出处|作者与来源|作者|来源|出处|期刊|发表|原文链接|原文|链接|URL)\s*[：:])/i;
  const PAPER_LOOKAHEAD_RE = /(?:英文原题|英文标题|原文标题|原题|作者(?:与(?:出处|来源))?|来源|出处|原文(?:链接)?|链接)[：:]|论文讲了啥/i;

  function parsePaperMetaLines(metaLines) {
    const records = [];
    const pushSegment = seg => {
      const trimmed = seg.trim();
      if (!trimmed) return;
      const m = trimmed.match(META_KEY_RE);
      if (m) {
        records.push({ key: m[1].toUpperCase(), rawKey: m[1], value: m[2].trim() });
      } else if (records.length) {
        const last = records[records.length - 1];
        last.value = smartJoinLines(last.value, trimmed);
      } else {
        records.push({ key: '_RAW', rawKey: '', value: trimmed });
      }
    };

    for (const raw of metaLines) {
      const line = String(raw || '').trim();
      if (!line) continue;
      for (const seg of line.split(META_INLINE_SPLIT_RE)) {
        pushSegment(seg);
      }
    }

    let englishTitle = '';
    let author = '';
    let venue = '';
    let sourceUrl = '';

    for (const rec of records) {
      const val = rec.value.trim();
      if (!val) continue;
      const urlHit = val.match(/https?:\/\/[^\s|｜)）\]】]+/);
      if (urlHit && !sourceUrl) {
        sourceUrl = urlHit[0].replace(/[.,;。，；]+$/, '');
      }
      const k = rec.rawKey;
      if (/^(?:英文原题|英文标题|原文标题|原题)$/.test(k)) {
        if (!englishTitle) englishTitle = val;
      } else if (k === '原文') {
        if (!/^https?:\/\//i.test(val) && !englishTitle) englishTitle = val;
      } else if (/^作者与(?:出处|来源)$/.test(k)) {
        const cleanVal = val.replace(/https?:\/\/\S+/g, '').trim();
        const pipeParts = cleanVal.split(/\s*[|｜]\s*/).map(s => s.trim()).filter(Boolean);
        if (pipeParts.length >= 2) {
          if (!author) author = pipeParts[0];
          if (!venue) venue = pipeParts.slice(1).join(' · ');
        } else {
          const dotParts = cleanVal.split(/\s*[·•]\s*/).map(s => s.trim()).filter(Boolean);
          if (dotParts.length >= 2) {
            if (!author) author = dotParts[0];
            if (!venue) venue = dotParts.slice(1).join(' · ');
          } else if (!author) {
            author = cleanVal;
          }
        }
      } else if (k === '作者') {
        if (!author) author = val.replace(/https?:\/\/\S+/g, '').replace(/\s*[|｜·•]+\s*$/, '').trim();
      } else if (/^(?:来源|出处|期刊|发表)$/.test(k)) {
        if (!venue) venue = val.replace(/https?:\/\/\S+/g, '').replace(/\s*[|｜·•]+\s*$/, '').trim();
      }
    }

    return {
      englishTitle: englishTitle.trim(),
      author: author.replace(/\s*[|｜·•]+\s*$/, '').trim(),
      venue: venue.replace(/\s*[|｜·•]+\s*$/, '').trim(),
      sourceUrl
    };
  }

  function isPageHeaderFooterLine(line) {
    return /^第\s*\d+\s*页(?:\s*\/\s*共\s*\d+\s*页)?(?:\s*期货交易|\s*英文期货|$)/.test(line);
  }

  function parseResearchOverviewPdf(pages) {
    if (!Array.isArray(pages) || !pages.length) return [];
    const allLines = [];
    for (const p of pages) {
      const norm = normalizePdfText(p.text);
      let skipBlankAfterHeader = false;
      for (const raw of norm.split('\n')) {
        const line = raw.trim();
        if (!line) {
          if (skipBlankAfterHeader) continue;
          if (allLines.length && allLines[allLines.length - 1].line !== '') {
            allLines.push({ page: p.page, line: '' });
          }
          continue;
        }
        if (isPageHeaderFooterLine(line)) {
          skipBlankAfterHeader = true;
          continue;
        }
        skipBlankAfterHeader = false;
        allLines.push({ page: p.page, line });
      }
    }
    if (!allLines.length) return [];

    const refs = parseReferenceSection(allLines);
    let endIdx = allLines.findIndex(x => x.line && /^(?:[三四五六]、\s*)?(?:本期)?(?:跨论文|原始论文参考链接|参考来源链接|参考文献)/.test(x.line));
    if (endIdx < 0) endIdx = allLines.length;
    const bodyLines = allLines.slice(0, endIdx);

    const lookaheadText = (idx, count = 10) => {
      const picked = [];
      for (let j = idx + 1; j < bodyLines.length && picked.length < count; j++) {
        if (bodyLines[j].line) picked.push(bodyLines[j].line);
      }
      return picked.join('\n');
    };
    const prevNonBlankLine = (idx, minIdx = 0) => {
      for (let j = idx - 1; j >= minIdx; j--) {
        if (bodyLines[j].line) return bodyLines[j].line;
      }
      return '';
    };

    // 模板 A：论文 01：标题 / 论文 1：标题 / Paper 01：标题
    let starts = [];
    for (let i = 0; i < bodyLines.length; i++) {
      const line = bodyLines[i].line;
      if (!line) continue;
      const m = line.match(/^(?:论文|篇目|Paper)\s*0?(\d{1,2})\s*[：:｜|]\s*(.*)$/i);
      if (m) {
        starts.push({ idx: i, num: Number(m[1]), firstTitle: m[2].trim(), page: bodyLines[i].page, format: 'A', preTag: '' });
      }
    }

    // 模板 C：01｜标题 / 02|标题（2026-12-30 起 Gemini 新版简报格式）
    if (starts.length < 2) {
      starts = [];
      for (let i = 0; i < bodyLines.length; i++) {
        const line = bodyLines[i].line;
        if (!line) continue;
        const m = line.match(/^0?(\d{1,2})\s*[｜|]\s*(.+)$/);
        if (!m) continue;
        if (!PAPER_LOOKAHEAD_RE.test(lookaheadText(i, 10))) continue;
        const prev = prevNonBlankLine(i, 0);
        const preTag = /(?:批次|扩展|·)/.test(prev) && prev.length < 95 && !/[。！？]$/.test(prev) ? prev : '';
        starts.push({ idx: i, num: Number(m[1]), firstTitle: m[2].trim(), page: bodyLines[i].page, format: 'C', preTag });
      }
    }

    // 模板 B：二、逐篇精读与实盘转化 -> 1. 标题 ...
    if (starts.length < 2) {
      starts = [];
      const sec2 = bodyLines.findIndex(x => x.line && /^二、\s*(?:逐篇精读|精读|论文精读)/.test(x.line));
      const from = sec2 >= 0 ? sec2 + 1 : 0;
      for (let i = from; i < bodyLines.length; i++) {
        const line = bodyLines[i].line;
        if (!line) continue;
        const m = line.match(/^0?(\d{1,2})[\.、]\s+(.+)$/);
        if (!m) continue;
        if (PAPER_LOOKAHEAD_RE.test(lookaheadText(i, 10))) {
          const prev = prevNonBlankLine(i, from);
          const preTag = /(?:批次|扩展|·)/.test(prev) && prev.length < 95 && !/[。！？]$/.test(prev) ? prev : '';
          starts.push({ idx: i, num: Number(m[1]), firstTitle: m[2].trim(), page: bodyLines[i].page, format: 'B', preTag });
        }
      }
    }

    const papers = [];
    for (let s = 0; s < starts.length; s++) {
      const cur = starts[s];
      const nextIdx = s + 1 < starts.length ? starts[s + 1].idx : bodyLines.length;
      let slice = bodyLines.slice(cur.idx + 1, nextIdx).map(x => x.line);
      while (slice.length && slice[slice.length - 1] === '') slice.pop();
      if (s + 1 < starts.length && starts[s + 1].preTag && slice.length && slice[slice.length - 1] === starts[s + 1].preTag) {
        slice = slice.slice(0, -1);
      }

      const isMetaStart = l => META_KEY_RE.test(l);
      const isSec1 = l => /^(?:[一1]、\s*)?论文讲了啥/.test(l);
      const isSec2 = l => /^(?:[二2]、\s*)?(?:对手工日内有什么用|对我的手工交易有什么用|实盘落地)/.test(l);

      let title = cur.firstTitle;
      let englishTitle = '';
      let i = 0;
      while (i < slice.length && (!slice[i] || (!isMetaStart(slice[i]) && !isSec1(slice[i]) && !isSec2(slice[i])))) {
        const l = slice[i];
        i++;
        if (!l) continue;
        const cjkCount = (l.match(/[\u4e00-\u9fff]/g) || []).length;
        const latinCount = (l.match(/[A-Za-z]/g) || []).length;
        if (latinCount >= 6 && cjkCount === 0) {
          englishTitle = englishTitle ? smartJoinLines(englishTitle, l) : l;
        } else {
          title = smartJoinLines(title, l);
        }
      }

      const metaLines = [];
      while (i < slice.length && (!slice[i] || (!isSec1(slice[i]) && !isSec2(slice[i])))) {
        if (slice[i]) metaLines.push(slice[i]);
        i++;
      }

      const sec1Lines = [];
      const sec2Lines = [];
      let mode = 'none';
      for (; i < slice.length; i++) {
        const l = slice[i];
        if (l && isSec1(l)) { mode = 'sec1'; continue; }
        if (l && isSec2(l)) { mode = 'sec2'; continue; }
        if (mode === 'sec2') sec2Lines.push(l);
        else if (mode === 'sec1') sec1Lines.push(l);
        else if (l) sec1Lines.push(l);
      }

      const meta = parsePaperMetaLines(metaLines);
      const ref = refs.get(cur.num) || {};
      const sourceUrl = meta.sourceUrl || ref.url || '';
      const finalEng = meta.englishTitle || englishTitle || ref.englishTitle || '';

      const tagSet = new Set(extractPreTagChips(cur.preTag));
      const symPool = `${cur.preTag} ${title} ${sec2Lines.join(' ')}`;
      for (const sym of ['NQ', 'ES', 'MNQ', 'MES', 'GC', 'SI', 'ZN', 'TY', 'ZB', 'CL', 'NG', 'RB', 'DX', '6E', '6J', 'SPY', 'VIX', 'BTC', 'HG']) {
        if (tagSet.size >= 4) break;
        if (new RegExp(`\\b${sym}\\b`).test(symPool)) tagSet.add(sym);
      }

      const cleanTitle = title.trim();
      const summary = reflowPdfParagraphs(sec1Lines);
      const practicalImpact = reflowPdfParagraphs(sec2Lines);
      if (!cleanTitle || (!summary && !practicalImpact)) continue;

      papers.push({
        index: cur.num,
        page: cur.page,
        title: cleanTitle,
        englishTitle: finalEng,
        author: meta.author,
        venue: meta.venue,
        sourceUrl,
        summary,
        practicalImpact,
        tags: [...tagSet].slice(0, 4)
      });
    }

    return papers;
  }

  function isPaperLaneFile(fileId) {
    return (state.papers || []).some(f => f.id === fileId);
  }

  function toStudyReportEntry(file, extra = {}) {
    return {
      fileId: file.id,
      fileName: file.name,
      reportDate: file.reportDate || extractReportDate(file.name, file.modifiedTime).sortKey,
      dateLabel: file.dateLabel || file.reportDate || extractReportDate(file.name, file.modifiedTime).label,
      sizeText: formatSize(file.size),
      modifiedTime: file.modifiedTime || '',
      numPages: extra.numPages || 0,
      extractedText: extra.extractedText || '',
      papers: Array.isArray(extra.papers) ? extra.papers : null
    };
  }

  function pushPapersMetadataToStudyCalendar(allowCloudPush = false) {
    if (typeof window.syncAnnouncementReportsToStudyNotes !== 'function') return 0;
    const papers = (state.papers || []).filter(f => f && f.id && f.reportDate && f.reportDate !== '0000-00-00');
    if (!papers.length) return 0;
    return window.syncAnnouncementReportsToStudyNotes(
      papers.map(f => toStudyReportEntry(f)),
      { allowCloudPush }
    ) || 0;
  }

  async function extractSinglePaperReportToStudy(file, preloadedBlob = null, allowCloudPush = true) {
    if (!file || !file.id || typeof window.syncAnnouncementReportsToStudyNotes !== 'function') return 0;
    if (typeof Bookshelf === 'undefined' || typeof Bookshelf.extractPdfText !== 'function') return 0;
    try {
      const blob = preloadedBlob || await fetchPdfBlob(file, false);
      if (!blob) return 0;
      const parsed = await Bookshelf.extractPdfText(blob, 30, 60000);
      if (!parsed || (!parsed.text && !(parsed.pages && parsed.pages.length))) return 0;
      const splitPapers = parseResearchOverviewPdf(parsed.pages || []);
      const cleanText = normalizePdfText(parsed.text || '')
        .split('\n')
        .filter(line => !isPageHeaderFooterLine(line.trim()))
        .join('\n')
        .replace(/\n{3,}/g, '\n\n')
        .trim();
      return window.syncAnnouncementReportsToStudyNotes(
        [toStudyReportEntry(file, {
          numPages: parsed.numPages,
          extractedText: cleanText,
          papers: splitPapers
        })],
        { allowCloudPush }
      ) || 0;
    } catch {
      return 0;
    }
  }

  async function extractPendingPaperReportsToStudyCalendar() {
    if (studySyncRunning) return;
    if (typeof window.syncAnnouncementReportsToStudyNotes !== 'function') return;
    if (typeof Bookshelf === 'undefined' || typeof Bookshelf.extractPdfText !== 'function') return;
    const papers = (state.papers || []).slice(0, 15);
    if (!papers.length) return;
    studySyncRunning = true;
    try {
      let totalChanged = 0;
      for (const file of papers) {
        const needs = typeof window.needsAnnouncementPdfExtract === 'function'
          ? window.needsAnnouncementPdfExtract(file.id)
          : false;
        if (!needs) continue;
        const cached = await readCachedPdf(file);
        if (!cached && !hasValidToken()) continue;
        totalChanged += await extractSinglePaperReportToStudy(file, cached, true);
      }
      await refreshCachedIds();
      if (totalChanged > 0 && state.syncedAt) {
        setStatus(`已同步私人云端硬盘 · 论文简报 ${state.papers.length} 份（已自动拆分单篇入学习日历） · 市场简报 ${state.briefing.length} 份 · ${formatClock(state.syncedAt)}`, 'ok');
      }
      render();
    } finally {
      studySyncRunning = false;
    }
  }

  async function openPdf(file, page = 0) {
    if (openingId) return;
    openingId = file.id;
    setStatus(`正在打开「${file.name}」…`, 'syncing');
    render();
    try {
      const blob = await fetchPdfBlob(file, true);
      if (typeof Bookshelf !== 'undefined' && typeof Bookshelf.openLocal === 'function') {
        Bookshelf.openLocal({ id: 'announcement-' + file.id, name: file.name, backLabel: '返回', page: Number(page) || 0 }, blob);
        setStatus(`已加载「${file.name}」（本机已缓存，下次秒开）`, 'ok');
      } else {
        const url = URL.createObjectURL(blob);
        window.open(url, '_blank', 'noopener');
        setTimeout(() => URL.revokeObjectURL(url), 60000);
        setStatus(`已在新窗口打开「${file.name}」`, 'ok');
      }
      if (isPaperLaneFile(file.id) && typeof window.needsAnnouncementPdfExtract === 'function' && window.needsAnnouncementPdfExtract(file.id)) {
        extractSinglePaperReportToStudy(file, blob, true);
      }
    } catch (err) {
      setStatus(err?.message || `无法打开「${file.name}」`, 'error');
      throw err;
    } finally {
      openingId = '';
      render();
    }
  }

  async function downloadPdf(file) {
    if (openingId) return;
    openingId = file.id;
    setStatus(`正在准备下载「${file.name}」…`, 'syncing');
    render();
    try {
      const blob = await fetchPdfBlob(file, true);
      const a = document.createElement('a');
      const url = URL.createObjectURL(blob);
      a.href = url;
      a.download = file.name;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 30000);
      setStatus(`已开始下载「${file.name}」`, 'ok');
    } catch (err) {
      setStatus(err?.message || `下载「${file.name}」失败`, 'error');
      throw err;
    } finally {
      openingId = '';
      render();
    }
  }

  function signOut() {
    const token = tokenState?.token;
    clearSessionToken();
    if (token && window.google?.accounts?.oauth2?.revoke) {
      try { window.google.accounts.oauth2.revoke(token, () => {}); } catch {}
    }
    setStatus('已退出本次 Google 授权（本机缓存仍保留，可在「私密配置」中清空）。', '');
    render();
  }

  function setStatus(msg, kind = '') {
    statusText = msg;
    statusKind = kind;
  }

  function totalCount() {
    return (state.papers?.length || 0) + (state.briefing?.length || 0);
  }

  function updateHeaderBadge() {
    if (typeof activeStudyView !== 'undefined' && activeStudyView === 'announcements') {
      const badge = document.getElementById('studyCountBadge');
      if (badge) badge.textContent = totalCount() + ' 份';
    }
  }

  function defaultStatusText(cfg) {
    if (statusText) return { text: statusText, kind: statusKind };
    if (!cfg.clientId) {
      return { text: '仅本人可见：尚未配置私人 Google Drive OAuth 客户端 ID，点右侧「私密配置」3 步完成接入。', kind: '' };
    }
    if (hasValidToken() && state.syncedAt) {
      return {
        text: `已连接私人云端硬盘 · 论文简报 ${state.papers.length} 份 · 市场简报 ${state.briefing.length} 份 · ${formatClock(state.syncedAt)}`,
        kind: 'ok'
      };
    }
    if (state.syncedAt) {
      return {
        text: `显示本机缓存（上次同步 ${formatClock(state.syncedAt)}）· 点「立即同步」授权刷新最新 PDF`,
        kind: ''
      };
    }
    return { text: '已完成本机配置，点击「立即同步」登录你的 Google 账号以拉取今日 PDF。', kind: '' };
  }

  function renderLane(lane, cfg) {
    const allItems = state[lane.key] || [];
    const term = searchQuery.trim().toLowerCase();
    const items = term
      ? allItems.filter(f =>
          f.name.toLowerCase().includes(term) ||
          (f.dateLabel || '').toLowerCase().includes(term) ||
          (f.reportDate || '').toLowerCase().includes(term)
        )
      : allItems;
    const today = todayStr();

    let bodyHtml = '';
    if (items.length) {
      bodyHtml = items.map(f => {
        const isToday = f.reportDate === today;
        const isCached = cachedBlobIds.has(f.id);
        const isLoading = openingId === f.id;
        const metaParts = [formatSize(f.size), f.modifiedTime ? '更新 ' + formatClock(f.modifiedTime) : ''].filter(Boolean);
        return `
          <article class="ann-item" data-lane="${lane.key}" data-file-id="${safe(f.id)}">
            <button type="button" class="ann-item-open" data-action="open" ${isLoading ? 'disabled' : ''}>
              <span class="ann-pdf-icon">${icon(isLoading ? 'spinner fa-spin' : 'file-pdf')}</span>
              <span class="ann-item-body">
                <span class="ann-item-top">
                  <span class="ann-date-chip">${safe(f.dateLabel || f.reportDate)}</span>
                  ${isToday ? '<span class="ann-today-chip">今日</span>' : ''}
                  ${isCached ? '<span class="ann-cached-chip">已缓存</span>' : ''}
                </span>
                <strong class="ann-item-name">${safe(f.name)}</strong>
                <span class="ann-item-meta">${safe(metaParts.join(' · ') || 'PDF 原始文件')}</span>
              </span>
            </button>
            <div class="ann-item-tools">
              <button type="button" data-action="open" title="页内阅读" aria-label="页内阅读" ${isLoading ? 'disabled' : ''}>${icon('book-open')}</button>
              <button type="button" data-action="download" title="下载原始 PDF" aria-label="下载原始 PDF" ${isLoading ? 'disabled' : ''}>${icon('download')}</button>
            </div>
          </article>
        `;
      }).join('');
    } else if (term) {
      bodyHtml = `
        <div class="ann-empty">
          ${icon('magnifying-glass')}
          <strong>没有匹配的 PDF</strong>
          <p>当前筛选关键词「${safe(searchQuery)}」在本栏无结果。</p>
        </div>
      `;
    } else if (!cfg.clientId) {
      bodyHtml = `
        <div class="ann-empty">
          ${icon('lock')}
          <strong>仅本人登录后可见</strong>
          <p>配置私人 Google Drive 只读访问后，将自动拉取目录「${safe(cfg[lane.cfgField])}」中的原始 PDF。</p>
        </div>
      `;
    } else if (!state.syncedAt) {
      bodyHtml = `
        <div class="ann-empty">
          ${icon('cloud-arrow-down')}
          <strong>尚未同步本栏 PDF</strong>
          <p>点击上方「立即同步」，通过你的 Google 账号只读读取「${safe(cfg[lane.cfgField])}」。</p>
        </div>
      `;
    } else {
      bodyHtml = `
        <div class="ann-empty">
          ${icon('folder-open')}
          <strong>暂无归档 PDF</strong>
          <p>目录「${safe(cfg[lane.cfgField])}」目前为空，等待 Gemini 云端定时任务写入后刷新即可显示。</p>
        </div>
      `;
    }

    return `
      <div class="ann-lane" data-lane="${lane.key}">
        <div class="ann-lane-head">
          <div class="ann-lane-title">
            <span class="ann-lane-icon">${icon(lane.icon)}</span>
            <div>
              <h3>${safe(lane.title)}</h3>
              <p class="ann-lane-sub">${safe(lane.subtitle)}</p>
            </div>
          </div>
          <span class="ann-lane-count">${items.length}${term && items.length !== allItems.length ? '/' + allItems.length : ''} 份</span>
        </div>
        <div class="ann-list">${bodyHtml}</div>
      </div>
    `;
  }

  function render() {
    if (!rootEl) return;
    const cfg = loadCfg();
    const st = defaultStatusText(cfg);
    const activeSearch = rootEl.querySelector('.ann-search');
    const keepFocus = activeSearch && document.activeElement === activeSearch;
    const selStart = keepFocus ? activeSearch.selectionStart : null;
    const selEnd = keepFocus ? activeSearch.selectionEnd : null;

    rootEl.innerHTML = `
      <div class="ann-toolbar">
        <div class="ann-toolbar-left">
          <input type="search" class="ann-search" value="${safe(searchQuery)}" placeholder="按日期或文件名筛选两栏 PDF" aria-label="筛选每日公告 PDF">
          <div class="ann-tabs" role="group" aria-label="分栏视图切换">
            <button type="button" data-mode="both" aria-pressed="${viewMode === 'both'}">双栏对照</button>
            <button type="button" data-mode="papers" aria-pressed="${viewMode === 'papers'}">论文简报 (${state.papers.length})</button>
            <button type="button" data-mode="briefing" aria-pressed="${viewMode === 'briefing'}">市场简报 (${state.briefing.length})</button>
          </div>
        </div>
        <div class="ann-toolbar-right">
          <button type="button" data-action="config">${icon('sliders')} 私密配置</button>
          <button type="button" class="ann-primary" data-action="sync" ${busy ? 'disabled' : ''}>
            ${icon(busy ? 'spinner fa-spin' : 'arrows-rotate')} ${cfg.clientId ? (busy ? '同步中…' : '立即同步') : '连接私人云端硬盘'}
          </button>
        </div>
      </div>

      <div class="ann-sync-bar">
        <span class="ann-sync-text" data-state="${safe(st.kind)}" role="status">${icon(st.kind === 'error' ? 'circle-exclamation' : st.kind === 'ok' ? 'shield-halved' : 'lock')} ${safe(st.text)}</span>
        <div class="ann-sync-actions">
          ${hasValidToken() ? '<button type="button" data-action="signout">退出授权</button>' : ''}
          ${cfg.clientId && !busy ? '<button type="button" data-action="resync">切换账号</button>' : ''}
        </div>
      </div>

      ${!cfg.clientId ? `
        <div class="ann-setup-banner">
          <div>
            <h4>${icon('shield-halved')} 零公开托管 · 私人 Google 云端硬盘直连</h4>
            <p>Gemini 每天在云端把两份原始 PDF 自动归档到你本人的私人 Google 云端硬盘（电脑关机也照常执行）。本网页仅在你本机登录后以只读方式拉取预览，公开仓库中不含任何 PDF、链接、目录 ID 或密钥。</p>
          </div>
          <button type="button" class="ann-primary" data-action="config">${icon('key')} 开始首次配置</button>
        </div>
      ` : ''}

      <div class="ann-columns" data-mode="${safe(viewMode)}">
        ${LANES.map(lane => renderLane(lane, cfg)).join('')}
      </div>

      <p class="ann-foot-note">
        ${icon('lock')}
        <span>原始 PDF 仅存你本人私人 Google 云端硬盘与当前浏览器本地缓存；公开网页与 GitHub 仓库不含任何私人文件或凭据。左侧「期货交易研究综述」同步后会自动归档到「学习日历」对应日期与「全部笔记 → 期货交易研究综述」标签下。</span>
      </p>
    `;

    const input = rootEl.querySelector('.ann-search');
    if (input) {
      input.oninput = e => {
        searchQuery = e.target.value;
        render();
      };
      if (keepFocus) {
        input.focus({ preventScroll: true });
        if (selStart !== null && selEnd !== null) input.setSelectionRange(selStart, selEnd);
      }
    }
    updateHeaderBadge();
  }

  function openConfigDialog() {
    const cfg = loadCfg();
    const origin = location.origin && location.origin !== 'null' ? location.origin : 'https://ava-dev-spec.github.io';
    dialogEl.innerHTML = `
      <header>
        <h3>${icon('shield-halved')} 每日公告 · 私人 Google 云端硬盘配置</h3>
        <button type="button" data-close aria-label="关闭">${icon('xmark')}</button>
      </header>
      <form>
        <label>
          Google OAuth 2.0 客户端 ID（Web 应用）
          <input name="clientId" value="${safe(cfg.clientId)}" placeholder="例如：1234567890-xxxxxxxx.apps.googleusercontent.com" autocomplete="off" spellcheck="false">
          <small>仅保存在当前浏览器 localStorage，无需 Client Secret，授权范围仅限 Google Drive 只读。</small>
        </label>

        <label>
          私人根目录名称或文件夹链接 / ID
          <input name="rootTarget" value="${safe(cfg.rootTarget)}" placeholder="TradeLog_PRO_每日公告">
          <small>支持直接填文件夹名称自动匹配，或直接粘贴 Google Drive 文件夹完整链接 / ID。</small>
        </label>

        <label>
          栏 1（论文简报）子目录名称或链接 / ID
          <input name="papersTarget" value="${safe(cfg.papersTarget)}" placeholder="期货交易研究综述">
        </label>

        <label>
          栏 2（市场简报）子目录名称或链接 / ID
          <input name="briefingTarget" value="${safe(cfg.briefingTarget)}" placeholder="期货交易简报">
        </label>

        <details class="ann-guide" ${cfg.clientId ? '' : 'open'}>
          <summary>首次配置 3 步指引（约 2 分钟，无需密钥）</summary>
          <ol>
            <li>打开 <a href="https://console.cloud.google.com/apis/library/drive.googleapis.com" target="_blank" rel="noopener" style="color:#077659;text-decoration:underline">Google Cloud Console</a>，启用 <strong>Google Drive API</strong>。</li>
            <li>在「API 和服务 → OAuth 同意屏幕」选择「外部 / 测试」，将你自己的 Google 账号加入测试用户。</li>
            <li>在「凭据 → 创建凭据 → OAuth 客户端 ID」选择 <strong>Web 应用</strong>，在「已获授权的 JavaScript 来源」填入下方地址，保存后把生成的客户端 ID 粘贴到上方：
              <div class="ann-origin-row">
                <code>${safe(origin)}</code>
                <button type="button" data-copy-origin="${safe(origin)}">复制</button>
              </div>
            </li>
          </ol>
        </details>

        <p class="ann-dialog-alert" role="alert"></p>

        <footer>
          <div class="ann-dialog-foot-left">
            <button type="button" class="ann-danger" data-clear-cache>清空本机缓存</button>
            <button type="button" class="ann-danger" data-reset-cfg>重置配置</button>
          </div>
          <div class="ann-dialog-foot-right">
            <button type="button" data-close>取消</button>
            <button type="submit" class="ann-primary">${icon('check')} 保存并同步</button>
          </div>
        </footer>
      </form>
    `;

    dialogEl.querySelectorAll('[data-close]').forEach(btn => {
      btn.onclick = () => dialogEl.close();
    });

    const copyBtn = dialogEl.querySelector('[data-copy-origin]');
    if (copyBtn) {
      copyBtn.onclick = async () => {
        try {
          await navigator.clipboard.writeText(copyBtn.dataset.copyOrigin);
          copyBtn.textContent = '已复制';
          setTimeout(() => { copyBtn.textContent = '复制'; }, 1600);
        } catch {
          copyBtn.textContent = '请手动复制';
        }
      };
    }

    dialogEl.querySelector('[data-clear-cache]').onclick = async () => {
      await clearPdfCache();
      setStatus('已清空本机公告索引与 PDF 缓存。', '');
      render();
      dialogEl.close();
    };

    dialogEl.querySelector('[data-reset-cfg]').onclick = async () => {
      if (!confirm('确认清除本机保存的 Google Drive 配置和缓存，并退出授权？云端文件不会被删除。')) return;
      clearSessionToken();
      localStorage.removeItem(CFG_KEY);
      await clearPdfCache();
      setStatus('已重置本机配置。', '');
      render();
      dialogEl.close();
    };

    const form = dialogEl.querySelector('form');
    const alertEl = dialogEl.querySelector('.ann-dialog-alert');
    form.onsubmit = e => {
      e.preventDefault();
      const fd = new FormData(form);
      const clientId = String(fd.get('clientId') || '').trim();
      const rootTarget = String(fd.get('rootTarget') || '').trim() || DEFAULT_CFG.rootTarget;
      const papersTarget = String(fd.get('papersTarget') || '').trim() || DEFAULT_CFG.papersTarget;
      const briefingTarget = String(fd.get('briefingTarget') || '').trim() || DEFAULT_CFG.briefingTarget;

      if (!clientId) {
        alertEl.textContent = '请先填写 Google OAuth 2.0 客户端 ID。';
        return;
      }
      if (!clientId.includes('.apps.googleusercontent.com')) {
        alertEl.textContent = '客户端 ID 格式通常以 .apps.googleusercontent.com 结尾，请核对是否完整复制。';
        return;
      }

      saveCfg({
        clientId,
        rootTarget,
        papersTarget,
        briefingTarget,
        resolvedIds: {}
      });
      clearSessionToken();
      dialogEl.close();
      syncNow(false);
    };

    if (!dialogEl.open) dialogEl.showModal();
  }

  function findFile(laneKey, fileId) {
    return (state[laneKey] || []).find(f => f.id === fileId) || null;
  }

  function init() {
    rootEl = document.getElementById('view-study-announcements');
    if (!rootEl) return;

    dialogEl = document.createElement('dialog');
    dialogEl.className = 'ann-dialog';
    document.body.appendChild(dialogEl);

    rootEl.onclick = e => {
      const modeBtn = e.target.closest('.ann-tabs button[data-mode]');
      if (modeBtn) {
        viewMode = modeBtn.dataset.mode;
        render();
        return;
      }
      const btn = e.target.closest('[data-action]');
      if (!btn) return;
      const action = btn.dataset.action;
      if (action === 'config') {
        openConfigDialog();
      } else if (action === 'sync') {
        syncNow(false);
      } else if (action === 'resync') {
        syncNow(true);
      } else if (action === 'signout') {
        signOut();
      } else if (action === 'open' || action === 'download') {
        const card = btn.closest('[data-file-id]');
        const file = card ? findFile(card.dataset.lane, card.dataset.fileId) : null;
        if (!file) return;
        if (action === 'open') openPdf(file).catch(() => {});
        else downloadPdf(file).catch(() => {});
      }
    };

    refreshCachedIds().then(() => render());
    render();
  }

  function findFileById(fileId, fallbackName = '') {
    for (const lane of LANES) {
      const hit = (state[lane.key] || []).find(f => f.id === fileId);
      if (hit) return hit;
    }
    if (fileId) {
      return {
        id: fileId,
        name: fallbackName || '期货交易研究综述.pdf',
        size: 0,
        modifiedTime: ''
      };
    }
    return null;
  }

  async function openByFileId(fileId, fallbackName = '', page = 0) {
    const file = findFileById(fileId, fallbackName);
    if (!file) throw new Error('未找到对应的公告 PDF 记录');
    return openPdf(file, page);
  }

  async function downloadByFileId(fileId, fallbackName = '') {
    const file = findFileById(fileId, fallbackName);
    if (!file) throw new Error('未找到对应的公告 PDF 记录');
    return downloadPdf(file);
  }

  function syncToStudyCalendar() {
    pushPapersMetadataToStudyCalendar(false);
    extractPendingPaperReportsToStudyCalendar();
  }

  function refresh() {
    refreshCachedIds().then(() => render());
  }

  return {
    init,
    refresh,
    syncNow,
    openByFileId,
    downloadByFileId,
    syncToStudyCalendar,
    get count() {
      return totalCount();
    }
  };
})();
