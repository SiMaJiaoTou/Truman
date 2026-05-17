import React, { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import {
  AlertTriangle,
  BarChart3,
  CheckCircle2,
  ChevronRight,
  CircleStop,
  Clapperboard,
  FileText,
  KeyRound,
  Loader2,
  Maximize2,
  MessageSquareText,
  MonitorUp,
  Plus,
  Play,
  RefreshCw,
  Save,
  Sparkles,
  Trophy,
  Upload,
  Users,
  WandSparkles,
  XCircle,
} from "lucide-react";
import "./styles.css";
import zaiboIcon from "./assets/zaibo-icon.svg";
import zaiboLogo from "./assets/zaibo-logo.svg";
import previewEmpty from "./assets/preview-empty.svg";

const api = window.livePersona;

const categories = [
  ["study", "自习", "学习、刷题、论文、阅读"],
  ["coding", "写代码", "IDE、终端、文档、调试"],
  ["work", "工作", "文档、会议、表格、资料整理"],
  ["gaming", "游戏", "对局、上分、练习、高光"],
  ["creation", "创作", "画画、剪辑、写作、设计"],
  ["fitness", "健身", "计时训练、动作、记录"],
  ["chat", "闲聊", "桌面陪伴、轻互动、杂谈"],
];

function getView() {
  return new URLSearchParams(window.location.search).get("view") || "setup";
}

function formatTime(sec = 0) {
  const h = Math.floor(sec / 3600).toString().padStart(2, "0");
  const m = Math.floor((sec % 3600) / 60).toString().padStart(2, "0");
  const s = Math.floor(sec % 60).toString().padStart(2, "0");
  return `${h}:${m}:${s}`;
}

function formatClock(value) {
  if (!value) return "--:--";
  return new Date(value).toLocaleTimeString("zh-CN", { hour: "2-digit", minute: "2-digit" });
}

function getLikeStats(session) {
  const comments = session.comments || [];
  const positive = comments.filter((item) => /positive|正|支持|满意|鼓励|喜欢/.test(item.sentiment || "")).length;
  const negative = comments.filter((item) => /negative|负|不满|失望|踩|质疑/.test(item.sentiment || "")).length;
  const match = Number(session.matchScoreAvg || 0);
  const viewers = Number(session.currentViewers || session.averageViewers || 1);
  const likes = Math.max(0, Math.round(viewers * Math.max(0.05, match / 100) * 0.32 + positive));
  const dislikes = Math.max(0, Math.round(viewers * Math.max(0.03, (100 - match) / 100) * 0.26 + negative));
  return { likes, dislikes };
}

function categoryName(key) {
  return categories.find((item) => item[0] === key)?.[1] || key;
}

function avatarText(value = "") {
  const compact = String(value).replace(/\s+/g, "");
  return compact.slice(0, 1) || "观";
}

function App() {
  if (!api) {
    return (
      <main className="loading">
        <AlertTriangle size={28} />
        当前页面必须通过 Electron 桌面应用打开，不能直接用浏览器加载。
      </main>
    );
  }
  const view = getView();
  if (view === "live") return <LiveWindow />;
  if (view === "report") return <ReportWindow />;
  return <SetupWindow />;
}

function SetupWindow() {
  const [tab, setTab] = useState("goal");
  const [initializing, setInitializing] = useState(true);
  const [saving, setSaving] = useState(false);
  const [starting, setStarting] = useState(false);
  const [error, setError] = useState("");
  const [sourceError, setSourceError] = useState("");
  const [refreshingSources, setRefreshingSources] = useState(false);
  const [sources, setSources] = useState([]);
  const [audienceProfiles, setAudienceProfiles] = useState([]);
  const [selectedAudienceIds, setSelectedAudienceIds] = useState([]);
  const [profile, setProfile] = useState({ nickname: "", fans: 0, reputation: 0 });
  const [settings, setSettings] = useState({
    apiBaseUrl: "https://ark.cn-beijing.volces.com/api/v3",
    model: "doubao-seed-2-0-mini-260428",
    apiKey: "",
    hasApiKey: false,
    screenshotIntervalSec: 20,
    captureSourceId: "",
    thinkingDisabled: true,
  });
  const [stream, setStream] = useState({
    title: "自习一小时，写完论文大纲",
    goal: "保持学习页面，完成论文大纲，不打开娱乐内容。",
    category: "study",
    targetMinutes: 60,
  });

  useEffect(() => {
    api.getInitialState()
      .then(async (state) => {
        setProfile(state.profile);
        setAudienceProfiles(state.audienceProfiles || []);
        setSelectedAudienceIds((state.audienceProfiles || []).slice(0, 2).map((item) => item.id));
        setSettings((current) => ({ ...current, ...state.settings, apiKey: "" }));
        try {
          const captureSources = await api.getSources();
          setSources(captureSources);
          setSourceError("");
          if (!state.settings.captureSourceId && captureSources[0]) {
            setSettings((current) => ({ ...current, captureSourceId: captureSources[0].id }));
          }
        } catch (err) {
          setSourceError(err.message || "画面源读取失败");
        }
      })
      .catch((err) => setError(err.message))
      .finally(() => setInitializing(false));
  }, []);

  const selectedAudienceProfiles = audienceProfiles.filter((item) => selectedAudienceIds.includes(item.id));
  const hasApiKey = Boolean(settings.apiKey.trim() || settings.hasApiKey);
  const hasCaptureSource = Boolean(settings.captureSourceId && sources.length);
  const checklist = [
    { ok: Boolean(stream.title.trim()), text: "直播标题已填写", tab: "goal" },
    { ok: Boolean(stream.goal.trim()), text: "直播目标已填写", tab: "goal" },
    { ok: selectedAudienceProfiles.length > 0, text: `已选择 ${selectedAudienceProfiles.length} 个观众画像`, tab: "audience" },
    { ok: hasApiKey, text: "服务密钥已配置", tab: "ai" },
    { ok: hasCaptureSource, text: hasCaptureSource ? "已选择画面源" : "需要选择画面源", tab: "ai" },
  ];
  const nextMissing = checklist.find((item) => !item.ok);
  const canStart = checklist.every((item) => item.ok);
  const selectedSource = sources.find((source) => source.id === settings.captureSourceId) || sources[0];

  const refreshSources = async () => {
    setRefreshingSources(true);
    setSourceError("");
    try {
      const captureSources = await api.getSources();
      setSources(captureSources);
      if (!captureSources.some((source) => source.id === settings.captureSourceId)) {
        setSettings((current) => ({ ...current, captureSourceId: captureSources[0]?.id || "" }));
      }
      if (!captureSources.length) setSourceError("没有读取到可用画面源。");
    } catch (err) {
      setSourceError(err.message || "画面源读取失败");
    } finally {
      setRefreshingSources(false);
    }
  };

  const saveAll = async () => {
    setSaving(true);
    setError("");
    try {
      const next = await api.saveSettings(settings);
      await api.updateProfile(profile);
      await api.saveAudienceProfiles(audienceProfiles);
      setSettings((current) => ({ ...current, ...next.settings, apiKey: "" }));
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const start = async () => {
    setStarting(true);
    setError("");
    try {
      await saveAll();
      await api.startSession({
        title: stream.title,
        goal: stream.goal,
        category: stream.category,
        targetMinutes: stream.targetMinutes,
        audienceProfiles: selectedAudienceProfiles,
      });
    } catch (err) {
      setError(err.message);
    } finally {
      setStarting(false);
    }
  };

  if (initializing) return <Loading text="正在读取本机配置" />;

  return (
    <main className="setup-shell">
      <header className="setup-header">
        <div className="brand-row">
          <span className="brand-icon"><img src={zaiboIcon} alt="" /></span>
          <div>
            <img className="brand-logo" src={zaiboLogo} alt="在播" />
            <p>准备开播、管理观众、确认画面和查看复盘</p>
          </div>
        </div>
        <button className="secondary" onClick={saveAll} disabled={saving}>
          <IconBadge icon={saving ? Loader2 : Save} spin={saving} />
          保存配置
        </button>
      </header>

      {error && <ErrorBanner message={error} />}
      {sourceError && (
        <NoticeBanner
          icon={AlertTriangle}
          title="画面源暂时不可用"
          text={`${sourceError} 请确认系统屏幕录制权限后刷新画面源。`}
          action="刷新画面源"
          busy={refreshingSources}
          onAction={refreshSources}
        />
      )}

      <section className="setup-layout">
        <aside className="tab-rail">
          <TabButton active={tab === "goal"} icon={Clapperboard} title="开播计划" text="标题、目标、时长" onClick={() => setTab("goal")} />
          <TabButton active={tab === "creator"} icon={Trophy} title="主播档案" text="昵称、粉丝、口碑" onClick={() => setTab("creator")} />
          <TabButton active={tab === "audience"} icon={Users} title="观众人群" text="提示词、导入导出" onClick={() => setTab("audience")} />
          <TabButton active={tab === "ai"} icon={WandSparkles} title="连接设置" text="服务、模型、画面源" onClick={() => setTab("ai")} />
          <TabButton active={tab === "preview"} icon={MonitorUp} title="画面预览" text="开播前确认" onClick={() => setTab("preview")} />
        </aside>

        <section className="panel tab-panel">
          {tab === "goal" && (
            <div className="tab-content">
              <div className="panel-head">
                <span>开播计划</span>
                <h1>把这场直播说清楚</h1>
              </div>
              <label>
                直播标题
                <input value={stream.title} onChange={(e) => setStream({ ...stream, title: e.target.value })} />
              </label>
              <label>
                直播目标
                <textarea value={stream.goal} onChange={(e) => setStream({ ...stream, goal: e.target.value })} />
              </label>
              <div className="field-row">
                <label>
                  类型
                  <select value={stream.category} onChange={(e) => setStream({ ...stream, category: e.target.value })}>
                    {categories.map(([key, name, desc]) => <option key={key} value={key}>{name} - {desc}</option>)}
                  </select>
                </label>
                <label>
                  目标时长
                  <select value={stream.targetMinutes} onChange={(e) => setStream({ ...stream, targetMinutes: Number(e.target.value) })}>
                    <option value={30}>30 分钟</option>
                    <option value={60}>1 小时</option>
                    <option value={120}>2 小时</option>
                    <option value={180}>3 小时</option>
                  </select>
                </label>
              </div>
              <div className="goal-snapshot">
                <div>
                  <span>本场类型</span>
                  <strong>{categoryName(stream.category)}</strong>
                </div>
                <div>
                  <span>目标时长</span>
                  <strong>{stream.targetMinutes} 分钟</strong>
                </div>
                <div>
                  <span>今晚观众</span>
                  <strong>{selectedAudienceProfiles.length || 0} 组</strong>
                </div>
              </div>
            </div>
          )}

          {tab === "audience" && (
            <div className="tab-content">
              <div className="panel-head">
                <span>观众人群</span>
                <h1>选择今天直播间里的观众类型</h1>
              </div>
              <AudienceProfileManager
                profiles={audienceProfiles}
                setProfiles={setAudienceProfiles}
                selectedIds={selectedAudienceIds}
                setSelectedIds={setSelectedAudienceIds}
              />
            </div>
          )}

          {tab === "creator" && (
            <div className="tab-content">
              <div className="panel-head">
                <span>主播档案</span>
                <h1>让直播间有一个稳定的人设起点</h1>
              </div>
              <div className="creator-profile-grid">
                <label>
                  主播昵称
                  <input value={profile.nickname} onChange={(e) => setProfile({ ...profile, nickname: e.target.value })} />
                </label>
                <label>
                  当前粉丝数
                  <input type="number" min="0" value={profile.fans} onChange={(e) => setProfile({ ...profile, fans: Number(e.target.value) })} />
                </label>
                <label>
                  口碑值
                  <input type="number" min="0" max="100" value={profile.reputation} onChange={(e) => setProfile({ ...profile, reputation: Number(e.target.value) })} />
                </label>
                <div className="creator-summary">
                  <span>主播等级</span>
                  <strong>Lv.{profile.level}</strong>
                  <p>累计直播 {Math.round((profile.totalLiveSeconds || 0) / 60)} 分钟 · 已完成 {profile.completedSessions || 0} 场</p>
                </div>
              </div>
              <div className="creator-impact">
                <div>
                  <strong>粉丝数</strong>
                  <p>影响开播初始在线人数、平台推荐基础和高光扩散。</p>
                </div>
                <div>
                  <strong>口碑值</strong>
                  <p>影响观众耐心和标题不符时的流失速度。</p>
                </div>
                <div>
                  <strong>等级</strong>
                  <p>由粉丝数自动计算，后续可扩展为更多直播间权益。</p>
                </div>
              </div>
            </div>
          )}

          {tab === "ai" && (
            <div className="tab-content">
              <div className="panel-head">
                <span>连接设置</span>
                <h1>连接直播间互动和画面来源</h1>
              </div>
              <div className="field-row">
                <label>
                  Base URL
                  <input value={settings.apiBaseUrl} onChange={(e) => setSettings({ ...settings, apiBaseUrl: e.target.value })} />
                </label>
                <label>
                  模型
                  <input value={settings.model} onChange={(e) => setSettings({ ...settings, model: e.target.value })} />
                </label>
              </div>
              <label>
                服务密钥
                <input type="password" value={settings.apiKey} placeholder={settings.hasApiKey ? "已保存，留空则继续使用" : "Bearer token"} onChange={(e) => setSettings({ ...settings, apiKey: e.target.value })} />
              </label>
              <div className="key-state" data-ready={settings.hasApiKey || Boolean(settings.apiKey)}>
                <IconBadge icon={KeyRound} />
                {settings.hasApiKey || settings.apiKey ? "服务密钥已配置" : "必须配置服务密钥才能开播"}
              </div>
              <div className="field-row">
                <label>
                  画面源
                  <select value={settings.captureSourceId} onChange={(e) => setSettings({ ...settings, captureSourceId: e.target.value })} disabled={!sources.length}>
                    {!sources.length && <option value="">未读取到画面源</option>}
                    {sources.map((source) => <option key={source.id} value={source.id}>{source.name}</option>)}
                  </select>
                </label>
                <label>
                  互动刷新间隔
                  <select value={settings.screenshotIntervalSec} onChange={(e) => setSettings({ ...settings, screenshotIntervalSec: Number(e.target.value) })}>
                    <option value={10}>10 秒</option>
                    <option value={20}>20 秒</option>
                    <option value={30}>30 秒</option>
                    <option value={60}>60 秒</option>
                  </select>
                </label>
              </div>
              <label className="inline-toggle">
                <input type="checkbox" checked={settings.thinkingDisabled !== false} onChange={(e) => setSettings({ ...settings, thinkingDisabled: e.target.checked })} />
                关闭深度思考，降低互动延迟
              </label>
              <button className="secondary" onClick={refreshSources} disabled={refreshingSources}>
                <IconBadge icon={RefreshCw} spin={refreshingSources} />
                刷新画面源
              </button>
            </div>
          )}

          {tab === "preview" && (
            <div className="tab-content">
              <div className="panel-head">
                <span>画面预览</span>
                <h1>开播前确认观众看到的内容</h1>
              </div>
              <ObsPreview source={selectedSource} session={stream} profile={profile} />
              {sources.length ? (
                <div className="source-grid">
                  {sources.map((source) => (
                    <button className="source-tile" data-active={settings.captureSourceId === source.id} key={source.id} onClick={() => setSettings({ ...settings, captureSourceId: source.id })}>
                      <img src={source.thumbnail} alt="" />
                      <span>{source.name}</span>
                    </button>
                  ))}
                </div>
              ) : (
                <div className="empty-source-panel">
                  <AlertTriangle size={18} />
                  <div>
                    <strong>还没有可用画面源</strong>
                    <span>授权屏幕录制权限后刷新，这里会显示可选窗口和屏幕。</span>
                  </div>
                  <button className="secondary" onClick={refreshSources} disabled={refreshingSources}>
                    <IconBadge icon={refreshingSources ? Loader2 : RefreshCw} spin={refreshingSources} />
                    刷新
                  </button>
                </div>
              )}
            </div>
          )}
        </section>

        <aside className="panel launch-panel">
          <div className="panel-head small">
            <span>开播检查</span>
            <h2>{stream.title || "还没有直播标题"}</h2>
          </div>
          {checklist.map((item) => (
            <Checklist ok={item.ok} text={item.text} key={item.text} onClick={() => setTab(item.tab)} />
          ))}

          <div className="launch-profile">
            <span>主播</span>
            <strong>{profile.nickname || "未命名主播"}</strong>
            <p>{profile.fans.toLocaleString()} 粉 · 口碑 {profile.reputation} · Lv.{profile.level}</p>
          </div>
          <div className="next-step" data-ready={!nextMissing}>
            {nextMissing ? `下一步：${nextMissing.text.replace("需要", "选择")}` : "准备好了，可以开播"}
          </div>

          <button className="start-button" onClick={start} disabled={!canStart || starting}>
            <IconBadge icon={starting ? Loader2 : Play} spin={starting} />
            开始直播
            <ChevronRight className="button-tail-icon" size={18} />
          </button>
        </aside>
      </section>
    </main>
  );
}

function LiveWindow() {
  const [session, setSession] = useState(null);
  const [ending, setEnding] = useState(false);
  const [compact, setCompact] = useState(false);

  useEffect(() => {
    api.getInitialState().then((state) => setSession(state.activeSession));
    return api.onSessionUpdate(setSession);
  }, []);

  const end = async () => {
    setEnding(true);
    await api.endSession();
  };

  if (!session) return <Loading text="正在进入直播间" />;

  const latest = session.analyses?.[session.analyses.length - 1];
  const comments = session.comments || [];
  const likeStats = getLikeStats(session);
  const queueCount = session.commentQueue?.length || 0;
  const visibleComments = comments.slice(0, 80);
  const progress = Math.min(100, Math.round((session.elapsedSec / Math.max(1, session.targetMinutes * 60)) * 100));
  const statusLabel = session.status === "error" ? "画面异常" : queueCount ? "弹幕入场中" : comments.length ? "直播中" : "连接中";

  return (
    <main className={`live-shell ${compact ? "compact" : ""}`}>
      <header className="live-header">
        <div className="live-room-title">
          <span className="live-badge"><i />LIVE</span>
          <strong>{session.currentViewers.toLocaleString()}</strong>
          <em>在线</em>
        </div>
        <div className="live-actions">
          <button title="切换尺寸" onClick={() => {
            const next = !compact;
            setCompact(next);
            api.setLiveWindowSize(next ? "compact" : "standard");
          }}><Maximize2 size={15} /></button>
          <button title="关闭直播" onClick={end} disabled={ending}>{ending ? <Loader2 className="spin" size={15} /> : <CircleStop size={15} />}</button>
        </div>
      </header>

      <section className="live-meta">
        <div>
          <h1>{session.title}</h1>
          <p>{categoryName(session.category)} · {formatTime(session.elapsedSec)} · 目标 {session.targetMinutes} 分钟</p>
        </div>
        <span className="live-status-pill" data-state={session.status}>{statusLabel}</span>
        <i className="live-progress"><b style={{ width: `${progress}%` }} /></i>
      </section>

      {session.status === "error" && session.errors?.[0] && (
        <div className="mini-error">
          <AlertTriangle size={15} />
          {session.errors[0].message}
        </div>
      )}

      {!compact && (
        <section className="analysis-box">
          <div className="live-stats-row">
            <div>
              <span>赞</span>
              <strong>{likeStats.likes.toLocaleString()}</strong>
            </div>
            <div>
              <span>踩</span>
              <strong>{likeStats.dislikes.toLocaleString()}</strong>
            </div>
            <div>
              <span>峰值在线</span>
              <strong>{Math.max(session.peakViewers || 0, session.currentViewers || 0).toLocaleString()}</strong>
            </div>
          </div>
          <div className="live-signal-grid">
            <Score label="贴题" value={session.matchScoreAvg || latest?.matchScore || 0} />
            <Score label="专注" value={session.focusScoreAvg || latest?.focusScore || 0} />
          </div>
          <div className="live-insight">
            <span>{latest?.activityType || session.audienceMood || "等待画面分析"}</span>
            <p>{latest?.screenSummary || "开播后会根据画面变化生成观众反馈。"}</p>
          </div>
        </section>
      )}

      <section className="comment-stream">
        <div className="comment-stream-head">
          <span><MessageSquareText size={13} />弹幕</span>
          <strong>{queueCount ? `${queueCount} 条排队中` : `${comments.length} 条已显示`}</strong>
        </div>
        {visibleComments.length ? visibleComments.map((comment) => (
          <article className="live-comment" data-sentiment={comment.sentiment} key={comment.id}>
            <span className="comment-avatar">{avatarText(comment.username || comment.viewerType)}</span>
            <div>
              <header>
                <strong>{comment.username || comment.viewerType || "观众"}</strong>
                <time>{formatClock(comment.at)}</time>
              </header>
              <p>{comment.text}</p>
            </div>
          </article>
        )) : (
          <div className="empty-live">
            <Loader2 className="spin" size={20} />
            <strong>{queueCount ? "弹幕正在进入直播间" : "弹幕通道连接中"}</strong>
            <span>{queueCount ? `${queueCount} 条互动将按真实节奏出现` : "画面完成第一次分析后，观众会开始发言"}</span>
          </div>
        )}
      </section>
    </main>
  );
}

function ReportWindow() {
  const [state, setState] = useState(null);
  const [report, setReport] = useState(null);

  useEffect(() => {
    api.getInitialState().then(setState);
    return api.onReportReady((payload) => setReport(payload));
  }, []);

  const session = report || state?.history?.[0];
  if (!session) return <Loading text="正在整理本场数据" />;

  const ai = session.aiSummary || {};
  const likeStats = getLikeStats(session);

  return (
    <main className="report-shell">
      <header className="report-header">
        <div>
          <span>直播已结束</span>
          <h1>{session.title}</h1>
          <p>{categoryName(session.category)} · {formatTime(session.elapsedSec)}</p>
        </div>
        <button className="secondary" onClick={api.openSetup}>
          <IconBadge icon={Clapperboard} />
          开下一场
        </button>
      </header>

      <section className="report-metrics">
        <ReportMetric icon={Users} label="平均在线" value={session.averageViewers} />
        <ReportMetric icon={BarChart3} label="最高在线" value={session.peakViewers} />
        <ReportMetric icon={Sparkles} label="赞 / 踩" value={`${likeStats.likes} / ${likeStats.dislikes}`} />
        <ReportMetric icon={Trophy} label="净涨粉" value={`${session.netFans >= 0 ? "+" : ""}${session.netFans}`} />
      </section>

      <section className="report-grid">
        <article className="panel">
          <div className="panel-head small">
            <span>直播复盘</span>
            <h2>{ai.summary || "正在整理本场复盘"}</h2>
          </div>
          <ReportList title="表现好的地方" items={ai.strengths} positive />
          <ReportList title="主要问题" items={ai.problems} />
          <ReportList title="下次建议" items={ai.next_advice} />
        </article>

        <article className="panel">
          <div className="panel-head small">
            <span>数据解释</span>
            <h2>粉丝变化来自平均在线、观众反馈和跑题惩罚</h2>
          </div>
          <div className="score-stack">
            <Score label="赞同率" value={Math.round((likeStats.likes / Math.max(1, likeStats.likes + likeStats.dislikes)) * 100)} />
            <Score label="互动热度" value={Math.min(100, Math.round((session.comments.length / Math.max(1, session.elapsedSec / 60)) * 12))} />
            <Score label="留存表现" value={Math.min(100, Math.round((session.averageViewers / Math.max(1, session.peakViewers)) * 100))} />
          </div>
          <div className="fan-delta">
            <span>新增粉丝 <strong>+{session.newFans}</strong></span>
            <span>取关人数 <strong>-{session.lostFans}</strong></span>
            <span>净变化 <strong>{session.netFans >= 0 ? "+" : ""}{session.netFans}</strong></span>
          </div>
        </article>
      </section>

      <section className="panel">
        <div className="panel-head small">
          <span>代表弹幕</span>
          <h2>本场观众反馈</h2>
        </div>
        <div className="report-comments">
          {session.comments.slice(0, 12).map((comment) => (
            <article key={comment.id}>
              <span>{formatClock(comment.at)} · {comment.username || comment.viewerType}</span>
              <p>{comment.text}</p>
            </article>
          ))}
        </div>
      </section>
    </main>
  );
}

function Loading({ text }) {
  return (
    <main className="loading">
      <Loader2 className="spin" size={28} />
      {text}
    </main>
  );
}

function ErrorBanner({ message }) {
  return (
    <div className="error-banner">
      <XCircle size={18} />
      <span>{message}</span>
    </div>
  );
}

function NoticeBanner({ icon: Icon, title, text, action, busy, onAction }) {
  return (
    <div className="notice-banner">
      <IconBadge icon={Icon} tone="warning" />
      <div>
        <strong>{title}</strong>
        <span>{text}</span>
      </div>
      {action && (
        <button className="secondary" onClick={onAction} disabled={busy}>
          <IconBadge icon={busy ? Loader2 : RefreshCw} spin={busy} />
          {action}
        </button>
      )}
    </div>
  );
}

function IconBadge({ icon: Icon, tone = "default", spin = false }) {
  return (
    <span className="icon-badge" data-tone={tone}>
      <Icon className={spin ? "spin" : ""} size={15} strokeWidth={2.2} />
    </span>
  );
}

function TabButton({ active, icon: Icon, title, text, onClick }) {
  return (
    <button className="tab-button" data-active={active} onClick={onClick}>
      <span className="tab-icon"><Icon size={17} strokeWidth={2.2} /></span>
      <div>
        <strong>{title}</strong>
        <span>{text}</span>
      </div>
    </button>
  );
}

function Checklist({ ok, text, onClick }) {
  return (
    <button className="check-row" data-ok={ok} onClick={onClick}>
      <IconBadge icon={ok ? CheckCircle2 : XCircle} tone={ok ? "success" : "danger"} />
      <span>{text}</span>
    </button>
  );
}

function AudienceProfileManager({ profiles, setProfiles, selectedIds, setSelectedIds }) {
  const [editingId, setEditingId] = useState(profiles[0]?.id || "");
  const [importError, setImportError] = useState("");
  const editing = profiles.find((item) => item.id === editingId) || profiles[0];

  useEffect(() => {
    if (!editingId && profiles[0]) setEditingId(profiles[0].id);
    if (editingId && !profiles.some((item) => item.id === editingId)) setEditingId(profiles[0]?.id || "");
  }, [profiles, editingId]);

  const addProfile = () => {
    const id = `profile-${Date.now()}`;
    const next = {
      id,
      name: "新观众画像",
      prompt: "描述这类观众的身份、关注点、说话方式、对跑题的反应、看到进展时的反应。要求评论真实、简短，并避免人身攻击。"
    };
    setProfiles([...profiles, next]);
    setSelectedIds([...selectedIds, id]);
    setEditingId(id);
  };

  const deleteProfile = (id) => {
    const nextProfiles = profiles.filter((item) => item.id !== id);
    setProfiles(nextProfiles);
    setSelectedIds(selectedIds.filter((item) => item !== id));
    setEditingId(nextProfiles[0]?.id || "");
  };

  const updateProfile = (patch) => {
    setProfiles(profiles.map((item) => item.id === editing.id ? { ...item, ...patch } : item));
  };

  const toggleSelected = (id) => {
    setSelectedIds(selectedIds.includes(id) ? selectedIds.filter((item) => item !== id) : [...selectedIds, id]);
  };

  const exportProfiles = () => {
    const data = JSON.stringify(profiles, null, 2);
    const blob = new Blob([data], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "livepersona-audience-profiles.json";
    a.click();
    URL.revokeObjectURL(url);
  };

  const importProfiles = async (event) => {
    try {
      setImportError("");
      const file = event.target.files?.[0];
      if (!file) return;
      const text = await file.text();
      const parsed = JSON.parse(text);
      if (!Array.isArray(parsed)) throw new Error("导入文件必须是观众画像数组。");
      const normalized = parsed.map((item) => ({
        id: String(item.id || `profile-${Date.now()}-${Math.random().toString(16).slice(2)}`),
        name: String(item.name || "未命名画像"),
        prompt: String(item.prompt || "")
      })).filter((item) => item.prompt.trim());
      if (!normalized.length) throw new Error("导入文件没有有效画像提示词。");
      setProfiles(normalized);
      setSelectedIds(normalized.slice(0, 2).map((item) => item.id));
      setEditingId(normalized[0]?.id || "");
    } catch (error) {
      setImportError(error.message);
    } finally {
      event.target.value = "";
    }
  };

  return (
    <div className="audience-manager">
      <div className="audience-toolbar">
        <button className="secondary" onClick={addProfile}><IconBadge icon={Plus} />创建画像</button>
        <label className="import-button">
          <IconBadge icon={Upload} />
          导入
          <input type="file" accept="application/json,.json" onChange={importProfiles} />
        </label>
        <button className="secondary" onClick={exportProfiles} disabled={!profiles.length}><IconBadge icon={FileText} />导出</button>
      </div>
      {importError && <div className="inline-error">{importError}</div>}

      <div className="audience-grid">
        <div className="audience-list">
          {profiles.map((profile) => (
            <button className="audience-item" data-active={editing?.id === profile.id} key={profile.id} onClick={() => setEditingId(profile.id)}>
              <input type="checkbox" checked={selectedIds.includes(profile.id)} onChange={() => toggleSelected(profile.id)} onClick={(event) => event.stopPropagation()} />
              <div>
                <strong>{profile.name}</strong>
                <span>{profile.prompt.slice(0, 58)}{profile.prompt.length > 58 ? "..." : ""}</span>
              </div>
            </button>
          ))}
          {!profiles.length && <p className="empty-state">还没有观众画像。请创建或导入一个提示词画像。</p>}
        </div>

        <div className="audience-editor">
          {editing ? (
            <>
              <label>
                画像名称
                <input value={editing.name} onChange={(event) => updateProfile({ name: event.target.value })} />
              </label>
              <label>
                画像提示词
                <textarea className="prompt-editor" value={editing.prompt} onChange={(event) => updateProfile({ prompt: event.target.value })} />
              </label>
              <div className="editor-actions">
                <button className="secondary" onClick={() => toggleSelected(editing.id)}>
                  {selectedIds.includes(editing.id) ? "取消勾选" : "勾选用于本场"}
                </button>
                <button className="secondary danger-lite" onClick={() => deleteProfile(editing.id)}>删除画像</button>
              </div>
            </>
          ) : (
            <p className="empty-state">选择左侧画像进行编辑。</p>
          )}
        </div>
      </div>
    </div>
  );
}

function ObsPreview({ source, session, profile }) {
  return (
    <div className="obs-frame">
      <div className="obs-toolbar">
        <span><IconBadge icon={MonitorUp} />预览</span>
        <strong>1920 x 1080</strong>
      </div>
      <div className="obs-canvas">
        {source?.thumbnail ? <img src={source.thumbnail} alt="" /> : <img src={previewEmpty} alt="未选择画面源" />}
        <div className="obs-safe-area">
          <span className="corner tl" />
          <span className="corner tr" />
          <span className="corner bl" />
          <span className="corner br" />
        </div>
        <div className="obs-live-strip">
          <span><i />LIVE</span>
          <strong>{session.title || "未命名直播"}</strong>
          <em>{profile.fans.toLocaleString()} 粉丝基础</em>
        </div>
      </div>
      <div className="obs-mixer">
        <div>
          <span>画面源</span>
          <strong>{source?.name || "无"}</strong>
        </div>
        <div>
          <span>直播类型</span>
          <strong>{categoryName(session.category)}</strong>
        </div>
        <div>
          <span>目标时长</span>
          <strong>{session.targetMinutes} 分钟</strong>
        </div>
      </div>
    </div>
  );
}

function ReportMetric({ icon: Icon, label, value }) {
  return (
    <div className="report-metric">
      <span className="metric-icon"><Icon size={18} strokeWidth={2.2} /></span>
      <span>{label}</span>
      <strong>{value}</strong>
    </div>
  );
}

function ReportList({ title, items = [], positive }) {
  return (
    <div className="report-list">
      <h3>{title}</h3>
      {items.length ? items.map((item, index) => (
        <p key={index}>{positive ? <CheckCircle2 size={15} /> : <AlertTriangle size={15} />}{item}</p>
      )) : <p className="muted">无</p>}
    </div>
  );
}

function Score({ label, value = 0 }) {
  return (
    <div className="score">
      <span>{label}<strong>{value}</strong></span>
      <i><b style={{ width: `${Math.max(0, Math.min(100, value))}%` }} /></i>
    </div>
  );
}

createRoot(document.getElementById("root")).render(<App />);
