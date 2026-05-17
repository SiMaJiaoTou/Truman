const { app, BrowserWindow, desktopCapturer, ipcMain, safeStorage, screen } = require("electron");
const path = require("path");
const fs = require("fs");
const { pathToFileURL } = require("url");

const isDev = !app.isPackaged;
const ANALYSIS_SCHEMA = {
  type: "object",
  additionalProperties: false,
  properties: {
    screen_summary: { type: "string" },
    activity_type: { type: "string" },
    match_score: { type: "number", minimum: 0, maximum: 100 },
    visual_change_score: { type: "number", minimum: 0, maximum: 100 },
    focus_score: { type: "number", minimum: 0, maximum: 100 },
    audience_mood: { type: "string" },
    event_type: { type: "string" },
    comments: {
      type: "array",
      minItems: 1,
      maxItems: 8,
      items: {
        type: "object",
        additionalProperties: false,
        properties: {
          username: { type: "string" },
          viewer_type: { type: "string" },
          text: { type: "string" },
          sentiment: { type: "string" }
        },
        required: ["username", "viewer_type", "text", "sentiment"]
      }
    },
    viewer_delta_hint: { type: "number", minimum: -100, maximum: 100 },
    risk_flags: { type: "array", items: { type: "string" } }
  },
  required: [
    "screen_summary",
    "activity_type",
    "match_score",
    "visual_change_score",
    "focus_score",
    "audience_mood",
    "event_type",
    "comments",
    "viewer_delta_hint",
    "risk_flags"
  ]
};

const DEFAULT_STATE = {
  profile: {
    nickname: "未命名主播",
    fans: 128,
    level: 2,
    reputation: 74,
    totalLiveSeconds: 0,
    completedSessions: 0
  },
  settings: {
    apiBaseUrl: "https://ark.cn-beijing.volces.com/api/v3",
    apiKeyEncrypted: "",
    apiKeyPlain: "",
    apiKeyStorage: "none",
    model: "doubao-seed-2-0-mini-260428",
    screenshotIntervalSec: 20,
    captureSourceId: "",
    language: "zh-CN",
    thinkingDisabled: true
  },
  audienceProfiles: [
    {
      id: "study-supervisor",
      name: "监督自习观众",
      prompt: "这类观众是为了自习、学习、备考来的。他们很在意标题承诺，看到用户打开游戏、娱乐视频、购物页面或长时间无动作时会直接质疑；如果用户持续学习，会给出陪伴和鼓励。语气真实但不攻击人格。"
    },
    {
      id: "friendly-regular",
      name: "友好老粉",
      prompt: "这类观众像老粉，语气熟悉、温和，会记得主播需要坚持目标。即使用户短暂走神也会提醒而不是立刻离开；看到进展时会明显鼓励。"
    },
    {
      id: "sharp-passersby",
      name: "路人吐槽观众",
      prompt: "这类观众是刚进直播间的路人，耐心较低，评论短、直接、带轻微吐槽。如果标题和画面不一致，会说不看了、标题党、怎么跑题了；但不能辱骂或人身攻击。"
    },
    {
      id: "domain-expert",
      name: "专业观众",
      prompt: "这类观众会根据直播类型给更具体的评论。写代码时关注 IDE、终端、报错和功能进展；学习时关注资料和笔记；创作时关注画面变化和完成度；游戏时关注操作、节奏和高光。"
    }
  ],
  history: []
};

let state = structuredClone(DEFAULT_STATE);
let setupWindow = null;
let liveWindow = null;
let reportWindow = null;
let activeSession = null;
let analysisTimer = null;
let clockTimer = null;
let commentReleaseTimer = null;
let analysisInFlight = false;

function statePath() {
  return path.join(app.getPath("userData"), "state.json");
}

function clone(value) {
  return JSON.parse(JSON.stringify(value));
}

function ensureNumber(value, fallback, min, max) {
  const next = Number(value);
  if (!Number.isFinite(next)) return fallback;
  return Math.max(min, Math.min(max, next));
}

function loadState() {
  try {
    const raw = fs.readFileSync(statePath(), "utf8");
    const parsed = JSON.parse(raw);
    state = {
      ...structuredClone(DEFAULT_STATE),
      ...parsed,
      profile: { ...DEFAULT_STATE.profile, ...parsed.profile },
      settings: { ...DEFAULT_STATE.settings, ...parsed.settings },
      audienceProfiles: Array.isArray(parsed.audienceProfiles) ? parsed.audienceProfiles : DEFAULT_STATE.audienceProfiles,
      history: Array.isArray(parsed.history) ? parsed.history : []
    };
  } catch {
    state = structuredClone(DEFAULT_STATE);
  }
}

function saveState() {
  fs.mkdirSync(app.getPath("userData"), { recursive: true });
  fs.writeFileSync(statePath(), JSON.stringify(state, null, 2), "utf8");
}

function publicState() {
  const settings = { ...state.settings };
  const key = getApiKey();
  settings.hasApiKey = Boolean(key);
  settings.apiKey = "";
  delete settings.apiKeyEncrypted;
  delete settings.apiKeyPlain;
  return { profile: state.profile, settings, audienceProfiles: state.audienceProfiles, history: state.history, activeSession };
}

function getApiKey() {
  if (state.settings.apiKeyStorage === "safeStorage" && state.settings.apiKeyEncrypted) {
    try {
      return safeStorage.decryptString(Buffer.from(state.settings.apiKeyEncrypted, "base64"));
    } catch {
      return "";
    }
  }
  return state.settings.apiKeyPlain || "";
}

function persistApiKey(nextSettings) {
  if (typeof nextSettings.apiKey !== "string" || !nextSettings.apiKey.trim()) return;
  const apiKey = nextSettings.apiKey.trim();
  if (safeStorage.isEncryptionAvailable()) {
    state.settings.apiKeyEncrypted = safeStorage.encryptString(apiKey).toString("base64");
    state.settings.apiKeyPlain = "";
    state.settings.apiKeyStorage = "safeStorage";
  } else {
    state.settings.apiKeyPlain = apiKey;
    state.settings.apiKeyEncrypted = "";
    state.settings.apiKeyStorage = "plain";
  }
}

function rendererUrl(view) {
  if (isDev && process.env.VITE_DEV_SERVER_URL) {
    return `${process.env.VITE_DEV_SERVER_URL}?view=${view}`;
  }
  return `${pathToFileURL(path.join(__dirname, "../dist/index.html")).toString()}?view=${view}`;
}

function createWindow(view, options) {
  const win = new BrowserWindow({
    show: false,
    backgroundColor: "#101316",
    titleBarStyle: process.platform === "darwin" ? "hiddenInset" : "default",
    webPreferences: {
      preload: path.join(__dirname, "preload.cjs"),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false
    },
    ...options
  });
  win.loadURL(rendererUrl(view));
  win.once("ready-to-show", () => win.show());
  return win;
}

function openSetupWindow() {
  if (setupWindow && !setupWindow.isDestroyed()) {
    setupWindow.focus();
    return;
  }
  setupWindow = createWindow("setup", {
    width: 980,
    height: 780,
    minWidth: 900,
    minHeight: 700,
    title: "在播 - 开播设置"
  });
  setupWindow.on("closed", () => { setupWindow = null; });
}

function openLiveWindow() {
  const display = screen.getPrimaryDisplay().workArea;
  liveWindow = createWindow("live", {
    width: 390,
    height: 620,
    minWidth: 320,
    minHeight: 430,
    x: display.x + display.width - 420,
    y: display.y + 48,
    alwaysOnTop: true,
    resizable: true,
    frame: true,
    title: "在播 - 直播中"
  });
  liveWindow.on("closed", () => {
    liveWindow = null;
  });
}

function openReportWindow(report) {
  reportWindow = createWindow("report", {
    width: 980,
    height: 760,
    minWidth: 900,
    minHeight: 680,
    title: "在播 - 直播复盘"
  });
  reportWindow.once("ready-to-show", () => {
    reportWindow.webContents.send("report:ready", report);
  });
  reportWindow.on("closed", () => { reportWindow = null; });
}

function broadcastSession() {
  const payload = clone(activeSession);
  for (const win of [liveWindow, setupWindow, reportWindow]) {
    if (win && !win.isDestroyed()) win.webContents.send("session:update", payload);
  }
}

function updateElapsedClock() {
  if (!activeSession) return;
  activeSession.elapsedSec = Math.max(0, Math.round((Date.now() - new Date(activeSession.startedAt).getTime()) / 1000));
  broadcastSession();
}

function enqueueComments(comments) {
  if (!activeSession || !Array.isArray(comments) || !comments.length) return;
  const queued = comments.map((comment) => ({
    id: `comment-${Date.now()}-${Math.random().toString(16).slice(2)}`,
    queuedAt: new Date().toISOString(),
    username: String(comment.username || "观众").slice(0, 24),
    viewerType: comment.viewer_type,
    text: comment.text,
    sentiment: comment.sentiment
  }));
  activeSession.commentQueue = [...(activeSession.commentQueue || []), ...queued].slice(-200);
  scheduleCommentRelease();
}

function releaseOneComment() {
  if (!activeSession) return;
  const queue = activeSession.commentQueue || [];
  if (!queue.length) {
    commentReleaseTimer = null;
    broadcastSession();
    return;
  }
  const [next, ...rest] = queue;
  activeSession.commentQueue = rest;
  activeSession.comments = [{ ...next, at: new Date().toISOString() }, ...activeSession.comments].slice(0, 500);
  broadcastSession();
  scheduleCommentRelease();
}

function scheduleCommentRelease() {
  if (!activeSession || commentReleaseTimer) return;
  const viewers = Number(activeSession.currentViewers || 1);
  const baseDelay = viewers > 300 ? 900 : viewers > 100 ? 1300 : viewers > 30 ? 1900 : 2800;
  const jitter = Math.round(Math.random() * 1000);
  commentReleaseTimer = setTimeout(() => {
    commentReleaseTimer = null;
    releaseOneComment();
  }, baseDelay + jitter);
}

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function titleAttractiveness(title) {
  const lengthScore = clamp(title.length / 18, 0.45, 1.15);
  const concrete = /一小时|1小时|30|60|完成|冲刺|上分|写完|练习|复盘|论文|代码|题|健身|剪辑|画/.test(title) ? 0.18 : 0;
  return clamp(lengthScore + concrete, 0.45, 1.28);
}

function initialViewers(payload) {
  const fanBase = state.profile.fans * 0.075;
  const profileCount = Math.max(1, payload.audienceProfiles?.length || 1);
  const multiPersonaPull = Math.min(1.18, 1 + (profileCount - 1) * 0.04);
  return Math.max(1, Math.round((8 + fanBase) * titleAttractiveness(payload.title) * multiPersonaPull));
}

function createSession(payload) {
  return {
    id: `session-${Date.now()}`,
    title: payload.title.trim(),
    goal: payload.goal.trim(),
    category: payload.category,
    targetMinutes: ensureNumber(payload.targetMinutes, 60, 5, 480),
    audienceProfiles: payload.audienceProfiles,
    startedAt: new Date().toISOString(),
    endedAt: null,
    elapsedSec: 0,
    status: "capturing",
    currentViewers: initialViewers(payload),
    cumulativeViewers: 0,
    averageViewers: 0,
    peakViewers: 0,
    matchScoreAvg: 0,
    activityScoreAvg: 0,
    focusScoreAvg: 0,
    audienceMood: "预热中",
    comments: [],
    commentQueue: [],
    analyses: [],
    viewerSamples: [],
    errors: [],
    newFans: 0,
    lostFans: 0,
    netFans: 0,
    aiSummary: ""
  };
}

async function getCaptureSources() {
  const sources = await desktopCapturer.getSources({
    types: ["screen", "window"],
    thumbnailSize: { width: 1280, height: 720 },
    fetchWindowIcons: true
  });
  return sources.map((source) => ({
    id: source.id,
    name: source.name,
    displayId: source.display_id || "",
    thumbnail: source.thumbnail.toDataURL()
  }));
}

async function captureDataUrl(sourceId) {
  const sources = await desktopCapturer.getSources({
    types: ["screen", "window"],
    thumbnailSize: { width: 1280, height: 720 },
    fetchWindowIcons: false
  });
  const selected = sources.find((source) => source.id === sourceId) || sources.find((source) => source.id.startsWith("screen:")) || sources[0];
  if (!selected || selected.thumbnail.isEmpty()) {
    throw new Error("画面源读取失败，请检查系统录屏权限或重新选择画面源。");
  }
  return selected.thumbnail.toDataURL();
}

function apiUrl(pathname) {
  const base = (state.settings.apiBaseUrl || DEFAULT_STATE.settings.apiBaseUrl).replace(/\/+$/, "");
  return `${base}${pathname}`;
}

function readOutputText(responseJson) {
  if (typeof responseJson.output_text === "string") return responseJson.output_text;
  if (typeof responseJson.text === "string") return responseJson.text;
  const parts = [];
  for (const output of responseJson.output || []) {
    for (const content of output.content || []) {
      if (typeof content.text === "string") parts.push(content.text);
      if (typeof content.output_text === "string") parts.push(content.output_text);
    }
  }
  for (const choice of responseJson.choices || []) {
    if (typeof choice.message?.content === "string") parts.push(choice.message.content);
  }
  return parts.join("\n");
}

async function callResponsesJson(input, schema) {
  const apiKey = getApiKey();
  if (!apiKey) {
    throw new Error("未配置服务密钥。请回到开播设置填写密钥后再开始直播。");
  }
  const requestBody = {
    model: state.settings.model,
    input
  };
  if (state.settings.thinkingDisabled !== false) {
    requestBody.thinking = { type: "disabled" };
  }
  let response = await fetch(apiUrl("/responses"), {
    method: "POST",
    headers: {
      "Authorization": `Bearer ${apiKey}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify(requestBody)
  });
  const bodyText = await response.text();
  if (!response.ok && response.status === 400 && /unknown field "?thinking"?/i.test(bodyText)) {
    delete requestBody.thinking;
    response = await fetch(apiUrl("/responses"), {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${apiKey}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify(requestBody)
    });
    const retryBodyText = await response.text();
    if (!response.ok) {
      throw new Error(`互动服务请求失败 ${response.status}: ${retryBodyText.slice(0, 500)}`);
    }
    const retryJson = JSON.parse(retryBodyText);
    const retryOutputText = readOutputText(retryJson);
    if (!retryOutputText) throw new Error("互动服务返回为空。");
    return parseJsonOutput(retryOutputText, schema);
  }
  if (!response.ok) {
    throw new Error(`互动服务请求失败 ${response.status}: ${bodyText.slice(0, 500)}`);
  }
  const json = JSON.parse(bodyText);
  const outputText = readOutputText(json);
  if (!outputText) throw new Error("互动服务返回为空。");
  return parseJsonOutput(outputText, schema);
}

function parseJsonOutput(outputText) {
  const trimmed = outputText.trim();
  try {
    return JSON.parse(trimmed);
  } catch {
    const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
    if (fenced) return JSON.parse(fenced[1].trim());
    const start = trimmed.indexOf("{");
    const end = trimmed.lastIndexOf("}");
    if (start >= 0 && end > start) return JSON.parse(trimmed.slice(start, end + 1));
    throw new Error(`互动服务返回格式不可解析: ${trimmed.slice(0, 300)}`);
  }
}

function systemPrompt(session) {
  return [
    "You are the audience simulation and screen analysis engine for a desktop livestream simulator.",
    "Analyze the screenshot against the user's stream title and goal. Generate realistic Chinese livestream comments that feel like real people watching a small Chinese livestream.",
    "Never invent external facts. Base comments on the visible screen and session context.",
    "Do not produce harassment, hate, sexual content, threats, or self-harm encouragement.",
    "Every comment must include a believable Chinese livestream username in the username field. Usernames should be varied, short, and not look auto-generated. Do not leave username empty.",
    "Comment style rules:",
    "- Write comments in casual Simplified Chinese, like danmu/chat from real viewers, not assistant prose.",
    "- Most comments should be short: 4 to 22 Chinese characters. A few can be slightly longer when reacting to concrete screen details.",
    "- Mix tones naturally: quiet encouragement, small jokes, quick reminders, mild doubt, topic checks, and specific observations.",
    "- Use concrete visible details when possible, such as app names, code/editor state, document content type, cursor movement, page changes, timers, or obvious inactivity.",
    "- Keep some comments fragmentary or colloquial. Real comments may omit subjects and punctuation.",
    "- Let viewers react to each other and to recent comments occasionally, but do not overdo it.",
    "- Avoid sounding scripted. Do not repeat the title, goal, or the same wording across comments.",
    "- Avoid generic AI phrases like '根据画面', '当前状态', '持续保持', '建议主播', '用户正在'.",
    "- Avoid numbered usernames, bot-like names, formal slogans, corporate tone, and perfect grammar in every line.",
    "- Do not make every comment positive. If the screen is off-topic, idle, or unclear, some viewers should question it briefly.",
    "- Do not use excessive emojis, internet slang, or memes. At most one or two comments can contain light slang.",
    "Audience profile controls tone:",
    "Audience profiles are user-authored prompt snippets. Use all selected profiles at the same time, mixing their styles naturally.",
    `Selected audience profiles:\n${JSON.stringify(session.audienceProfiles, null, 2)}`,
    "If the user is off-topic relative to the title, comments should notice it and viewer_delta_hint should be negative.",
    "If the screen shows steady progress or a highlight, comments should react and viewer_delta_hint can be positive.",
    `Return only valid JSON matching this schema, with no markdown fence:\n${JSON.stringify(ANALYSIS_SCHEMA)}`
  ].join("\n");
}

async function analyzeActiveSession() {
  if (!activeSession || analysisInFlight) return;
  analysisInFlight = true;
  try {
    const dataUrl = await captureDataUrl(state.settings.captureSourceId);
    const context = {
      title: activeSession.title,
      goal: activeSession.goal,
      category: activeSession.category,
      elapsedSec: activeSession.elapsedSec,
      currentViewers: activeSession.currentViewers,
      followers: state.profile.fans,
      recentAnalyses: activeSession.analyses.slice(-4),
      recentComments: activeSession.comments.slice(0, 12),
      audienceProfiles: activeSession.audienceProfiles
    };
    const result = await callResponsesJson([
      { role: "system", content: [{ type: "input_text", text: systemPrompt(activeSession) }] },
      {
        role: "user",
        content: [
          { type: "input_text", text: `Session context:\n${JSON.stringify(context, null, 2)}` },
          { type: "input_image", image_url: dataUrl }
        ]
      }
    ], ANALYSIS_SCHEMA);
    applyAnalysis(result);
  } catch (error) {
    activeSession.errors.unshift({
      at: new Date().toISOString(),
      message: error.message
    });
    activeSession.status = "error";
    broadcastSession();
  } finally {
    analysisInFlight = false;
  }
}

function applyAnalysis(result) {
  const elapsedSec = Math.max(1, Math.round((Date.now() - new Date(activeSession.startedAt).getTime()) / 1000));
  const match = clamp(Math.round(result.match_score), 0, 100);
  const activity = clamp(Math.round(result.visual_change_score), 0, 100);
  const focus = clamp(Math.round(result.focus_score), 0, 100);
  const samples = activeSession.viewerSamples;
  const base = 5 + state.profile.fans * 0.07 * titleAttractiveness(activeSession.title);
  const promptText = (activeSession.audienceProfiles || []).map((item) => `${item.name}:${item.prompt}`).join("\n");
  const strictHints = /严格|监督|质疑|标题党|不看|离开|跑题|低容忍/.test(promptText) ? 0.78 : 1;
  const friendlyHints = /友好|温和|鼓励|陪伴|老粉|提醒/.test(promptText) ? 1.1 : 1;
  const strictPenalty = match < 45 ? strictHints : 1;
  const friendlyHold = friendlyHints;
  const activityFactor = clamp(0.7 + activity / 120, 0.65, 1.45);
  const aiHint = clamp(result.viewer_delta_hint / 100, -0.6, 0.75);
  const target = Math.max(1, Math.round(base * (0.45 + match / 85) * activityFactor * strictPenalty * friendlyHold * (1 + aiHint)));
  const stepLimit = match < 35 ? 28 : activity > 80 ? 24 : 12;
  const nextViewers = clamp(activeSession.currentViewers + clamp(target - activeSession.currentViewers, -stepLimit, stepLimit), 1, 999999);
  const nextSamples = [...samples, { t: elapsedSec, viewers: nextViewers, match, activity, focus }].slice(-1000);
  const averageViewers = Math.round(nextSamples.reduce((sum, item) => sum + item.viewers, 0) / nextSamples.length);
  const matchScoreAvg = Math.round(nextSamples.reduce((sum, item) => sum + item.match, 0) / nextSamples.length);
  const activityScoreAvg = Math.round(nextSamples.reduce((sum, item) => sum + item.activity, 0) / nextSamples.length);
  const focusScoreAvg = Math.round(nextSamples.reduce((sum, item) => sum + item.focus, 0) / nextSamples.length);
  activeSession = {
    ...activeSession,
    elapsedSec,
    status: "capturing",
    currentViewers: nextViewers,
    cumulativeViewers: activeSession.cumulativeViewers + Math.max(1, Math.round(nextViewers * 0.08)),
    averageViewers,
    peakViewers: Math.max(activeSession.peakViewers, nextViewers),
    matchScoreAvg,
    activityScoreAvg,
    focusScoreAvg,
    audienceMood: result.audience_mood,
    comments: activeSession.comments,
    analyses: [
      ...activeSession.analyses,
      {
        at: new Date().toISOString(),
        screenSummary: result.screen_summary,
        activityType: result.activity_type,
        matchScore: match,
        activityScore: activity,
        focusScore: focus,
        audienceMood: result.audience_mood,
        eventType: result.event_type,
        riskFlags: result.risk_flags
      }
    ].slice(-500),
    viewerSamples: nextSamples
  };
  enqueueComments(result.comments);
  broadcastSession();
}

function startLoop() {
  clearInterval(analysisTimer);
  clearInterval(clockTimer);
  analyzeActiveSession();
  analysisTimer = setInterval(analyzeActiveSession, ensureNumber(state.settings.screenshotIntervalSec, 20, 5, 120) * 1000);
  clockTimer = setInterval(updateElapsedClock, 1000);
}

function stopLoop() {
  clearInterval(analysisTimer);
  clearInterval(clockTimer);
  clearTimeout(commentReleaseTimer);
  analysisTimer = null;
  clockTimer = null;
  commentReleaseTimer = null;
  analysisInFlight = false;
}

async function createFinalSummary(session) {
  const schema = {
    type: "object",
    additionalProperties: false,
    properties: {
      summary: { type: "string" },
      strengths: { type: "array", items: { type: "string" }, minItems: 1, maxItems: 5 },
      problems: { type: "array", items: { type: "string" }, minItems: 0, maxItems: 5 },
      next_advice: { type: "array", items: { type: "string" }, minItems: 1, maxItems: 5 }
    },
    required: ["summary", "strengths", "problems", "next_advice"]
  };
  return callResponsesJson([
    { role: "system", content: [{ type: "input_text", text: "You write concise Chinese post-stream reports for a livestream simulator. Return JSON only." }] },
    { role: "user", content: [{ type: "input_text", text: JSON.stringify(session, null, 2).slice(0, 50000) }] }
  ], schema);
}

async function finishSession() {
  if (!activeSession) return null;
  stopLoop();
  const session = {
    ...activeSession,
    endedAt: new Date().toISOString(),
    elapsedSec: Math.max(activeSession.elapsedSec, Math.round((Date.now() - new Date(activeSession.startedAt).getTime()) / 1000))
  };
  const durationFactor = clamp(session.elapsedSec / 3600, 0.15, 2.2);
  const quality = clamp((session.matchScoreAvg * 0.55 + session.focusScoreAvg * 0.25 + session.activityScoreAvg * 0.2) / 100, 0.05, 1.25);
  const offTopicCount = session.analyses.filter((item) => item.matchScore < 40).length;
  const positiveCount = session.analyses.filter((item) => item.matchScore > 78 && item.activityScore > 35).length;
  const newFans = Math.max(0, Math.round(session.averageViewers * durationFactor * quality * 0.28 + positiveCount * 0.5));
  const lostFans = Math.max(0, Math.round(offTopicCount * Math.max(1, session.averageViewers * 0.025) + (session.matchScoreAvg < 45 ? session.averageViewers * 0.08 : 0)));
  session.newFans = newFans;
  session.lostFans = lostFans;
  session.netFans = newFans - lostFans;
  try {
    session.aiSummary = await createFinalSummary(session);
  } catch (error) {
    session.aiSummary = {
      summary: "本场数据已保存，但智能复盘暂时不可用。",
      strengths: [],
      problems: [error.message],
      next_advice: ["检查服务密钥、模型名、Base URL 和网络连接。"]
    };
  }
  state.profile.fans = Math.max(0, state.profile.fans + session.netFans);
  state.profile.totalLiveSeconds += session.elapsedSec;
  state.profile.completedSessions += 1;
  state.profile.reputation = clamp(state.profile.reputation + Math.round((session.matchScoreAvg - 70) / 7) - (lostFans > 0 ? 2 : 0), 0, 100);
  state.profile.level = state.profile.fans >= 50000 ? 6 : state.profile.fans >= 10000 ? 5 : state.profile.fans >= 2000 ? 4 : state.profile.fans >= 500 ? 3 : state.profile.fans >= 100 ? 2 : 1;
  state.history.unshift(session);
  state.history = state.history.slice(0, 200);
  saveState();
  activeSession = null;
  if (liveWindow && !liveWindow.isDestroyed()) liveWindow.close();
  openReportWindow(session);
  return session;
}

ipcMain.handle("state:get", () => publicState());
ipcMain.handle("settings:save", (_event, settings) => {
  state.settings = {
    ...state.settings,
    apiBaseUrl: settings.apiBaseUrl || DEFAULT_STATE.settings.apiBaseUrl,
    model: settings.model || DEFAULT_STATE.settings.model,
    screenshotIntervalSec: ensureNumber(settings.screenshotIntervalSec, 20, 5, 120),
    captureSourceId: settings.captureSourceId || "",
    language: settings.language || "zh-CN",
    thinkingDisabled: settings.thinkingDisabled !== false
  };
  persistApiKey(settings);
  saveState();
  return publicState();
});
ipcMain.handle("profile:update", (_event, profile) => {
  state.profile = {
    ...state.profile,
    nickname: String(profile.nickname || state.profile.nickname).slice(0, 24),
    fans: ensureNumber(profile.fans, state.profile.fans, 0, 100000000),
    reputation: ensureNumber(profile.reputation, state.profile.reputation, 0, 100)
  };
  saveState();
  return publicState();
});
ipcMain.handle("audience-profiles:save", (_event, profiles) => {
  if (!Array.isArray(profiles)) throw new Error("观众画像格式错误。");
  state.audienceProfiles = profiles.map((profile) => ({
    id: String(profile.id || `profile-${Date.now()}-${Math.random().toString(16).slice(2)}`),
    name: String(profile.name || "未命名画像").slice(0, 40),
    prompt: String(profile.prompt || "").slice(0, 4000)
  })).filter((profile) => profile.prompt.trim());
  saveState();
  return publicState();
});
ipcMain.handle("capture:sources", getCaptureSources);
ipcMain.handle("session:start", async (_event, payload) => {
  if (!payload.title || !payload.title.trim()) throw new Error("直播标题不能为空。");
  if (!payload.goal || !payload.goal.trim()) throw new Error("直播目标不能为空。");
  if (!Array.isArray(payload.audienceProfiles) || payload.audienceProfiles.length === 0) throw new Error("至少需要选择一个观众画像。");
  if (!getApiKey()) throw new Error("必须先配置服务密钥，直播间互动不会使用离线占位内容。");
  activeSession = createSession(payload);
  saveState();
  if (setupWindow && !setupWindow.isDestroyed()) setupWindow.close();
  openLiveWindow();
  startLoop();
  return clone(activeSession);
});
ipcMain.handle("session:end", finishSession);
ipcMain.handle("live-window:size", (_event, size) => {
  if (!liveWindow || liveWindow.isDestroyed()) return false;
  if (size === "compact") liveWindow.setSize(330, 430);
  if (size === "standard") liveWindow.setSize(390, 620);
  return true;
});
ipcMain.handle("window:setup", () => {
  openSetupWindow();
  return true;
});

app.whenReady().then(() => {
  loadState();
  openSetupWindow();
  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) openSetupWindow();
  });
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") app.quit();
});

app.on("before-quit", () => {
  stopLoop();
  saveState();
});
