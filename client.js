// Browser half: the "Unity MCP" button beside Settings at the sidebar foot and
// the panel it opens. Hand-written in the shape DSH's module loader expects, so
// the package needs no build step.
//
// Everything here rides services the Web composition already mounts, plus one
// small route this bundle's Host half publishes:
//   ctx.remote.mcpManager  — live server rows, probe, restart
//   /unity-mcp-panel       — this panel's own configuration (GET / POST JSON)
window.__ModuleLoader__.load({
  id: '@local/dsh-unity-mcp-panel',
  factory: require => {
    const React = require('react');
    const h = React.createElement;

    // Route the Host half publishes for this panel's configuration.
    const ROUTE = '/unity-mcp-panel';
    // Mirrors of the Host defaults, used until the settings form arrives.
    const DEFAULT_URL = 'http://127.0.0.1:8080/mcp';
    const DEFAULT_NAME = 'unityMCP';
    const NAME_PATTERN = /^[A-Za-z0-9_-]{1,32}$/;

    /** Resolve `{name}` placeholders in one copy string. */
    function fill(text, values) {
      return String(text).replace(/\{(\w+)\}/g, (whole, key) => (values[key] === undefined ? whole : String(values[key])));
    }

    /**
     * Split one stored endpoint URL into the host and port the form edits.
     * Anything the URL text does not state keeps its default, so a malformed
     * stored value still renders usable fields.
     */
    function splitUrl(text) {
      const fallback = new URL(DEFAULT_URL);
      let parsed;
      try {
        parsed = new URL(String(text));
      } catch {
        parsed = fallback;
      }
      const host = parsed.hostname || fallback.hostname;
      const port = parsed.port || fallback.port;
      return { host, port };
    }

    /** Join the edited host and port back into the stored endpoint URL. */
    function joinUrl(host, port) {
      const trimmedHost = String(host).trim();
      const trimmedPort = String(port).trim();
      const path = new URL(DEFAULT_URL).pathname || '/mcp';
      return 'http://' + trimmedHost + ':' + trimmedPort + path;
    }

    /** True when the port text is a usable TCP port. */
    function portInvalid(port) {
      const value = String(port).trim();
      if (!/^\d{1,5}$/.test(value)) return true;
      const number = Number(value);
      return number < 1 || number > 65535;
    }

    /** True when the host is present and the port is a usable TCP port. */
    function endpointInvalid(host, port) {
      return String(host).trim() === '' || portInvalid(port);
    }

    const COPY = {
      zh: {
        button: 'Unity MCP',
        title: 'Unity MCP',
        subtitle: '连接 Unity 编辑器里的 MCP for Unity 服务器；工具以 mcp__{name}__* 出现在模型中。',
        status: '连接状态',
        endpoint: '端点设置',
        connected: '已连接',
        connecting: '连接中',
        reconnecting: '正在重连',
        failed: '连接失败',
        closed: '已断开',
        disabled: '未注册',
        unknown: '状态未知',
        waiting: '等待凭据',
        tools: '{count} 个工具',
        attempt: '第 {attempt}/{max} 次重试',
        lastError: '最近错误',
        host: 'IP / 主机',
        hostHint: 'Unity 运行机器的地址；本机填 127.0.0.1。',
        port: '端口',
        portHint: 'MCP for Unity 窗口里显示的端口，默认 8080。',
        serverName: '服务器名称',
        serverNameHint: '同时是工具命名空间：仅限字母、数字、下划线和连字符。',
        restart: '重启连接',
        restarting: '重启中…',
        restarted: '已重建连接，等待服务器状态…',
        probe: '测试连接',
        probing: '测试中…',
        save: '保存',
        saving: '保存中…',
        saved: '已保存',
        discard: '撤销',
        close: '关闭',
        readonly: '此配置为只读：被更高优先级的 profile 层覆盖。',
        probeOk: '{server} · {count} 个工具 · {ms} ms',
        probeFail: '测试失败（{stage}）：{message}',
        invalidUrl: 'IP 与端口不能为空，端口需为 1–65535',
        invalidName: '只能包含字母、数字、下划线和连字符（1–32 位）',
        notRegistered: '尚未注册到 MCP 管理器。',
        hint: '在 Unity 中打开 MCP for Unity 窗口并点击 Start Server 后，这里才会显示已连接。',
        saveFailed: '保存失败：{message}',
        probeFailed: '测试失败：{message}',
        noResult: '服务器没有返回结果',
      },
      en: {
        button: 'Unity MCP',
        title: 'Unity MCP',
        subtitle: 'Connects to the MCP for Unity server in the Unity Editor; tools appear as mcp__{name}__*.',
        status: 'Connection',
        endpoint: 'Endpoint',
        connected: 'Connected',
        connecting: 'Connecting',
        reconnecting: 'Reconnecting',
        failed: 'Failed',
        closed: 'Closed',
        disabled: 'Not registered',
        unknown: 'Unknown',
        waiting: 'Waiting for credentials',
        tools: '{count} tools',
        attempt: 'Retry {attempt}/{max}',
        lastError: 'Last error',
        host: 'Host / IP',
        hostHint: 'The machine running Unity; use 127.0.0.1 for this computer.',
        port: 'Port',
        portHint: 'The port shown in the MCP for Unity window; 8080 by default.',
        serverName: 'Server name',
        serverNameHint: 'Also the tool namespace: letters, digits, underscore, and hyphen only.',
        restart: 'Restart connection',
        restarting: 'Restarting…',
        restarted: 'Connection rebuilt; waiting for server status…',
        probe: 'Test connection',
        probing: 'Testing…',
        save: 'Save',
        saving: 'Saving…',
        saved: 'Saved',
        discard: 'Discard',
        close: 'Close',
        readonly: 'This configuration is read-only: a higher profile layer overrides it.',
        probeOk: '{server} · {count} tools · {ms} ms',
        probeFail: 'Test failed ({stage}): {message}',
        invalidUrl: 'The host and port cannot be empty, and the port must be 1–65535',
        invalidName: 'Use letters, digits, underscore, and hyphen only (1–32 characters)',
        notRegistered: 'Not registered with the MCP manager yet.',
        hint: 'Open the MCP for Unity window in Unity and press Start Server to connect.',
        saveFailed: 'Save failed: {message}',
        probeFailed: 'Test failed: {message}',
        noResult: 'The server returned no result',
      },
    };

    // Module Loader 包（factory(require)）的闭包里没有 `styles` 这个符号 ——
    // 它只存在于 cordis-client-runner 的动态插件闭包中。静态包必须自己建 <style>
    // 标签，并返回清理函数交给 ctx.effect 管理生命周期。
    let styleTag = null;

    /** Insert this bundle's stylesheet once and return a disposer that removes it. */
    function insertStyles(css) {
      if (!styleTag || !styleTag.isConnected) {
        styleTag = document.createElement('style');
        styleTag.dataset.unityMcpPanel = '';
        styleTag.textContent = css;
        document.head.append(styleTag);
      }
      const tag = styleTag;
      return () => {
        tag.remove();
        if (styleTag === tag) styleTag = null;
      };
    }

    const CSS = `
.ump-btn { display:flex; align-items:center; gap:8px; width:100%; box-sizing:border-box; padding:0 10px; height:32px;
  border:0; border-radius:8px; background:transparent; color:var(--dsw-alias-label-secondary);
  font:inherit; font-size:13px; cursor:pointer; text-align:left; }
.ump-btn:hover { background:var(--dsw-alias-bg-layer-2); color:var(--dsw-alias-label-primary); }
.ump-btn:focus-visible { outline:2px solid var(--dsw-alias-brand-primary); outline-offset:-2px; }
.ump-btn.rail { justify-content:center; padding:0; width:36px; height:36px; margin:0 auto; }
.ump-btn-label { flex:1; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.ump-dot { width:8px; height:8px; border-radius:50%; flex:none; background:var(--dsw-alias-state-idle-primary); }
.ump-dot[data-state=connected] { background:var(--dsw-alias-state-success-primary); }
.ump-dot[data-state=connecting], .ump-dot[data-state=reconnecting] { background:var(--dsw-alias-state-warn-primary); }
.ump-dot[data-state=failed] { background:var(--dsw-alias-state-error-primary); }
.ump-mask { position:fixed; inset:0; z-index:60; display:flex; align-items:center; justify-content:center;
  padding:24px; box-sizing:border-box; background:color-mix(in srgb, #000 45%, transparent); }
.ump-panel { width:min(520px,100%); max-height:min(680px,100%); overflow:auto; box-sizing:border-box; padding:20px;
  background:var(--dsw-alias-bg-layer-1); color:var(--dsw-alias-label-primary);
  border:1px solid var(--dsw-alias-border-l1); border-radius:14px;
  box-shadow:0 18px 48px color-mix(in srgb, #000 35%, transparent); font:inherit; font-size:13px; line-height:1.5; }
.ump-head { display:flex; align-items:flex-start; gap:12px; }
.ump-head-text { flex:1; min-width:0; }
.ump-title { margin:0; font-size:15px; font-weight:600; }
.ump-sub { margin:2px 0 0; color:var(--dsw-alias-label-secondary); font-size:12px; }
.ump-x { flex:none; width:28px; height:28px; border:0; border-radius:8px; background:transparent; cursor:pointer;
  color:var(--dsw-alias-label-secondary); font-size:16px; line-height:1; }
.ump-x:hover { background:var(--dsw-alias-bg-layer-2); color:var(--dsw-alias-label-primary); }
.ump-h3 { margin:18px 0 8px; font-size:12px; font-weight:600; letter-spacing:.04em; text-transform:uppercase;
  color:var(--dsw-alias-label-secondary); }
.ump-card { border:1px solid var(--dsw-alias-border-l1); border-radius:10px; padding:12px; background:var(--dsw-alias-bg-layer-2); }
.ump-state { display:flex; align-items:center; gap:8px; font-weight:600; }
.ump-meta { margin:6px 0 0; color:var(--dsw-alias-label-secondary); font-size:12px; word-break:break-word; }
.ump-err { margin:6px 0 0; color:var(--dsw-alias-state-error-primary); font-size:12px; word-break:break-word; }
.ump-ok { margin:6px 0 0; color:var(--dsw-alias-state-success-primary); font-size:12px; word-break:break-word; }
.ump-field { display:block; margin-top:12px; }
.ump-label { display:block; font-weight:600; margin-bottom:4px; }
.ump-input { width:100%; box-sizing:border-box; padding:7px 10px; border-radius:8px; font:inherit; font-size:13px;
  border:1px solid var(--dsw-alias-border-l2); background:var(--dsw-alias-bg-base); color:var(--dsw-alias-label-primary); }
.ump-input:focus-visible { outline:2px solid var(--dsw-alias-brand-primary); outline-offset:-1px; }
.ump-input[aria-invalid=true] { border-color:var(--dsw-alias-state-error-primary); }
.ump-hint { margin:4px 0 0; color:var(--dsw-alias-label-secondary); font-size:12px; }
.ump-actions { display:flex; flex-wrap:wrap; gap:8px; margin-top:16px; align-items:center; }
.ump-spacer { flex:1; }
.ump-act { padding:7px 14px; border-radius:8px; font:inherit; font-size:13px; cursor:pointer;
  border:1px solid var(--dsw-alias-border-l2); background:transparent; color:var(--dsw-alias-label-primary); }
.ump-act:hover:not(:disabled) { background:var(--dsw-alias-bg-layer-2); }
.ump-act:disabled { opacity:.55; cursor:default; }
/* The primary fill follows the active color scheme, so the label must too. A
   hard-coded white label disappears whenever the fill resolves light (the light
   theme and parts of the dark one paint it near-white), which read as a blank
   white block. Pair the theme's own fill with the theme's own on-color label,
   exactly as the shipped chipActive button does. */
.ump-act.primary { background:var(--dsw-alias-button-primary-fill);
  border-color:var(--dsw-alias-button-primary-fill); color:var(--dsw-alias-label-primary-foreground); }
.ump-act.primary:hover:not(:disabled) { background:var(--dsw-alias-button-primary-hover);
  border-color:var(--dsw-alias-button-primary-hover);
  color:var(--dsw-alias-label-primary-foreground); }
/* A disabled primary button drops the fill so it reads as inactive without
   leaving unreadable text behind. */
.ump-act.primary:disabled { background:transparent; border-color:var(--dsw-alias-border-l2);
  color:var(--dsw-alias-label-secondary); opacity:.75; }
`;

    /** The dictionary for one language tag; Chinese unless the Host speaks English. */
    const dict = lang => (/^en\b/i.test(lang || '') ? COPY.en : COPY.zh);

    /** The dot state for one manager status. */
    const dotOf = status => (status && typeof status.state === 'string' ? status.state : 'disabled');

    /** One labelled text input. */
    function Field(props) {
      return h('label', { className: 'ump-field' },
        h('span', { className: 'ump-label' }, props.label),
        h('input', {
          className: 'ump-input', type: 'text', value: props.value, disabled: props.disabled,
          'aria-invalid': props.invalid ? 'true' : undefined,
          onChange: event => props.onChange(event.target.value),
        }),
        props.hint ? h('span', { className: 'ump-hint' }, props.hint) : null,
      );
    }

    /** The panel body: status card, endpoint form, actions. */
    function Panel(props) {
      const { t, view, status, busy, message, draft, dirty, writable } = props;
      const state = dotOf(status);
      const stateText = {
        connected: t.connected, connecting: t.connecting, reconnecting: t.reconnecting, failed: t.failed,
        closed: t.closed, disabled: t.disabled, 'waiting-credentials': t.waiting,
      }[state] || t.unknown;
      const urlInvalid = endpointInvalid(draft.host, draft.port);
      const nameInvalid = !NAME_PATTERN.test(draft.serverName);
      const close = () => props.onClose();

      return h('div', {
        className: 'ump-mask', role: 'presentation',
        onMouseDown: event => { if (event.target === event.currentTarget) close(); },
      },
        h('div', {
          className: 'ump-panel', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'ump-title',
          onKeyDown: event => { if (event.key === 'Escape') { event.stopPropagation(); close(); } },
        },
          h('div', { className: 'ump-head' },
            h('div', { className: 'ump-head-text' },
              h('h2', { id: 'ump-title', className: 'ump-title' }, t.title),
              h('p', { className: 'ump-sub' }, fill(t.subtitle, { name: draft.serverName })),
            ),
            h('button', { type: 'button', className: 'ump-x', 'aria-label': t.close, onClick: close }, '\u00d7'),
          ),

          h('h3', { className: 'ump-h3' }, t.status),
          h('div', { className: 'ump-card' },
            h('div', { className: 'ump-state' },
              h('span', { className: 'ump-dot', 'data-state': state, 'aria-hidden': true }),
              h('span', { 'aria-live': 'polite' }, stateText),
            ),
            state === 'connected' ? h('p', { className: 'ump-meta' }, fill(t.tools, { count: status.toolCount })) : null,
            state === 'reconnecting'
              ? h('p', { className: 'ump-meta' }, fill(t.attempt, { attempt: status.attempt, max: status.maxAttempts }))
              : null,
            !view ? h('p', { className: 'ump-meta' }, t.notRegistered) : null,
            status && status.lastError ? h('p', { className: 'ump-err' }, t.lastError + ': ' + status.lastError) : null,
            state === 'connected' ? null : h('p', { className: 'ump-hint' }, t.hint),
          ),

          h('h3', { className: 'ump-h3' }, t.endpoint),
          h('div', { className: 'ump-card' },
            Field({
              label: t.host, value: draft.host, disabled: busy !== null || !writable,
              invalid: draft.host.trim() === '', hint: t.hostHint,
              onChange: text => props.onEdit('host', text),
            }),
            Field({
              label: t.port, value: draft.port, disabled: busy !== null || !writable,
              invalid: portInvalid(draft.port),
              hint: portInvalid(draft.port) ? t.invalidUrl : t.portHint,
              onChange: text => props.onEdit('port', text),
            }),
            Field({
              label: t.serverName, value: draft.serverName, disabled: busy !== null || !writable,
              invalid: nameInvalid, hint: nameInvalid ? t.invalidName : t.serverNameHint,
              onChange: text => props.onEdit('serverName', text),
            }),
            !writable ? h('p', { className: 'ump-hint' }, t.readonly) : null,
          ),

          h('div', { className: 'ump-actions' },
            h('button', {
              type: 'button', className: 'ump-act primary',
              disabled: busy !== null || !writable || !dirty || urlInvalid || nameInvalid,
              onClick: () => props.onSave(),
            }, busy === 'save' ? t.saving : t.save),
            h('button', {
              type: 'button', className: 'ump-act', disabled: busy !== null || !dirty,
              onClick: () => props.onDiscard(),
            }, t.discard),
            h('span', { className: 'ump-spacer' }),
            h('button', {
              type: 'button', className: 'ump-act', disabled: busy !== null || !view || !writable,
              onClick: () => props.onProbe(),
            }, busy === 'probe' ? t.probing : t.probe),
            h('button', {
              type: 'button', className: 'ump-act', disabled: busy !== null || !view,
              onClick: () => props.onRestart(),
            }, busy === 'restart' ? t.restarting : t.restart),
          ),
          message ? h('p', { className: message.ok ? 'ump-ok' : 'ump-err' }, message.text) : null,
        ),
      );
    }

    /** The sidebar trigger and its panel. */
    function UnityMcp(props) {
      const wide = props.wide === true;
      const [lang, setLang] = React.useState('');
      const [open, setOpen] = React.useState(false);
      const [config, setConfig] = React.useState(null);
      const [view, setView] = React.useState(null);
      const [edits, setEdits] = React.useState({});
      const [busy, setBusy] = React.useState(null);
      const [message, setMessage] = React.useState(null);
      const t = dict(lang);

      // The Host's language, when the locale service is present.
      React.useEffect(() => {
        const locale = props.ctx ? props.ctx.get('locale') : undefined;
        if (!locale) return undefined;
        const read = () => {
          const current = locale.getSnapshot();
          setLang(current && typeof current.language === 'string' ? current.language : '');
        };
        read();
        return locale.subscribe(read);
      }, []);

      // This panel's configuration, read from its own Host route. The settings
      // form is deliberately not used: a form needs a schema only the Host's
      // own packages can build, and the panel must work for a bundle that
      // resolves nothing but its own files.
      const readConfig = React.useCallback(async () => {
        try {
          const response = await fetch(ROUTE, { headers: { accept: 'application/json' } });
          if (!response.ok) return;
          const body = await response.json();
          if (!body || body.ok !== true) return;
          setConfig({ value: body.config, canSave: body.canSave === true });
        } catch { /* the defaults stay until the route answers */ }
      }, []);

      React.useEffect(() => {
        readConfig();
        // The Host restarts this plugin after a save, so re-read once it returns.
        const timer = window.setInterval(readConfig, 10000);
        return () => window.clearInterval(timer);
      }, [readConfig]);

      const storedUrl = config && config.value ? config.value.url : DEFAULT_URL;
      const base = {
        ...splitUrl(storedUrl),
        serverName: config && config.value ? config.value.serverName : DEFAULT_NAME,
      };
      const draft = {
        host: edits.host !== undefined ? edits.host : base.host,
        port: edits.port !== undefined ? edits.port : base.port,
        serverName: edits.serverName !== undefined ? edits.serverName : base.serverName,
      };
      const dirty = draft.host !== base.host || draft.port !== base.port || draft.serverName !== base.serverName;
      const name = base.serverName;
      // `config === null` means the route has not answered yet: keep the form
      // editable so the fields are not dead on arrival, and let the save round
      // trip report the real reason if writing is refused.
      const writable = config ? config.canSave : true;

      // The server's live row. A `sidebar.footer.action` slot component receives
      // only `wide` — no `ctx` — so `ctx.remote.mcpManager` is unreachable here.
      // The Host half serves the same row over this panel's route instead.
      const readRow = React.useCallback(async () => {
        try {
          const response = await fetch(ROUTE + '?action=row', { headers: { accept: 'application/json' } });
          if (!response.ok) return;
          const body = await response.json();
          if (!body || body.ok !== true) return;
          setView(body.row || null);
          if (body.entry) {
            setConfig(previous => (previous && previous.canSave === body.canSave
              ? previous
              : { value: body.entry, canSave: body.canSave === true }));
          }
        } catch { /* the row keeps its last known value */ }
      }, []);

      React.useEffect(() => {
        readRow();
        const timer = window.setInterval(readRow, 3000);
        return () => window.clearInterval(timer);
      }, [readRow, name]);

      React.useEffect(() => {
        if (!open) return undefined;
        const onKey = event => { if (event.key === 'Escape') setOpen(false); };
        document.addEventListener('keydown', onKey);
        return () => { document.removeEventListener('keydown', onKey); };
      }, [open]);

      /** Save both fields through the Host route, then re-read what it stored. */
      const save = async () => {
        setBusy('save');
        setMessage(null);
        try {
          const response = await fetch(ROUTE, {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({ url: joinUrl(draft.host, draft.port), serverName: draft.serverName.trim() }),
          });
          const body = await response.json().catch(() => null);
          if (!response.ok || !body || body.ok !== true) {
            setMessage({ ok: false, text: fill(t.saveFailed, { message: (body && body.error) || response.statusText }) });
            return;
          }
          setEdits({});
          setMessage({ ok: true, text: t.saved });
          await readConfig();
        } catch (error) {
          setMessage({ ok: false, text: fill(t.saveFailed, { message: error instanceof Error ? error.message : String(error) }) });
        } finally {
          setBusy(null);
        }
      };

      const post = async payload => {
        const response = await fetch(ROUTE, {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify(payload),
        });
        const body = await response.json().catch(() => null);
        return { response, body };
      };

      const probe = async () => {
        setBusy('probe');
        setMessage(null);
        try {
          const { response, body } = await post({ action: 'probe' });
          const result = body && body.probe;
          if (!response.ok || !body || body.ok !== true) {
            setMessage({ ok: false, text: fill(t.probeFailed, { message: (body && body.error) || response.statusText }) });
          } else if (result && result.ok === true) {
            const info = result.serverInfo;
            setMessage({
              ok: true,
              text: fill(t.probeOk, {
                server: info ? (info.name + ' ' + info.version).trim() : '',
                count: (result.toolNames || []).length,
                ms: result.durationMs,
              }),
            });
          } else if (result) {
            setMessage({
              ok: false,
              text: fill(t.probeFail, { stage: result.stage || 'connect', message: String(result.message || '') }),
            });
          } else {
            setMessage({ ok: false, text: fill(t.probeFailed, { message: t.noResult }) });
          }
        } catch (error) {
          setMessage({ ok: false, text: fill(t.probeFailed, { message: error instanceof Error ? error.message : String(error) }) });
        } finally {
          setBusy(null);
        }
      };

      const restart = async () => {
        setBusy('restart');
        setMessage(null);
        try {
          const { response, body } = await post({ action: 'restart' });
          if (!response.ok || !body || body.ok !== true) {
            setMessage({ ok: false, text: fill(t.probeFailed, { message: (body && body.error) || response.statusText }) });
          } else {
            setMessage({ ok: true, text: t.restarted });
          }
          await readRow();
        } catch (error) {
          setMessage({ ok: false, text: fill(t.probeFailed, { message: error instanceof Error ? error.message : String(error) }) });
        } finally {
          setBusy(null);
        }
      };

      const status = view && view.status ? view.status : null;

      return h(React.Fragment, null,
        h('button', {
          type: 'button',
          className: wide ? 'ump-btn' : 'ump-btn rail',
          'aria-label': t.button,
          'aria-haspopup': 'dialog',
          'aria-expanded': open ? 'true' : 'false',
          title: t.button,
          onClick: () => setOpen(value => !value),
        },
          h('span', { className: 'ump-dot', 'data-state': dotOf(status), 'aria-hidden': true }),
          wide ? h('span', { className: 'ump-btn-label' }, t.button) : null,
        ),
        open ? h(Panel, {
          t, view, status, busy, message, draft, dirty, writable,
          onClose: () => setOpen(false),
          onEdit: (field, text) => setEdits(previous => ({ ...previous, [field]: text })),
          onDiscard: () => { setEdits({}); setMessage(null); },
          onSave: save,
          onProbe: probe,
          onRestart: restart,
        }) : null,
      );
    }

    return {
      name: 'unity-mcp-panel',
      inject: ['slots'],
      apply(ctx) {
        ctx.effect(() => insertStyles(CSS), 'unity-mcp-panel: styles');
        ctx.slots.inject('sidebar.footer.action', () => ctx.slots.register({
          name: 'sidebar.footer.action',
          id: 'unity-mcp-panel',
          order: 10,
        }, UnityMcp));
      },
    };
  },
});
