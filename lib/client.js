window.__ModuleLoader__.load({
	id: "dsh-quote-plugin",
	factory: (require) => {
		var module = { exports: {} };
		var exports = module.exports;
		Object.defineProperty(exports, Symbol.toStringTag, { value: "Module" });
		const React = require("react");
		const ReactDOM = require("react-dom");
		const h = React.createElement;

		//#region constants
		/** Marks this plugin's own DOM so selection sampling never quotes it. */
		const UI_ATTR = "data-dsq-ui";
		const STYLE_ATTR = "data-dsq-style";
		/** localStorage prefixes: annotation state per Session, plus the global delivery mode. */
		const STORE_PREFIX = "dsh-quote:v1:";
		const MODE_KEY = "dsh-quote:mode";
		/** Wall-clock that an anchor highlight stays visible. */
		const HIGHLIGHT_MS = 1500;
		/** Longest quote kept in one annotation; longer selections are truncated. */
		const MAX_QUOTE_CHARS = 4000;
		/** Characters of the quote shown on a composer chip. */
		const CHIP_CHARS = 12;
		/** Fence language of the machine-readable annotation block. */
		const OPEN = ":::annotation";
		const CLOSE = ":::";
		/** Separates a quote from its comment inside one row; kept rare so quotes rarely contain it. */
		const ARROW = "⇢";
		/** Quote length above which a whole-message reference is clipped in the payload. */
		const CLIP_BLOCK = 200;
		/** Quote length above which a selection reference is clipped in the payload. */
		const CLIP_SELECTION = 400;
		/** Characters kept from the end of a clipped quote; the rest of the budget goes to the head. */
		const CLIP_TAIL = 40;
		const TRUNC_KEY = "dsh-quote:trunc";
		const CSS = `
.dsq-row{position:absolute;left:12px;right:12px;top:8px;display:flex;flex-wrap:wrap;align-items:center;gap:6px;pointer-events:auto;max-height:min(34vh,160px);overflow-y:auto;overflow-x:hidden;overscroll-behavior:contain;scrollbar-width:thin;padding-right:2px}
.dsq-row::-webkit-scrollbar{width:6px}
.dsq-row::-webkit-scrollbar-thumb{background:var(--dsw-alias-border-l2,rgba(127,127,127,.32));border-radius:3px}
.dsq-row::-webkit-scrollbar-track{background:transparent}
[data-composer-card].dsq-chips{padding-top:var(--dsq-row-h,46px)!important}
.dsq-chip{display:inline-flex;align-items:center;gap:4px;max-width:260px;height:26px;padding:0 4px 0 8px;border:1px solid var(--dsw-alias-border-l2,rgba(127,127,127,.28));border-radius:8px;background:var(--dsw-alias-interactive-bg-hover,rgba(127,127,127,.12));color:var(--dsw-alias-label-secondary,#666);font-size:12px;line-height:1;cursor:pointer}
.dsq-chip:hover{background:var(--dsw-alias-interactive-bg-hover-solid,rgba(127,127,127,.2))}
.dsq-chipText{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.dsq-chipClose{display:inline-grid;place-items:center;width:16px;height:16px;border:0;border-radius:5px;background:transparent;color:inherit;cursor:pointer;padding:0}
.dsq-chipClose:hover{background:var(--dsw-alias-interactive-bg-active,rgba(127,127,127,.28))}
.dsq-count{display:inline-flex;align-items:center;gap:5px;height:26px;padding:0 9px;border:1px solid var(--dsw-alias-border-l2,rgba(127,127,127,.28));border-radius:999px;background:var(--dsw-alias-bg-layer-2,transparent);color:var(--dsw-alias-label-secondary,#666);font-size:12px;cursor:pointer}
.dsq-count:hover{color:var(--dsw-alias-label-primary,#222)}
.dsq-send{margin-left:auto;height:26px;padding:0 10px;border:0;border-radius:999px;background:var(--dsw-alias-state-business-primary,#3b6cff);color:#fff;font-size:12px;cursor:pointer}
.dsq-send:disabled{opacity:.5;cursor:default}
.dsq-panel{position:absolute;left:0;right:0;bottom:calc(100% + 6px);max-height:46vh;overflow-y:auto;box-sizing:border-box;padding:8px;border:1px solid var(--dsw-alias-border-l2,rgba(127,127,127,.28));border-radius:12px;background:var(--dsw-alias-bg-layer-2,#fff);box-shadow:0 12px 32px rgba(0,0,0,.18)}
.dsq-menu{position:absolute;right:0;bottom:calc(100% + 6px);min-width:210px;padding:6px;border:1px solid var(--dsw-alias-border-l2,rgba(127,127,127,.28));border-radius:10px;background:var(--dsw-alias-bg-layer-2,#fff);box-shadow:0 12px 32px rgba(0,0,0,.18);display:flex;flex-direction:column;gap:2px}
.dsq-menuItem{border:0;background:transparent;text-align:left;padding:7px 9px;border-radius:6px;font-size:12px;color:var(--dsw-alias-label-secondary,#666);cursor:pointer}
.dsq-menuItem:hover{background:var(--dsw-alias-interactive-bg-hover,rgba(127,127,127,.14));color:var(--dsw-alias-label-primary,#222)}
.dsq-item{display:flex;gap:8px;padding:8px;border-radius:8px}
.dsq-item+.dsq-item{border-top:1px solid var(--dsw-alias-border-l1,rgba(127,127,127,.16));border-radius:0}
.dsq-num{flex:none;width:20px;height:20px;border-radius:999px;background:var(--dsw-alias-state-business-primary,#3b6cff);color:#fff;font-size:11px;display:grid;place-items:center}
.dsq-body{min-width:0;flex:1;display:flex;flex-direction:column;gap:4px}
.dsq-label{font-size:11px;color:var(--dsw-alias-label-caption,#999)}
.dsq-quote{font-size:12px;line-height:1.5;color:var(--dsw-alias-label-secondary,#666);white-space:pre-wrap;word-break:break-word}
.dsq-comment{font-size:13px;line-height:1.5;color:var(--dsw-alias-label-primary,#222);white-space:pre-wrap;word-break:break-word}
.dsq-actions{display:flex;gap:2px;flex:none}
.dsq-icon{width:22px;height:22px;display:grid;place-items:center;border:0;border-radius:6px;background:transparent;color:var(--dsw-alias-label-tertiary,#999);cursor:pointer;padding:0}
.dsq-icon:hover{background:var(--dsw-alias-interactive-bg-hover,rgba(127,127,127,.16));color:var(--dsw-alias-label-primary,#222)}
.dsq-textarea{box-sizing:border-box;width:100%;min-height:58px;max-height:180px;resize:vertical;padding:6px 8px;border:1px solid var(--dsw-alias-border-l2,rgba(127,127,127,.3));border-radius:8px;background:var(--dsw-alias-bg-layer-1,#fff);color:var(--dsw-alias-label-primary,#222);font:inherit;font-size:13px;line-height:1.5;outline:none}
.dsq-textarea:focus{border-color:var(--dsw-alias-state-business-primary,#3b6cff)}
.dsq-box{position:fixed;z-index:90;width:300px;padding:8px;border:1px solid var(--dsw-alias-border-l2,rgba(127,127,127,.3));border-radius:12px;background:var(--dsw-alias-bg-layer-2,#fff);box-shadow:0 12px 32px rgba(0,0,0,.2)}
.dsq-boxFoot{display:flex;align-items:center;justify-content:space-between;gap:8px;margin-top:6px}
.dsq-hint{font-size:11px;color:var(--dsw-alias-label-caption,#999)}
.dsq-confirm{width:28px;height:28px;border:0;border-radius:999px;background:var(--dsw-alias-label-primary,#111);color:var(--dsw-alias-bg-layer-2,#fff);display:grid;place-items:center;cursor:pointer}
.dsq-badge{position:fixed;z-index:88;display:grid;place-items:center;min-width:20px;height:20px;padding:0 5px;border-radius:999px;background:var(--dsw-alias-state-business-primary,#3b6cff);color:#fff;font-size:11px;line-height:1;box-shadow:0 2px 8px rgba(0,0,0,.2);cursor:pointer;border:0}
.dsq-badge:hover{filter:brightness(1.08)}
.dsq-pillFloat{position:absolute;left:8px;bottom:2px}
.dsq-toast{position:fixed;left:50%;bottom:140px;transform:translateX(-50%);z-index:95;padding:6px 12px;border-radius:999px;font-size:12px;line-height:1.4;background:var(--dsw-alias-toast-bg,rgba(28,32,38,.94));color:var(--dsw-alias-toast-label,#fff);pointer-events:none;white-space:nowrap}
.dsq-mark{animation:dsq-flash 1.3s ease-out}
@keyframes dsq-flash{0%{background:var(--dsw-alias-state-warn-tertiary,rgba(255,196,0,.35))}100%{background:transparent}}
.dsq-sent{display:inline-flex;align-items:center;gap:6px;max-width:100%;padding:3px 10px 3px 8px;border:1px solid var(--dsw-alias-border-l2,rgba(127,127,127,.3));border-radius:999px;background:var(--dsw-alias-bg-layer-2,transparent);color:var(--dsw-alias-label-secondary,#666);font-size:12px;line-height:1.5;cursor:default;vertical-align:middle}
.dsq-sent:hover{color:var(--dsw-alias-label-primary,#222);background:var(--dsw-alias-interactive-bg-hover,rgba(127,127,127,.12))}
.dsq-pop{position:fixed;z-index:96;width:360px;max-height:46vh;overflow-y:auto;padding:10px;border:1px solid var(--dsw-alias-border-l2,rgba(127,127,127,.3));border-radius:12px;background:var(--dsw-alias-bg-layer-2,#fff);box-shadow:0 12px 32px rgba(0,0,0,.2)}
`;

		//#region pure helpers
		/**
		* Collapse newlines so one field stays on one parseable line.
		* @param text - raw field text.
		* @returns single-line text.
		*/
		function oneLine(text) {
			return String(text == null ? "" : text).replace(/\r\n?/g, "\n").trim().replace(/[\t\u00a0\u3000]+/g, " ").replace(/[ ]+$/gm, "").replace(/\n+/g, " / ");
		}
		/**
		* Shorten a quote for a chip.
		* @param text - quote text.
		* @returns at most CHIP_CHARS characters plus an ellipsis.
		*/
		function truncate(text) {
			const flat = oneLine(text);
			return flat.length > CHIP_CHARS ? flat.slice(0, CHIP_CHARS) + "…" : flat;
		}
		/**
		* Serialize annotations into the fenced block the model reads and the sent card parses.
		* @param items - ordered annotations.
		* @returns fenced block text without surrounding blank lines.
		*/
		function formatPayload(items, options) {
			const clip = options !== undefined && options.truncate === true;
			const lines = [OPEN];
			for (let index = 0; index < items.length; index += 1) {
				const comment = oneLine(items[index].comment);
				const quote = clipQuote(oneLine(items[index].quote), items[index].kind, clip);
				lines.push("[" + (index + 1) + "] " + quote + (comment === "" ? "" : " " + ARROW + " " + comment));
			}
			lines.push(CLOSE);
			return lines.join("\n");
		}
		/**
		* Keep a long quote's head and tail, marking what was dropped so the model
		* knows it is reading an excerpt instead of the whole span.
		* @param text - one-line quote text.
		* @param kind - "block" for a whole-message reference, otherwise a selection.
		* @param enabled - whether clipping applies at all.
		* @returns the original text, or head + marker + tail.
		*/
		function clipQuote(text, kind, enabled) {
			const value = String(text == null ? "" : text);
			if (!enabled) return value;
			const limit = kind === "block" ? CLIP_BLOCK : CLIP_SELECTION;
			if (value.length <= limit) return value;
			const head = limit - CLIP_TAIL;
			const omitted = value.length - head - CLIP_TAIL;
			if (omitted <= 0) return value;
			return value.slice(0, head) + " …[中略 " + omitted + " 字]… " + value.slice(value.length - CLIP_TAIL);
		}
		/**
		* Read annotation rows back out of a fenced block body. Accepts the compact
		* `[n] quote ⇢ comment` form and the older two-line labelled form, so blocks
		* already sitting in history still collapse.
		* @param body - text between the open and close fences.
		* @returns parsed rows; empty when the body carries no row.
		*/
		function parseItems(body) {
			const items = [];
			for (const line of String(body).split("\n")) {
				const trimmed = line.trim();
				if (trimmed === "") continue;
				const head = /^\[(\d+)\]\s*([\s\S]*)$/.exec(trimmed);
				if (head === null) {
					const legacy = /^评论[：:]\s*([\s\S]*)$/.exec(trimmed);
					if (legacy !== null && items.length > 0) items[items.length - 1].comment = legacy[1];
					continue;
				}
				const rest = head[2];
				const legacyHead = /^所选文本[：:]\s*([\s\S]*)$/.exec(rest);
				if (legacyHead !== null) {
					items.push({ n: Number(head[1]), quote: legacyHead[1], comment: "" });
					continue;
				}
				const split = rest.lastIndexOf(" " + ARROW + " ");
				if (split < 0) items.push({ n: Number(head[1]), quote: rest, comment: "" });
				else items.push({ n: Number(head[1]), quote: rest.slice(0, split), comment: rest.slice(split + ARROW.length + 2) });
			}
			return items;
		}
		/**
		* Find the next complete annotation block at or after `from`.
		* @param text - rendered user text.
		* @param from - offset already consumed.
		* @returns matched span plus parsed rows, or undefined.
		*/
		function parseBlock(text, from) {
			const start = text.indexOf(OPEN, from);
			if (start < 0) return undefined;
			const bodyStart = start + OPEN.length;
			const close = text.indexOf(CLOSE, bodyStart);
			if (close < 0) return undefined;
			const items = parseItems(text.slice(bodyStart, close));
			if (items.length === 0) return undefined;
			return { start, end: close + CLOSE.length, items };
		}
		/**
		* Markdown fallback: a quote and its comment written straight into the draft.
		* @param item - one annotation.
		* @returns blockquote text ending with a blank line.
		*/
		function draftQuote(item) {
			const quote = String(item.quote).replace(/\r\n?/g, "\n").split("\n").map((line) => "> " + line).join("\n");
			const comment = oneLine(item.comment);
			return quote + (comment === "" ? "" : "\n> " + ARROW + " " + comment) + "\n\n";
		}
		/** Stable id for one annotation. */
		let idSeq = 0;
		function nextId() {
			idSeq += 1;
			return "q" + Date.now().toString(36) + idSeq.toString(36);
		}
		//#endregion

		//#region annotation store
		/**
		* Per-Session annotation lists. The store owns persistence and listener
		* notification; components read snapshots through `useSyncExternalStore`.
		*/
		const store = {
			sessions: new Map(),
			state(sessionId) {
				let state = this.sessions.get(sessionId);
				if (state === undefined) {
					state = { items: [], listeners: new Set() };
					try {
						const raw = window.localStorage.getItem(STORE_PREFIX + sessionId);
						if (raw) {
							const parsed = JSON.parse(raw);
							if (Array.isArray(parsed)) {
								state.items = parsed.filter((item) => item && typeof item.quote === "string").map((item) => ({
									id: typeof item.id === "string" ? item.id : nextId(),
									quote: item.quote,
									comment: typeof item.comment === "string" ? item.comment : "",
									kind: item.kind === "block" ? "block" : "selection"
								}));
							}
						}
					} catch (_error) {}
					this.sessions.set(sessionId, state);
				}
				return state;
			},
			subscribe(sessionId, listener) {
				const state = this.state(sessionId);
				state.listeners.add(listener);
				return () => {
					state.listeners.delete(listener);
				};
			},
			read(sessionId) {
				return this.state(sessionId).items;
			},
			write(sessionId, items) {
				const state = this.state(sessionId);
				state.items = items;
				try {
					window.localStorage.setItem(STORE_PREFIX + sessionId, JSON.stringify(items));
				} catch (_error) {}
				for (const listener of [...state.listeners]) {
					try {
						listener();
					} catch (_error) {}
				}
			},
			add(sessionId, quote, comment, kind) {
				const item = { id: nextId(), quote, comment, kind: kind === "block" ? "block" : "selection" };
				this.write(sessionId, [...this.read(sessionId), item]);
				return item;
			},
			remove(sessionId, id) {
				this.write(sessionId, this.read(sessionId).filter((item) => item.id !== id));
			},
			update(sessionId, id, comment) {
				this.write(sessionId, this.read(sessionId).map((item) => (item.id === id ? { ...item, comment } : item)));
			},
			clear(sessionId) {
				this.write(sessionId, []);
			}
		};
		/** React binding over the annotation store. */
		function useItems(sessionId) {
			const key = sessionId === undefined ? "none" : sessionId;
			const subscribe = React.useCallback((listener) => store.subscribe(key, listener), [key]);
			const snapshot = React.useCallback(() => store.read(key), [key]);
			return React.useSyncExternalStore(subscribe, snapshot, snapshot);
		}
		/** Live DOM ranges keyed by annotation id; kept out of persistence. */
		const ranges = new Map();
		//#endregion

		//#region DOM helpers
		/** Owning element of any DOM node. */
		function elementOf(node) {
			if (!node) return null;
			if (node.nodeType === 1) return node;
			return node.parentElement || null;
		}
		/** Whether a node sits inside an editable surface. */
		function isInsideEditable(node) {
			const el = elementOf(node);
			return el !== null && el.closest('[contenteditable=""],[contenteditable="true"],input,textarea,select') !== null;
		}
		/**
		* Measure the current selection when it is quotable.
		* @returns text, viewport rect and a cloned range, or null.
		*/
		function selectionInfo() {
			const selection = window.getSelection();
			if (!selection || selection.rangeCount === 0 || selection.isCollapsed) return null;
			const range = selection.getRangeAt(0);
			const text = selection.toString();
			if (!text || text.trim() === "") return null;
			if (isInsideEditable(range.commonAncestorContainer)) return null;
			const host = elementOf(range.commonAncestorContainer);
			if (host && host.closest("[" + UI_ATTR + "]")) return null;
			const rect = range.getBoundingClientRect();
			if (!rect || (rect.width === 0 && rect.height === 0)) return null;
			return {
				text: text.length > MAX_QUOTE_CHARS ? text.slice(0, MAX_QUOTE_CHARS) : text,
				rect: { left: rect.left, right: rect.right, top: rect.top, bottom: rect.bottom },
				range: range.cloneRange()
			};
		}
		/** The composer editor inside the card that owns this control. */
		function composerEditor(node) {
			const card = node && node.closest ? node.closest("[data-composer-card]") : null;
			if (card === null) return null;
			return card.querySelector('[contenteditable="true"]');
		}
		/** Scroll a quoted block into view and flash it. */
		function revealQuote(item) {
			const range = ranges.get(item.id);
			let block = null;
			if (range && range.startContainer && range.startContainer.isConnected) {
				const start = elementOf(range.startContainer);
				block = start && start.closest("p,li,pre,td,blockquote,h1,h2,h3,h4,h5,h6,div");
			}
			if (block === null) block = findBlockByText(item.quote);
			if (block === null) return false;
			try {
				block.scrollIntoView({ block: "center", behavior: "smooth" });
			} catch (_error) {
				block.scrollIntoView();
			}
			block.classList.remove("dsq-mark");
			void block.offsetWidth;
			block.classList.add("dsq-mark");
			window.setTimeout(() => block.classList.remove("dsq-mark"), HIGHLIGHT_MS);
			return true;
		}
		/** Locate a block element containing the quoted text, for ranges lost to re-render. */
		function findBlockByText(quote) {
			const needle = oneLine(quote).slice(0, 40);
			if (needle.length < 4) return null;
			const walker = document.createTreeWalker(document.body, 4, {
				acceptNode: (node) => node.nodeValue && node.nodeValue.indexOf(needle) >= 0 ? 1 : 3
			});
			const hit = walker.nextNode();
			if (hit === null) return null;
			const el = elementOf(hit);
			return el && el.closest("p,li,pre,td,blockquote,h1,h2,h3,h4,h5,h6,div");
		}
		//#endregion

		//#region small icons
		/** Quote glyph. */
		function QuoteIcon(props) {
			const size = props && props.size ? props.size : 14;
			return h("svg", { viewBox: "0 0 16 16", width: size, height: size, "aria-hidden": true, style: { display: "block" } },
				h("path", {
					d: "M6.1 4.2c-1.9 0-3.4 1.5-3.4 3.4 0 1.9 1.4 3.3 3.2 3.3.3 0 .6 0 .9-.1-.3 1.2-1.2 2.1-2.6 2.5l.4 1.3c2.9-.7 4.7-2.9 4.7-5.9 0-2.5-1.3-4.5-3.2-4.5Zm6.9 0c-1.9 0-3.4 1.5-3.4 3.4 0 1.9 1.4 3.3 3.2 3.3.3 0 .6 0 .9-.1-.3 1.2-1.2 2.1-2.6 2.5l.4 1.3c2.9-.7 4.7-2.9 4.7-5.9 0-2.5-1.3-4.5-3.2-4.5Z",
					fill: "currentColor"
				}));
		}
		/** Check glyph for the comment box confirm button. */
		function CheckIcon() {
			return h("svg", { viewBox: "0 0 16 16", width: 14, height: 14, "aria-hidden": true, style: { display: "block" } },
				h("path", { d: "M3 8.5l3.2 3.2L13 5", fill: "none", stroke: "currentColor", strokeWidth: 1.8, strokeLinecap: "round", strokeLinejoin: "round" }));
		}
		/** Pencil glyph for editing one annotation. */
		function PencilIcon() {
			return h("svg", { viewBox: "0 0 16 16", width: 13, height: 13, "aria-hidden": true, style: { display: "block" } },
				h("path", { d: "M11.2 1.8a1.4 1.4 0 0 1 2 0l1 1a1.4 1.4 0 0 1 0 2l-7.7 7.7-3.3.9a.5.5 0 0 1-.6-.6l.9-3.3 7.7-7.7Z", fill: "none", stroke: "currentColor", strokeWidth: 1.3, strokeLinejoin: "round" }));
		}
		/** Trash glyph for deleting one annotation. */
		function TrashIcon() {
			return h("svg", { viewBox: "0 0 16 16", width: 13, height: 13, "aria-hidden": true, style: { display: "block" } },
				h("path", { d: "M2.5 4h11M6 4V2.8c0-.4.3-.8.8-.8h2.4c.5 0 .8.4.8.8V4M4 4l.7 9.2c0 .5.4.8.9.8h4.8c.5 0 .9-.3.9-.8L12 4", fill: "none", stroke: "currentColor", strokeWidth: 1.2, strokeLinecap: "round", strokeLinejoin: "round" }));
		}
		/** Count pill used both in the composer row and in sent messages. */
		function CountPill(props) {
			const count = props.count;
			const label = count + " 条注释";
			if (props.inline) {
				return h("span", { className: "dsq-sent", title: "悬停查看每条注释", onMouseEnter: props.onEnter, onMouseLeave: props.onLeave }, h(QuoteIcon, { size: 12 }), label);
			}
			return h("button", { type: "button", className: "dsq-count", onClick: props.onClick, title: "查看注释列表", [UI_ATTR]: "1" }, h(QuoteIcon, { size: 12 }), label);
		}
		//#endregion

		//#region comment box
		/**
		* Floating multi-line comment box anchored to a selection.
		* Enter inserts a newline; Ctrl/Cmd+Enter or the check button confirms; Escape cancels.
		*/
		function CommentBox(props) {
			const anchor = props.anchor;
			const [text, setText] = React.useState(props.initial || "");
			const areaRef = React.useRef(null);
			React.useEffect(() => {
				const node = areaRef.current;
				if (node) {
					node.focus();
					node.setSelectionRange(node.value.length, node.value.length);
				}
			}, []);
			const confirm = () => props.onConfirm(text);
			const onKeyDown = (event) => {
				if (event.key === "Escape") {
					event.preventDefault();
					event.stopPropagation();
					props.onCancel();
					return;
				}
				if (event.key === "Enter" && (event.ctrlKey || event.metaKey)) {
					event.preventDefault();
					event.stopPropagation();
					confirm();
				}
			};
			const width = 300;
			const rect = anchor.rect;
			let left = rect.left + (rect.right - rect.left) / 2 - width / 2;
			left = Math.min(Math.max(left, 8), Math.max(window.innerWidth - width - 8, 8));
			const below = rect.bottom + 10;
			const preferAbove = rect.top > 220;
			const top = preferAbove ? Math.max(8, rect.top - 170) : Math.min(below, Math.max(window.innerHeight - 190, 8));
			return ReactDOM.createPortal(h("div", {
				className: "dsq-box",
				[UI_ATTR]: "1",
				style: { left: left + "px", top: top + "px" },
				onMouseDown: (event) => event.stopPropagation()
			}, [
				h("div", { key: "quote", className: "dsq-quote", style: { marginBottom: "6px" } }, truncate(anchor.text)),
				h("textarea", {
					key: "area",
					ref: areaRef,
					className: "dsq-textarea",
					placeholder: "添加评论…",
					value: text,
					onChange: (event) => setText(event.target.value),
					onKeyDown
				}),
				h("div", { key: "foot", className: "dsq-boxFoot" }, [
					h("span", { key: "hint", className: "dsq-hint" }, "Ctrl/⌘+Enter 确认"),
					h("div", { key: "acts", style: { display: "flex", alignItems: "center", gap: "6px" } }, [
						h("button", {
							key: "cancel",
							type: "button",
							className: "dsq-count",
							title: "放弃这条评论（Esc）",
							onClick: (event) => {
								event.preventDefault();
								props.onCancel();
							}
						}, "取消"),
						h("button", { key: "ok", type: "button", className: "dsq-confirm", title: "确认", onClick: confirm }, h(CheckIcon))
					])
				])
			]), document.body);
		}
		//#endregion

		//#region composer layer
		/**
		* Composer-side annotation layer: selection sampling, numbered badges, the
		* chip row above the input, the detail panel, and send-time injection.
		* @param props - standard session props (`sessionId`, `inputActions`).
		*/
		function QuoteLayer(props) {
			const sessionId = props.sessionId;
			const inputActions = props.inputActions;
			const items = useItems(sessionId);
			const [mode, setMode] = React.useState(readMode);
			const [clipping, setClipping] = React.useState(readTrunc);
			const [selection, setSelection] = React.useState(null);
			const [editor, setEditor] = React.useState(null);
			const [menuOpen, setMenuOpen] = React.useState(false);
			const [editing, setEditing] = React.useState(null);
			const [hoverBlock, setHoverBlock] = React.useState(null);
			const [toast, setToast] = React.useState("");
			const [, setTick] = React.useState(0);
			const toastTimer = React.useRef(0);
			const rowRef = React.useRef(null);
			const [chipsExpanded, setChipsExpanded] = React.useState(false);
			const lastSel = React.useRef("");
			const flash = React.useCallback((message) => {
				setToast(message);
				window.clearTimeout(toastTimer.current);
				toastTimer.current = window.setTimeout(() => setToast(""), 1600);
			}, []);
			React.useEffect(() => () => window.clearTimeout(toastTimer.current), []);
			// Selection sampling: show the floating comment button for quotable text.
			React.useEffect(() => {
				let frame = 0;
				const sample = () => {
					frame = 0;
					const info = selectionInfo();
					const key = info === null ? "" : truncate(info.text) + "@" + Math.round(info.rect.top);
					if (key === lastSel.current) return;
					lastSel.current = key;
					setSelection(info);
				};
				const schedule = () => {
					if (frame === 0) frame = window.requestAnimationFrame(sample);
				};
				const onUp = (event) => {
					const el = elementOf(event.target);
					if (el && el.closest("[" + UI_ATTR + "]")) return;
					schedule();
				};
				document.addEventListener("selectionchange", schedule);
				document.addEventListener("mouseup", onUp, true);
				document.addEventListener("keyup", schedule, true);
				return () => {
					document.removeEventListener("selectionchange", schedule);
					document.removeEventListener("mouseup", onUp, true);
					document.removeEventListener("keyup", schedule, true);
					if (frame !== 0) window.cancelAnimationFrame(frame);
				};
			}, []);
			// Badge repositioning follows scrolling and late layout (streaming, folding).
			React.useEffect(() => {
				if (items.length === 0) return undefined;
				const bump = () => setTick((value) => (value + 1) % 100000);
				const timer = window.setInterval(bump, 600);
				window.addEventListener("scroll", bump, true);
				window.addEventListener("resize", bump);
				return () => {
					window.clearInterval(timer);
					window.removeEventListener("scroll", bump, true);
					window.removeEventListener("resize", bump);
				};
			}, [items.length]);
			// Hovering a chat row offers the whole-message entry; a live text selection
			// takes precedence and hides it.
			React.useEffect(() => {
				let frame = 0;
				let current = null;
				const apply = (target) => {
					frame = 0;
					if (target && target.closest && target.closest("[" + UI_ATTR + "]")) return;
					const el = target && target.closest ? target.closest("[data-chat-flow-key]") : null;
					if (el === current) return;
					current = el;
					if (el === null) {
						setHoverBlock(null);
						return;
					}
					const selection = window.getSelection();
					if (selection && !selection.isCollapsed) {
						setHoverBlock(null);
						return;
					}
					setHoverBlock(el);
				};
				const onMove = (event) => {
					const target = event.target;
					if (frame !== 0) return;
					frame = window.requestAnimationFrame(() => apply(target));
				};
				const onLeave = () => {
					current = null;
					setHoverBlock(null);
				};
				document.addEventListener("mousemove", onMove, true);
				document.addEventListener("mouseleave", onLeave, true);
				return () => {
					document.removeEventListener("mousemove", onMove, true);
					document.removeEventListener("mouseleave", onLeave, true);
					if (frame !== 0) window.cancelAnimationFrame(frame);
				};
			}, []);
			const draftText = React.useCallback(() => {
				const node = composerEditor(rowRef.current);
				return node ? node.innerText || "" : "";
			}, []);
			const addAnnotation = React.useCallback((quoteText, range, text, kind) => {
				if (sessionId === undefined || inputActions === undefined) return;
				if (mode === "draft") {
					if (!inputActions.insertText(draftQuote({ quote: quoteText, comment: text }), inputActions.captureInsertion())) {
						flash("输入框暂时不可编辑");
						return;
					}
					flash("已写入草稿（文本模式）");
					return;
				}
				const item = store.add(sessionId, quoteText, text, kind);
				if (range) ranges.set(item.id, range);
				flash("已添加第 " + store.read(sessionId).length + " 条注释");
			}, [flash, inputActions, mode, sessionId]);
			const confirmNew = React.useCallback((text) => {
				if (selection === null) return;
				lastSel.current = "";
				addAnnotation(selection.text, selection.range, text, "selection");
				setSelection(null);
				const sel = window.getSelection();
				if (sel) sel.removeAllRanges();
			}, [addAnnotation, selection]);
			const startBlockComment = React.useCallback((el) => {
				const quote = (el.innerText || "").replace(/\r\n?/g, "\n").replace(/\n{3,}/g, "\n\n").trim();
				if (quote.length < 2) {
					flash("这一条没有可引用的文字");
					return;
				}
				const capped = quote.length > MAX_QUOTE_CHARS ? quote.slice(0, MAX_QUOTE_CHARS) : quote;
				let range = null;
				try {
					range = document.createRange();
					range.selectNodeContents(el);
				} catch (_error) {
					range = null;
				}
				const rect = el.getBoundingClientRect();
				lastSel.current = "";
				setHoverBlock(null);
				setEditor({
					text: capped,
					rect: { left: rect.left, right: rect.right, top: rect.top, bottom: rect.bottom },
					initial: "",
					onConfirm: (text) => addAnnotation(capped, range, text, "block"),
					onCancel: () => setEditor(null)
				});
			}, [addAnnotation, flash]);
			const sendNow = React.useCallback(() => {
				if (sessionId === undefined || inputActions === undefined) return false;
				const current = store.read(sessionId);
				if (current.length === 0) return false;
				const payload = formatPayload(current, { truncate: clipping });
				const draft = draftText();
				const prefix = draft.trim() === "" ? "" : draft.endsWith("\n") ? "\n" : "\n\n";
				if (!inputActions.insertText(prefix + payload, inputActions.captureInsertion())) {
					flash("输入框暂时不可编辑，注释已保留");
					return false;
				}
				store.clear(sessionId);
				ranges.clear();
				setMenuOpen(false);
				setEditing(null);
				inputActions.submit();
				return true;
			}, [draftText, flash, inputActions, sessionId, clipping]);
			// Send interception: only while annotations are pending, and only for the
			// composer's own send gesture (Enter or the primary send button).
			React.useEffect(() => {
				if (mode !== "inject" || items.length === 0) return undefined;
				const onKeyDown = (event) => {
					if (event.key !== "Enter" || event.shiftKey || event.ctrlKey || event.metaKey || event.altKey || event.isComposing) return;
					const target = elementOf(event.target);
					if (target === null || target.closest("[data-composer-card]") === null) return;
					if (target.closest("[" + UI_ATTR + "]") !== null) return;
					if (sendNow()) {
						event.preventDefault();
						event.stopPropagation();
					}
				};
				const onClick = (event) => {
					const target = elementOf(event.target);
					if (target === null) return;
					const button = target.closest("button");
					if (button === null || button.closest("[data-composer-card]") === null) return;
					const label = button.getAttribute("aria-label") || "";
					if (!/发送|send/i.test(label)) return;
					if (sendNow()) {
						event.preventDefault();
						event.stopPropagation();
					}
				};
				document.addEventListener("keydown", onKeyDown, true);
				document.addEventListener("click", onClick, true);
				return () => {
					document.removeEventListener("keydown", onKeyDown, true);
					document.removeEventListener("click", onClick, true);
				};
			}, [items.length, mode, sendNow]);
			// While the chip row is visible the composer reserves a top band for it.
			// The band follows the row's measured height (capped by the row's max-height),
			// so a long chip list scrolls inside the band instead of covering the input.
			React.useEffect(() => {
				const row = rowRef.current;
				const card = row === null ? null : row.closest("[data-composer-card]");
				if (row === null || card === null) return undefined;
				const sync = () => {
					card.style.setProperty("--dsq-row-h", Math.ceil(row.getBoundingClientRect().height) + 14 + "px");
				};
				card.classList.add("dsq-chips");
				sync();
				const observer = new ResizeObserver(sync);
				observer.observe(row);
				return () => {
					observer.disconnect();
					card.classList.remove("dsq-chips");
					card.style.removeProperty("--dsq-row-h");
				};
			}, [items.length, chipsExpanded]);
			// Outside pointer-down closes the chip menu and the per-annotation editor.
			React.useEffect(() => {
				if (editing === null && !menuOpen) return undefined;
				const onDown = (event) => {
					const el = elementOf(event.target);
					if (el !== null && el.closest("[" + UI_ATTR + "]") !== null) return;
					setEditing(null);
					setMenuOpen(false);
				};
				document.addEventListener("mousedown", onDown, true);
				return () => document.removeEventListener("mousedown", onDown, true);
			}, [editing, menuOpen]);
			if (sessionId === undefined || inputActions === undefined) return null;
			const count = items.length;
			const COLLAPSE_AT = 4;
			const collapsed = !chipsExpanded && count > COLLAPSE_AT;
			const visible = collapsed ? items.slice(0, COLLAPSE_AT) : items;
			const hidden = count - visible.length;
			const chips = visible.map((item, index) => h("div", {
				key: item.id,
				className: "dsq-chip",
				[UI_ATTR]: "1",
				title: item.comment === "" ? item.quote : item.quote + "\n\n评论：" + item.comment,
				onClick: (event) => {
					const rect = event.currentTarget.getBoundingClientRect();
					setEditing({
						id: item.id,
						anchor: { left: rect.left, right: rect.right, top: rect.top, bottom: rect.bottom }
					});
				}
			}, [
				h("span", { key: "n", className: "dsq-num", style: { width: "16px", height: "16px", fontSize: "10px" } }, String(index + 1)),
				h("span", { key: "t", className: "dsq-chipText" }, truncate(item.quote)),
				h("button", {
					key: "x",
					type: "button",
					className: "dsq-chipClose",
					title: "删除这条注释",
					onClick: (event) => {
						event.stopPropagation();
						store.remove(sessionId, item.id);
						ranges.delete(item.id);
					}
				}, "×")
			]));
			const showRow = count > 0 || mode !== "inject";
			const row = showRow ? h("div", { className: "dsq-row", ref: rowRef, [UI_ATTR]: "1" }, [
				...chips,
				count > 0 && collapsed ? h("button", {
					key: "expand",
					type: "button",
					className: "dsq-chip",
					title: "展开全部注释",
					onClick: () => setChipsExpanded(true)
				}, "+" + hidden + " 条") : null,
				count > 0 && chipsExpanded && count > COLLAPSE_AT ? h("button", {
					key: "collapse",
					type: "button",
					className: "dsq-chip",
					title: "收起注释列表",
					onClick: () => setChipsExpanded(false)
				}, "收起") : null,
				count > 0 && mode === "inject" ? h("button", {
					key: "send",
					type: "button",
					className: "dsq-send",
					title: "把正文和注释一起发出",
					onClick: sendNow
				}, "随消息发送") : null,
				count > 0 ? h("button", {
					key: "more",
					type: "button",
					className: "dsq-chip",
					title: "更多注释操作",
					"aria-label": "更多注释操作",
					style: { padding: "0 9px" },
					onClick: () => setMenuOpen((value) => !value)
				}, "⋯") : null,
				menuOpen ? h("div", { key: "menu", className: "dsq-menu", [UI_ATTR]: "1" }, [
					h("button", {
						key: "mode",
						type: "button",
						className: "dsq-menuItem",
						onClick: () => {
							const next = mode === "inject" ? "draft" : "inject";
							writeMode(next);
							setMode(next);
							setMenuOpen(false);
						}
					}, mode === "inject" ? "发送方式：发送时注入" : "发送方式：写入草稿（关闭注入）"),
					h("button", {
						key: "trunc",
						type: "button",
						className: "dsq-menuItem",
						onClick: () => {
							const next = !clipping;
							writeTrunc(next);
							setClipping(next);
						}
					}, clipping ? "引用截断：开（长引用保留头尾）" : "引用截断：关（发送全文）"),
					h("button", {
						key: "clear",
						type: "button",
						className: "dsq-menuItem",
						onClick: () => {
							store.clear(sessionId);
							ranges.clear();
							setMenuOpen(false);
							setEditing(null);
						}
					}, "清空全部注释")
				]) : null
			]) : null;
			const badges = ReactDOM.createPortal(items.map((item, index) => {
				const range = ranges.get(item.id);
				if (!range || !range.startContainer || !range.startContainer.isConnected) return null;
				let rect;
				try {
					rect = range.getBoundingClientRect();
				} catch (_error) {
					return null;
				}
				if (!rect || (rect.width === 0 && rect.height === 0)) return null;
				const top = Math.min(Math.max(rect.top - 10, 4), window.innerHeight - 24);
				const left = Math.min(Math.max(rect.left - 12, 4), window.innerWidth - 28);
				return h("button", {
					key: item.id,
					type: "button",
					className: "dsq-badge",
					[UI_ATTR]: "1",
					style: { top: top + "px", left: left + "px" },
					title: "编辑这条注释",
					onClick: (event) => {
						const box = event.currentTarget.getBoundingClientRect();
						setEditing({
							id: item.id,
							anchor: { left: box.left, right: box.right, top: box.top, bottom: box.bottom }
						});
					}
				}, String(index + 1));
			}), document.body);
			const floating = selection !== null ? ReactDOM.createPortal(h("button", {
				type: "button",
				className: "dsq-send",
				[UI_ATTR]: "1",
				style: (() => {
					const width = 64;
					const left = Math.min(Math.max(selection.rect.left + (selection.rect.right - selection.rect.left) / 2 - width / 2, 8), Math.max(window.innerWidth - width - 8, 8));
					let top = selection.rect.top - 34;
					if (top < 8) top = Math.min(selection.rect.bottom + 8, Math.max(window.innerHeight - 36, 8));
					return { position: "fixed", zIndex: 90, left: left + "px", top: top + "px", marginLeft: "0" };
				})(),
				onMouseDown: (event) => {
					event.preventDefault();
					event.stopPropagation();
				},
				onClick: (event) => {
					event.preventDefault();
					event.stopPropagation();
					setEditor({
						text: selection.text,
						rect: selection.rect,
						initial: "",
						onConfirm: (text) => confirmNew(text),
						onCancel: () => {
							lastSel.current = "";
							setEditor(null);
							setSelection(null);
						}
					});
					setSelection(null);
				}
			}, "添加评论"), document.body) : null;
			const blockButton = hoverBlock !== null && selection === null && editor === null ? ReactDOM.createPortal((() => {
				let rect;
				try {
					rect = hoverBlock.getBoundingClientRect();
				} catch (_error) {
					return null;
				}
				if (!rect || rect.height === 0) return null;
				const width = 88;
				const left = Math.min(Math.max(rect.right - width - 12, 8), Math.max(window.innerWidth - width - 8, 8));
				const top = Math.min(Math.max(rect.bottom - 34, 8), Math.max(window.innerHeight - 40, 8));
				return h("button", {
					type: "button",
					className: "dsq-chip",
					[UI_ATTR]: "1",
					style: { position: "fixed", zIndex: 89, left: left + "px", top: top + "px", height: "26px" },
					title: "把整条消息作为注释引用",
					onMouseDown: (event) => {
						event.preventDefault();
					},
					onClick: (event) => {
						event.preventDefault();
						event.stopPropagation();
						startBlockComment(hoverBlock);
					}
				}, h(QuoteIcon, { size: 12 }), "注释整条");
			})(), document.body) : null;
			const notice = toast === "" ? null : ReactDOM.createPortal(h("div", { className: "dsq-toast", [UI_ATTR]: "1" }, toast), document.body);
			const box = editor === null ? null : h(CommentBox, {
				anchor: editor,
				initial: editor.initial,
				onConfirm: (text) => {
					editor.onConfirm(text);
					setEditor(null);
				},
				onCancel: () => {
					editor.onCancel();
					setEditor(null);
					lastSel.current = "";
				}
			});
			const editingItem = editing === null ? null : items.find((item) => item.id === editing.id) || null;
			const editorPop = editing !== null && editingItem !== null ? h(AnnotationEditor, {
				item: editingItem,
				index: items.indexOf(editingItem),
				anchor: editing.anchor,
				onSave: (text) => {
					const position = items.indexOf(editingItem) + 1;
					store.update(sessionId, editingItem.id, text);
					setEditing(null);
					flash("已保存第 " + position + " 条注释");
				},
				onDelete: () => {
					store.remove(sessionId, editingItem.id);
					ranges.delete(editingItem.id);
					setEditing(null);
				},
				onReveal: () => {
					if (!revealQuote(editingItem)) flash("找不到原文，可能已折叠或滚出视图");
				},
				onClose: () => setEditing(null)
			}) : null;
			return h(React.Fragment, null, row, floating, blockButton, badges, editorPop, box, notice);
		}
		/**
		* Popover editor for one pending annotation: read its quote, then edit or
		* delete the comment without leaving the conversation.
		* @param props - item, position anchor and action callbacks.
		*/
		function AnnotationEditor(props) {
			const item = props.item;
			const [text, setText] = React.useState(item.comment || "");
			const areaRef = React.useRef(null);
			React.useEffect(() => {
				setText(item.comment || "");
			}, [item.id, item.comment]);
			const index = props.index || 0;
			const save = () => props.onSave(text);
			const onKeyDown = (event) => {
				if (event.key === "Escape") {
					event.preventDefault();
					event.stopPropagation();
					props.onClose();
					return;
				}
				if (event.key === "Enter" && (event.ctrlKey || event.metaKey)) {
					event.preventDefault();
					event.stopPropagation();
					save();
				}
			};
			const width = 320;
			const anchor = props.anchor;
			const left = Math.min(Math.max(anchor.right - width, 8), Math.max(window.innerWidth - width - 8, 8));
			const guess = 250;
			let top = anchor.bottom + 8;
			if (top + guess > window.innerHeight - 8) top = Math.max(8, anchor.top - guess - 8);
			return ReactDOM.createPortal(h("div", {
				className: "dsq-box",
				[UI_ATTR]: "1",
				style: { left: left + "px", top: top + "px", width: width + "px" },
				onMouseDown: (event) => event.stopPropagation()
			}, [
				h("div", { key: "head", style: { display: "flex", alignItems: "center", gap: "6px", marginBottom: "6px" } }, [
					h("span", { key: "n", className: "dsq-num" }, String(index + 1)),
					h("span", { key: "t", style: { flex: "1", fontSize: "12px", color: "var(--dsw-alias-label-secondary,#666)" } }, "第 " + (index + 1) + " 条注释"),
					h("button", { key: "x", type: "button", className: "dsq-icon", title: "关闭", onClick: props.onClose }, "×")
				]),
				h("span", { key: "l1", className: "dsq-label" }, "所选文本"),
				h("div", { key: "q", className: "dsq-quote", style: { maxHeight: "84px", overflowY: "auto", margin: "2px 0 6px" } }, item.quote),
				h("span", { key: "l2", className: "dsq-label" }, "用户评论"),
				h("textarea", {
					key: "a",
					ref: areaRef,
					className: "dsq-textarea",
					placeholder: "写点评论…",
					value: text,
					onChange: (event) => setText(event.target.value),
					onKeyDown
				}),
				h("div", { key: "f", style: { display: "flex", alignItems: "center", gap: "6px", marginTop: "6px" } }, [
					h("button", { key: "r", type: "button", className: "dsq-count", onClick: props.onReveal }, "回到原文"),
					h("button", { key: "d", type: "button", className: "dsq-count", onClick: props.onDelete }, "删除"),
					h("span", { key: "s", style: { flex: "1" } }),
					h("button", { key: "c", type: "button", className: "dsq-count", onClick: props.onClose }, "取消"),
					h("button", { key: "ok", type: "button", className: "dsq-confirm", style: { width: "26px", height: "26px" }, title: "保存", onClick: save }, h(CheckIcon))
				])
			]), document.body);
		}
		//#endregion

		//#region sent annotation card
		/**
		* Collapsed rendering of a sent annotation block inside a user message.
		* @param props - node payload with the parsed rows.
		*/
		function AnnotationCard(props) {
			const items = props.node && props.node.data && Array.isArray(props.node.data.items) ? props.node.data.items : [];
			const [open, setOpen] = React.useState(false);
			const [pos, setPos] = React.useState(null);
			const ref = React.useRef(null);
			const closeTimer = React.useRef(0);
			React.useEffect(() => () => window.clearTimeout(closeTimer.current), []);
			if (items.length === 0) return null;
			const show = () => {
				window.clearTimeout(closeTimer.current);
				const node = ref.current;
				if (!node) return;
				const rect = node.getBoundingClientRect();
				const width = 360;
				const left = Math.min(Math.max(rect.left, 8), Math.max(window.innerWidth - width - 8, 8));
				const top = rect.bottom + 8 > window.innerHeight - 200 ? Math.max(8, rect.top - 220) : rect.bottom + 8;
				setPos({ left, top });
				setOpen(true);
			};
			const hideSoon = () => {
				window.clearTimeout(closeTimer.current);
				closeTimer.current = window.setTimeout(() => setOpen(false), 180);
			};
			const pop = open && pos !== null ? ReactDOM.createPortal(h("div", {
				className: "dsq-pop",
				[UI_ATTR]: "1",
				style: { left: pos.left + "px", top: pos.top + "px" },
				onMouseEnter: show,
				onMouseLeave: hideSoon
			}, items.map((item, index) => h("div", { key: String(index), className: "dsq-item", [UI_ATTR]: "1" }, [
				h("span", { key: "n", className: "dsq-num" }, String(item.n || index + 1)),
				h("div", { key: "b", className: "dsq-body" }, [
					h("span", { key: "l1", className: "dsq-label" }, "所选文本"),
					h("span", { key: "q", className: "dsq-quote" }, item.quote),
					h("span", { key: "l2", className: "dsq-label" }, "用户评论"),
					h("span", { key: "c", className: "dsq-comment" }, item.comment === "" ? "（无评论）" : item.comment)
				])
			]))), document.body) : null;
			return h(React.Fragment, null, h("span", {
				ref,
				className: "dsq-sent",
				[UI_ATTR]: "1",
				onMouseEnter: show,
				onMouseLeave: hideSoon,
				onClick: show
			}, h(QuoteIcon, { size: 12 }), items.length + " 条注释"), pop);
		}
		//#endregion

		//#region mode
		/** Read the delivery mode; defaults to send-time injection. */
		function readMode() {
			try {
				return window.localStorage.getItem(MODE_KEY) === "draft" ? "draft" : "inject";
			} catch (_error) {
				return "inject";
			}
		}
		/** Persist the delivery mode. */
		function writeMode(mode) {
			try {
				window.localStorage.setItem(MODE_KEY, mode);
			} catch (_error) {}
		}
		/** Whether long quotes are clipped in the payload; on unless the user turned it off. */
		function readTrunc() {
			try {
				return window.localStorage.getItem(TRUNC_KEY) !== "off";
			} catch (_error) {
				return true;
			}
		}
		/** Persist the quote-clipping preference. */
		function writeTrunc(value) {
			try {
				window.localStorage.setItem(TRUNC_KEY, value ? "on" : "off");
			} catch (_error) {}
		}
		//#endregion

		//#region registration
		/** Text rule that turns a sent annotation fence into one inline card. */
		const annotationRule = {
			id: "annotation",
			order: 20,
			match(text, from) {
				const block = parseBlock(text, from);
				if (block === undefined) return undefined;
				return { id: "annotation", start: block.start, end: block.end, data: { items: block.items } };
			}
		};
		/** Services the browser half needs before registering. */
		const inject = ["slots", "uiConversation"];
		/**
		* Register the annotation layer, the sent card renderer and the stylesheet.
		* @param ctx - client scope providing `slots` and `uiConversation`.
		*/
		function registerUi(ctx) {
			const style = document.createElement("style");
			style.setAttribute(STYLE_ATTR, "1");
			style.textContent = CSS;
			document.head.appendChild(style);
			ctx.effect(() => () => {
				style.remove();
			});
			ctx.uiConversation.userText.register(annotationRule);
			ctx.slots.inject("conversation.input.overlay", () => ctx.slots.register({
				name: "conversation.input.overlay",
				id: "quote"
			}, QuoteLayer));
			ctx.slots.inject("conversation.user.text.node", () => ctx.slots.register({
				name: "conversation.user.text.node",
				key: "annotation",
				priority: 100
			}, AnnotationCard));
		}
		/**
		* Activate the quote/annotation contribution.
		* @param ctx - client runtime.
		* @returns disposer of the injected scope.
		*/
		function apply(ctx) {
			const scope = ctx.inject(inject, registerUi);
			return () => {
				if (scope && typeof scope.dispose === "function") scope.dispose();
			};
		}
		exports.apply = apply;
		exports.inject = inject;
		/** Pure helpers exported for the node smoke test; the Host never imports them. */
		exports.__test = { formatPayload, parseItems, parseBlock, oneLine, truncate, draftQuote, annotationRule, clipQuote };
		return module.exports;
	}
});
