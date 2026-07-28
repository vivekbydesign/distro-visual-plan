import React, { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { createRoot } from "react-dom/client";
import {
  Check,
  Clipboard,
  ExternalLink,
  Maximize2,
  Menu,
  MessageCircle,
  Minimize2,
  Minus,
  Plus,
  RotateCcw,
  Send,
  TriangleAlert,
  Trash2,
  X,
} from "lucide-react";
import "./styles.css";

const cn = (...values) => values.filter(Boolean).join(" ");
const groupedSectionId = (id) => ({
  evidence: "problem",
  architecture: "technical",
  files: "technical",
  steps: "technical",
  evals: "evaluation",
  verification: "evaluation",
  questions: "risks",
}[id] || id);

function captureRegionContext(root, bounds) {
  if (!root) return "";
  const intersects = (rect) => (
    rect.width > 0
    && rect.height > 0
    && rect.right >= bounds.left
    && rect.left <= bounds.left + bounds.width
    && rect.bottom >= bounds.top
    && rect.top <= bounds.top + bounds.height
  );
  const meaningful = root.querySelectorAll(
    "h1,h2,h3,h4,h5,h6,p,li,dt,dd,th,td,button,label,input,textarea,select,[aria-label]",
  );
  const snippets = [];
  meaningful.forEach((element) => {
    if (!intersects(element.getBoundingClientRect())) return;
    const label = element.getAttribute("aria-label") || "";
    const value = "value" in element ? element.value : "";
    const placeholder = element.getAttribute("placeholder") || "";
    const text = element.textContent?.replace(/\s+/g, " ").trim() || "";
    const snippet = [label, value, placeholder, text]
      .filter(Boolean)
      .filter((item, index, items) => items.indexOf(item) === index)
      .join(": ");
    if (snippet && !snippets.some((item) => item === snippet)) snippets.push(snippet);
  });
  return snippets.join(" | ").slice(0, 2000);
}

function Button({ className, variant = "default", size = "default", ...props }) {
  return (
    <button
      className={cn(
        "inline-flex items-center justify-center gap-2 rounded-lg font-semibold transition-colors disabled:pointer-events-none disabled:opacity-50",
        variant === "default" && "bg-zinc-900 text-white hover:bg-zinc-700",
        variant === "outline" && "border border-zinc-200 bg-white text-zinc-800 hover:bg-zinc-50",
        variant === "ghost" && "text-zinc-700 hover:bg-zinc-100",
        size === "default" && "h-10 px-4 text-sm",
        size === "icon" && "size-10",
        size === "sm" && "h-8 px-3 text-xs",
        className,
      )}
      {...props}
    />
  );
}

function Card({ className, ...props }) {
  return <div data-comment-target className={cn("rounded-2xl border border-zinc-200 bg-white shadow-sm", className)} {...props} />;
}

function Badge({ children, tone = "neutral" }) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full px-2.5 py-1 text-[11px] font-bold",
        tone === "customer"
          ? "bg-sky-50 text-sky-700 ring-1 ring-sky-200"
          : tone === "blue"
            ? "bg-zinc-900 text-white"
            : "bg-zinc-100 text-zinc-600",
      )}
    >
      {children}
    </span>
  );
}

function Section({ id, title, intro, children, className }) {
  return (
    <section id={id} data-comment-section={id} className={cn("relative scroll-mt-24 border-t border-zinc-200 py-10", className)}>
      <div className="mb-5" data-comment-target>
        <h2 className="text-2xl font-bold tracking-tight text-zinc-950">{title}</h2>
        {intro && <p className="mt-2 max-w-3xl text-sm leading-6 text-zinc-500">{intro}</p>}
      </div>
      {children}
    </section>
  );
}

function ExtensionBlock({ block }) {
  if (block.type === "prose") {
    return <div className="max-w-4xl">{block.heading && <h3 className="font-bold">{block.heading}</h3>}<p className="mt-2 whitespace-pre-wrap leading-7 text-zinc-600">{block.body}</p></div>;
  }
  if (block.type === "metrics") {
    return <div className="grid gap-3 md:grid-cols-3">{(block.items || []).map((item) => <Card key={item.label} className="p-5"><p className="text-3xl font-black tracking-tight text-zinc-950">{item.value}</p><h3 className="mt-3 font-bold text-zinc-900">{item.label}</h3><p className="mt-2 text-sm leading-6 text-zinc-500">{item.note}</p></Card>)}</div>;
  }
  if (block.type === "cards") {
    return <div className="grid gap-3 md:grid-cols-2">{(block.items || []).map((item) => <Card key={item.title} className="p-5">{item.badge && <Badge>{item.badge}</Badge>}<h3 className={cn("font-bold", item.badge && "mt-3")}>{item.title}</h3><p className="mt-2 text-sm leading-6 text-zinc-500">{item.body}</p></Card>)}</div>;
  }
  if (block.type === "checklist") {
    return <Card className="p-5"><List items={block.items} icon={<Check className="size-3 text-emerald-600" />} /></Card>;
  }
  if (block.type === "table") {
    return <Card className="overflow-hidden"><div className="overflow-x-auto"><table className="w-full text-left text-sm"><thead className="bg-zinc-50 text-[11px] uppercase tracking-wider text-zinc-400"><tr>{(block.columns || []).map((column) => <th className="p-4" key={column}>{column}</th>)}</tr></thead><tbody>{(block.rows || []).map((row, rowIndex) => <tr className="border-t border-zinc-100" key={rowIndex}>{row.map((cell, cellIndex) => <td className="p-4 text-zinc-600" key={cellIndex}>{cell}</td>)}</tr>)}</tbody></table></div></Card>;
  }
  if (block.type === "ui") {
    const policy = block.interactive
      ? "default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; img-src data:;"
      : "default-src 'none'; style-src 'unsafe-inline'; img-src data:;";
    const source = `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><meta http-equiv="Content-Security-Policy" content="${policy}"><style>html,body{margin:0;min-height:100%;font-family:Inter,system-ui,sans-serif;color:#18181b;background:#fff}*{box-sizing:border-box}${block.css || ""}</style></head><body>${block.html || ""}</body></html>`;
    return <iframe title={block.title || "Extension UI"} className="w-full rounded-2xl border border-zinc-200 bg-white shadow-sm" style={{ height: Math.max(240, Math.min(900, Number(block.height) || 480)) }} sandbox={block.interactive ? "allow-scripts" : ""} srcDoc={source} />;
  }
  return null;
}

function ExtensionSections({ extensions, placement }) {
  return (extensions || [])
    .filter((extension) => (extension.placement || "end") === placement)
    .map((extension) => (
      <Section id={`extension-${extension.id}`} title={extension.title} key={extension.id}>
        <div className="space-y-4">{(extension.blocks || []).map((block, index) => <ExtensionBlock block={block} key={`${extension.id}-${index}`} />)}</div>
      </Section>
    ));
}

function ExtensionBlocks({ extensions, placements }) {
  const allowed = new Set(placements);
  return (extensions || [])
    .filter((extension) => allowed.has(extension.placement || "end"))
    .map((extension) => (
      <div className="mt-6 border-t border-zinc-200 pt-6" data-comment-target key={extension.id}>
        <h3 className="mb-4 text-lg font-bold">{extension.title}</h3>
        <div className="space-y-4">{(extension.blocks || []).map((block, index) => <ExtensionBlock block={block} key={`${extension.id}-${index}`} />)}</div>
      </div>
    ));
}

function CommandBar({ comments, commentMode, onCommentMode, onSend }) {
  return (
    <div className="fixed right-5 top-4 z-50 flex w-[360px] max-w-[calc(100vw-40px)] items-center gap-1.5 rounded-xl border border-zinc-200 bg-white/95 p-2 shadow-xl backdrop-blur lg:right-8">
        <Button
          variant={commentMode ? "outline" : "ghost"}
          size="icon"
          title="Add comments"
          className={cn(
            commentMode
              ? "border-zinc-300 bg-zinc-200 text-zinc-700 hover:bg-zinc-300"
              : "border border-zinc-200 bg-zinc-50 text-zinc-600 hover:bg-zinc-100",
          )}
          onClick={onCommentMode}
        >
          <MessageCircle className="size-4" />
        </Button>
        <Button className="flex-1" onClick={onSend}>
          <Clipboard className="size-4" />
          <span className="hidden sm:inline">Copy comments for agent</span>
          <span className="rounded-full bg-white/20 px-1.5 text-[11px]">{comments.length}</span>
        </Button>
    </div>
  );
}

function Navigation({ sections, active, open, setOpen }) {
  return (
    <>
      <Button
        variant="outline"
        size="icon"
        className="fixed left-4 top-4 z-50 lg:hidden"
        onClick={() => setOpen(true)}
      >
        <Menu className="size-4" />
      </Button>
      <aside
        className={cn(
          "fixed inset-y-0 left-0 z-40 w-64 border-r border-zinc-200 bg-white p-4 pt-20 transition-transform lg:inset-y-auto lg:sticky lg:top-20 lg:z-10 lg:h-fit lg:max-h-none lg:w-auto lg:self-start lg:translate-x-0 lg:rounded-2xl lg:border lg:p-2.5 lg:shadow-sm",
          open ? "translate-x-0" : "-translate-x-full",
        )}
      >
        <div className="mb-2.5 flex items-center justify-between px-1 lg:block">
          <div>
            <p className="text-[11px] font-black uppercase tracking-[0.16em] text-zinc-400">Distro</p>
            <h3 className="text-sm font-bold text-zinc-900">Visual plan</h3>
          </div>
          <Button variant="ghost" size="icon" className="lg:hidden" onClick={() => setOpen(false)}>
            <X className="size-4" />
          </Button>
        </div>
        <nav className="space-y-1">
          {sections.map((section) => (
            <a
              key={section.id}
              href={`#${section.id}`}
              onClick={() => setOpen(false)}
              className={cn(
                "flex min-h-9 items-center justify-between rounded-lg p-2 text-left text-xs font-semibold leading-4 transition-colors",
                active === section.id ? "bg-zinc-900 text-white" : "text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900",
              )}
            >
              {section.title}
              {active === section.id && <span className="size-1.5 rounded-full bg-zinc-400" />}
            </a>
          ))}
        </nav>
      </aside>
      {open && <button className="fixed inset-0 z-30 bg-black/20 lg:hidden" onClick={() => setOpen(false)} />}
    </>
  );
}

function surfaceDimensions(surface) {
  if (surface === "mobile") return { width: 250, height: 430 };
  if (surface === "tablet") return { width: 420, height: 350 };
  return { width: 640, height: 360 };
}

function buildScreenLayout(screens) {
  const gap = 190;
  let x = 80;
  const y = 155;
  const layouts = screens.map((screen) => {
    const dimensions = surfaceDimensions(screen.surface);
    const layout = { x, y, ...dimensions };
    x += dimensions.width + gap;
    return layout;
  });
  return {
    layouts,
    width: Math.max(2200, x + 180),
    height: 1000,
  };
}

function MockFeatures({ elements, surface }) {
  const visible = (elements || []).slice(0, surface === "mobile" ? 4 : 6);
  return (
    <div className="mock-feature-grid">
      {visible.map((item, index) => (
        <div className={cn("mock-feature-card", index === 0 && "is-primary")} key={item}>
          <span className="mock-feature-index">{index + 1}</span>
          <div className="min-w-0">
            <strong>{item}</strong>
            <small>{index === 0 ? "Primary workspace control" : "Supporting evidence or action"}</small>
          </div>
        </div>
      ))}
    </div>
  );
}

function MiniMetric({ label, value, tone = "neutral" }) {
  return (
    <div className={cn("product-metric", `tone-${tone}`)}>
      <span>{label}</span>
      <strong>{value}</strong>
    </div>
  );
}

function ProductScreenHeader({ eyebrow, title, action, meta }) {
  return (
    <div className="product-screen-header">
      <div>
        <span className="product-eyebrow">{eyebrow}</span>
        <h4>{title}</h4>
        {meta && <p>{meta}</p>}
      </div>
      {action && <button type="button">{action}</button>}
    </div>
  );
}

function RenewalCommandCenterUI() {
  const renewals = [
    { agency: "Global Business Travel", market: "US enterprise", clock: "184 days", ready: "82%", status: "Ready to model", tone: "ready" },
    { agency: "Midsize TMC pilot", market: "US midsize", clock: "217 days", ready: "61%", status: "2 inputs missing", tone: "warning", selected: true },
    { agency: "International partner", market: "Transatlantic", clock: "248 days", ready: "44%", status: "Awaiting partner", tone: "pending" },
  ];
  return (
    <div className="product-screen">
      <ProductScreenHeader eyebrow="Agency programs" title="Renewal command center" meta="Prioritize upcoming renewals by evidence readiness—not AI confidence." action="Open selected" />
      <div className="product-filter-row">
        <span>Next 12 months</span><span>All markets</span><span>Bespoke only</span>
        <small>3 renewals need attention</small>
      </div>
      <div className="product-metric-row">
        <MiniMetric label="Upcoming" value="8" />
        <MiniMetric label="Ready to model" value="3" tone="good" />
        <MiniMetric label="Blocked" value="2" tone="warning" />
        <MiniMetric label="Median lead time" value="211d" />
      </div>
      <div className="product-table renewal-table">
        <div className="product-table-head"><span>Agency</span><span>Renewal clock</span><span>Readiness</span><span>Status</span></div>
        {renewals.map((renewal) => (
          <div className={cn("product-table-row", renewal.selected && "is-selected")} key={renewal.agency}>
            <span><strong>{renewal.agency}</strong><small>{renewal.market}</small></span>
            <span>{renewal.clock}</span>
            <span><b>{renewal.ready}</b><i><em style={{ width: renewal.ready }} /></i></span>
            <span className={cn("product-status", renewal.tone)}>
              {renewal.tone !== "ready" && <TriangleAlert className="size-3" />}
              {renewal.status}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

function DealScenarioApprovalUI() {
  return (
    <div className="product-screen">
      <ProductScreenHeader
        eyebrow="Midsize TMC · Renewal 2027"
        title="Deal scenario and approval workspace"
        meta="Baseline, scenarios, and approval readiness in one selected-deal view."
        action="Approve handoff"
      />
      <div className="scenario-tabs">
        <span>Evidence</span><span>Baseline</span><span className="active">Growth focus</span><span>Margin protect</span>
      </div>
      <div className="scenario-layout">
        <div className="scenario-table">
          <div className="scenario-head"><span>Commercial term</span><span>Source</span><span>Growth focus</span><span>Review</span></div>
          {[
            ["Revenue commitment", "Workbook v7", "$45.0M", "Confirmed"],
            ["Growth hurdle", "2 sources", "+3.5", "Conflict"],
            ["Tactical budget", "Partner engine", "$1.8M", "Confirmed"],
            ["Modeled RSP context", "Teradata · Jul 18", "97.1", "Context only"],
          ].map((row) => (
            <div className="scenario-row" key={row[0]}>
              {row.map((cell, index) => <span className={index === 2 ? "edited" : ""} key={cell}>{cell}</span>)}
            </div>
          ))}
        </div>
        <div className="scenario-side">
          <span className="product-eyebrow">Approval readiness</span>
          <strong>3 of 4 checks passed</strong>
          <div className="check-line done">Source lineage complete</div>
          <div className="check-line done">Calculations validated</div>
          <div className="check-line done">Assumptions documented</div>
          <div className="check-line blocked">Growth hurdle conflict unresolved</div>
          <button type="button">View evidence manifest</button>
        </div>
      </div>
    </div>
  );
}

function DealBaselineUI() {
  const terms = [
    ["Revenue goal", "$42.8M", "2026 Programs Model", "Confirmed"],
    ["RSP baseline", "94.2", "Teradata extract · Jul 18", "Confirmed"],
    ["Growth hurdle", "+3.0 pts", "Workbook v7", "Conflict"],
    ["Tactical budget", "$1.4M", "Partnership engine", "Confirmed"],
  ];
  return (
    <div className="product-screen">
      <ProductScreenHeader eyebrow="Midsize TMC · Renewal 2027" title="Deal baseline and history" meta="Reviewed evidence as of July 24 · 1 unresolved conflict" action="Resolve & create scenario" />
      <div className="product-metric-row">
        <MiniMetric label="Current RSP" value="94.2" />
        <MiniMetric label="Fair share" value="100" />
        <MiniMetric label="Prior versions" value="6" />
        <MiniMetric label="Comparable deals" value="4" tone="good" />
      </div>
      <div className="baseline-layout">
        <div className="product-table baseline-table">
          <div className="product-table-head"><span>Term</span><span>Value</span><span>Source</span><span>Review</span></div>
          {terms.map(([term, value, source, review]) => (
            <div className="product-table-row" key={term}>
              <span><strong>{term}</strong></span><span>{value}</span><span><small>{source}</small></span>
              <span className={cn("product-status", review === "Conflict" ? "warning" : "ready")}>{review}</span>
            </div>
          ))}
        </div>
        <div className="history-panel">
          <span className="product-eyebrow">Version history</span>
          <div className="history-item current"><b>v7 · Current draft</b><small>Olivia · Jul 24</small></div>
          <div className="history-item"><b>v6 · Partner review</b><small>Programs · Jul 18</small></div>
          <div className="history-item"><b>2026 signed deal</b><small>Authoritative baseline</small></div>
          <button type="button">View source manifest</button>
        </div>
      </div>
    </div>
  );
}

function ScenarioStudioUI() {
  const rows = [
    ["Revenue commitment", "$42.8M", "$45.0M", "+$2.2M"],
    ["Growth hurdle", "+3.0", "+3.5", "+0.5"],
    ["Tactical budget", "$1.4M", "$1.8M", "+$0.4M"],
    ["Modeled RSP context", "94.2", "97.1", "+2.9"],
  ];
  return (
    <div className="product-screen">
      <ProductScreenHeader eyebrow="Scenario studio" title="Compare supported deal options" meta="Scenario values are hypotheses; existing approval rules still apply." action="Send to review" />
      <div className="scenario-tabs"><span>Baseline</span><span className="active">Growth focus</span><span>Margin protect</span><button type="button">+ New scenario</button></div>
      <div className="scenario-layout">
        <div className="scenario-table">
          <div className="scenario-head"><span>Commercial term</span><span>Baseline</span><span>Growth focus</span><span>Delta</span></div>
          {rows.map((row) => <div className="scenario-row" key={row[0]}>{row.map((cell, index) => <span className={index === 2 ? "edited" : ""} key={cell}>{cell}</span>)}</div>)}
        </div>
        <div className="scenario-side">
          <span className="product-eyebrow">Review readiness</span>
          <strong>3 of 4 checks passed</strong>
          <div className="check-line done">Source lineage complete</div>
          <div className="check-line done">Calculations validated</div>
          <div className="check-line done">Assumptions documented</div>
          <div className="check-line blocked">New incentive knob unsupported</div>
          <p>RSP is context—not a guaranteed outcome.</p>
        </div>
      </div>
    </div>
  );
}

function ReviewPackageUI() {
  return (
    <div className="product-screen">
      <ProductScreenHeader eyebrow="Programs review" title="Growth focus renewal package" meta="Version 0.8 · Prepared from 7 approved sources" action="Approve handoff" />
      <div className="review-banner"><strong>Blocked by 1 open assumption</strong><span>Confirm the authoritative growth hurdle before approval.</span><button type="button">Resolve</button></div>
      <div className="review-layout">
        <div className="review-summary">
          <span className="product-eyebrow">Selected scenario</span>
          <h5>Growth focus</h5>
          <div className="review-metrics"><MiniMetric label="Revenue commitment" value="$45.0M" /><MiniMetric label="RSP context" value="97.1" /></div>
          <p>Increase the commitment and tactical budget while preserving supported Partnership-engine inputs.</p>
          <div className="document-preview"><b>Renewal brief</b><span>Executive summary</span><span>Commercial changes</span><span>Evidence and assumptions</span></div>
        </div>
        <div className="approval-panel">
          <span className="product-eyebrow">Approval checklist</span>
          <div className="check-line done">Programs owner reviewed</div>
          <div className="check-line done">Source manifest attached</div>
          <div className="check-line blocked">Growth hurdle unresolved</div>
          <div className="check-line">Partner review pending</div>
          <div className="approval-actions"><button type="button">Export brief</button><button type="button">Contract inputs</button></div>
          <small>No commercial terms are committed by this action.</small>
        </div>
      </div>
    </div>
  );
}

function ProductScreen({ screen, surface }) {
  if (surface !== "desktop") return <MockFeatures elements={screen.elements} surface={surface} />;
  if (/command center/i.test(screen.name)) return <RenewalCommandCenterUI />;
  if (/deal scenario and approval/i.test(screen.name)) return <DealScenarioApprovalUI />;
  if (/baseline|history/i.test(screen.name)) return <DealBaselineUI />;
  if (/scenario/i.test(screen.name)) return <ScenarioStudioUI />;
  if (/review package/i.test(screen.name)) return <ReviewPackageUI />;
  return <MockFeatures elements={screen.elements} surface={surface} />;
}

function CanvasCommentCallout({ comment, index, width, height, onOpen }) {
  const regionX = (Number(comment.anchor.x) / 100) * width;
  const regionY = 30 + (Number(comment.anchor.y) / 100) * height;
  const regionWidth = (Number(comment.anchor.width || 0) / 100) * width;
  const regionHeight = (Number(comment.anchor.height || 0) / 100) * height;
  const targetX = regionX + regionWidth / 2;
  const targetY = regionY + regionHeight / 2;
  const placeRight = Number(comment.anchor.x) + Number(comment.anchor.width || 0) / 2 >= 50;
  const calloutX = placeRight ? width + 42 : -42;
  const calloutY = Math.max(45, Math.min(height + 18, targetY + index * 34));
  const dx = calloutX - targetX;
  const dy = calloutY - targetY;
  const length = Math.hypot(dx, dy);
  const angle = Math.atan2(dy, dx) * 180 / Math.PI;

  return (
    <span className="canvas-comment-anchor-group contents">
      {regionWidth > 0 && regionHeight > 0 && (
        <div
          className="canvas-comment-region"
          style={{ left: regionX, top: regionY, width: regionWidth, height: regionHeight }}
        />
      )}
      <div
        className="canvas-comment-line"
        style={{ left: targetX, top: targetY, width: length, transform: `rotate(${angle}deg)` }}
      />
      <button
        className="canvas-pin"
        style={{ left: calloutX, top: calloutY }}
        title={comment.text}
        onClick={(event) => {
          event.stopPropagation();
          onOpen(comment, { x: event.clientX, y: event.clientY });
        }}
      >
        <MessageCircle className="size-3" />
      </button>
    </span>
  );
}

function Artboard({ screen, index, comments, onPin, layout }) {
  const surface = ["mobile", "tablet"].includes(screen.surface) ? screen.surface : "desktop";
  const dimensions = surfaceDimensions(surface);
  return (
    <article className={cn("artboard", surface)} style={{ left: layout.x, top: layout.y }} data-screen={index}>
      <p className="mb-2 text-sm font-bold text-zinc-800">{screen.name}</p>
      <div className="mock-window">
        <div className="mock-chrome">
          <span /><span /><span />
          <small>{screen.name}</small>
        </div>
        <div className={cn("mock-body", surface !== "desktop" && "single")}>
          {surface === "desktop" && (
            <div className="mock-sidebar">
              <strong>Deal workspace</strong>
              {["Overview", "Evidence", "Scenarios", "Review"].map((item, navIndex) => (
                <span key={item} className={navIndex === Math.min(index, 3) ? "active" : ""}>{item}</span>
              ))}
            </div>
          )}
          <div className="mock-content">
            <ProductScreen screen={screen} surface={surface} />
          </div>
        </div>
      </div>
      {comments.map((comment, commentIndex) => (
        <CanvasCommentCallout
          key={comment.id}
          comment={comment}
          index={commentIndex}
          width={dimensions.width}
          height={dimensions.height}
          onOpen={onPin}
        />
      ))}
      <div className="ml-4 mt-3 max-w-xs">
        <h5 className="text-xs font-bold">{screen.name} frame</h5>
        <p className="mt-1 text-[11px] leading-4 text-zinc-500">{screen.rationale}</p>
        {screen.transition?.trigger && index > 0 && (
          <p className="mt-2 text-[10px] leading-4 text-zinc-500">
            <strong className="text-zinc-700">{screen.transition.trigger}</strong> → {screen.transition.result_state}
          </p>
        )}
        {!!screen.transition?.changed_elements?.length && (
          <ul className="mt-2 space-y-1">
            {screen.transition.changed_elements.map((item) => <li className="text-[10px] leading-4 text-zinc-500" key={item}>• {item}</li>)}
          </ul>
        )}
        {!!screen.callouts?.length && (
          <div className="mt-3 space-y-2 border-t border-zinc-200 pt-3">
            {screen.callouts.map((callout) => (
              <p className="text-[10px] leading-4 text-zinc-500" key={callout.label}>
                <strong className="text-zinc-700">{callout.label}:</strong> {callout.note}
              </p>
            ))}
          </div>
        )}
      </div>
    </article>
  );
}

function Canvas({ plan, comments, commentMode, draftActive, onAnchor, onOpenComments, resetSignal }) {
  const viewportRef = useRef(null);
  const [view, setView] = useState({ x: 18, y: 0, scale: 0.68 });
  const [maximized, setMaximized] = useState(false);
  const drag = useRef(null);
  const commentDrag = useRef(null);
  const [commentPreview, setCommentPreview] = useState(null);
  const pointers = useRef(new Map());
  const pinch = useRef(null);
  const screenLayout = useMemo(() => buildScreenLayout(plan.screens || []), [plan.screens]);

  useEffect(() => setView({ x: 18, y: 0, scale: 0.68 }), [resetSignal]);
  useEffect(() => {
    if (!draftActive) setCommentPreview(null);
  }, [draftActive]);
  useEffect(() => {
    if (!maximized) return undefined;
    const close = (event) => {
      if (event.key === "Escape") setMaximized(false);
    };
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", close);
    return () => {
      document.body.style.overflow = "";
      window.removeEventListener("keydown", close);
    };
  }, [maximized]);

  const zoom = (delta) => setView((current) => ({ ...current, scale: Math.max(0.35, Math.min(1.4, current.scale + delta)) }));

  const pointerDown = (event) => {
    if (event.target.closest(".canvas-pin,.canvas-comment-region")) return;
    const artboard = event.target.closest("[data-screen]");
    if (commentMode && artboard) {
      const mock = artboard.querySelector(".mock-window");
      const rect = mock.getBoundingClientRect();
      commentDrag.current = {
        screen: Number(artboard.dataset.screen),
        root: mock,
        rect,
        startX: Math.max(rect.left, Math.min(rect.right, event.clientX)),
        startY: Math.max(rect.top, Math.min(rect.bottom, event.clientY)),
      };
      setCommentPreview({ left: event.clientX, top: event.clientY, width: 0, height: 0 });
      viewportRef.current?.setPointerCapture(event.pointerId);
      event.preventDefault();
      return;
    }
    if (commentMode) {
      event.preventDefault();
      return;
    }
    if (event.target.closest(".canvas-controls")) return;
    pointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
    if (pointers.current.size === 2) {
      const [first, second] = [...pointers.current.values()];
      pinch.current = {
        distance: Math.hypot(second.x - first.x, second.y - first.y),
        scale: view.scale,
      };
      drag.current = null;
      viewportRef.current?.setPointerCapture(event.pointerId);
      return;
    }
    drag.current = { x: event.clientX, y: event.clientY };
    viewportRef.current?.setPointerCapture(event.pointerId);
  };

  const pointerMove = (event) => {
    if (commentDrag.current) {
      const current = commentDrag.current;
      const endX = Math.max(current.rect.left, Math.min(current.rect.right, event.clientX));
      const endY = Math.max(current.rect.top, Math.min(current.rect.bottom, event.clientY));
      setCommentPreview({
        left: Math.min(current.startX, endX),
        top: Math.min(current.startY, endY),
        width: Math.abs(endX - current.startX),
        height: Math.abs(endY - current.startY),
      });
      return;
    }
    if (pointers.current.has(event.pointerId)) {
      pointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
    }
    if (pointers.current.size === 2 && pinch.current) {
      const [first, second] = [...pointers.current.values()];
      const distance = Math.hypot(second.x - first.x, second.y - first.y);
      const nextScale = pinch.current.scale * (distance / pinch.current.distance);
      setView((current) => ({ ...current, scale: Math.max(0.35, Math.min(1.4, nextScale)) }));
      return;
    }
    if (!drag.current) return;
    const dx = event.clientX - drag.current.x;
    const dy = event.clientY - drag.current.y;
    drag.current = { x: event.clientX, y: event.clientY };
    setView((current) => ({ ...current, x: current.x + dx, y: current.y + dy }));
  };
  const pointerEnd = (event) => {
    if (commentDrag.current) {
      const current = commentDrag.current;
      const endX = Math.max(current.rect.left, Math.min(current.rect.right, event.clientX));
      const endY = Math.max(current.rect.top, Math.min(current.rect.bottom, event.clientY));
      const left = Math.min(current.startX, endX);
      const top = Math.min(current.startY, endY);
      const width = Math.abs(endX - current.startX);
      const height = Math.abs(endY - current.startY);
      commentDrag.current = null;
      if (width >= 6 && height >= 6) {
        setCommentPreview({ left, top, width, height });
        const context = captureRegionContext(current.root, { left, top, width, height });
        onAnchor({
          anchor: {
            kind: "canvas",
            screen: current.screen,
            x: ((left - current.rect.left) / current.rect.width) * 100,
            y: ((top - current.rect.top) / current.rect.height) * 100,
            width: (width / current.rect.width) * 100,
            height: (height / current.rect.height) * 100,
            label: plan.screens[current.screen].name,
            context,
          },
          point: { x: endX, y: endY },
        });
      } else {
        setCommentPreview(null);
      }
      return;
    }
    pointers.current.delete(event.pointerId);
    if (pointers.current.size < 2) pinch.current = null;
    drag.current = null;
  };

  const connectors = (plan.screens || []).slice(1).map((_, index) => {
    const from = screenLayout.layouts[index];
    const to = screenLayout.layouts[index + 1];
    const x = from.x + from.width;
    const y = from.y + 200;
    const dx = to.x - x;
    const dy = to.y + 200 - y;
    return { x, y, width: Math.sqrt(dx * dx + dy * dy), angle: Math.atan2(dy, dx) * 180 / Math.PI, labelX: x + dx / 2, labelY: y + dy / 2 };
  });

  return (
    <div
      ref={viewportRef}
      className={cn("canvas-viewport", commentMode && "comment-mode", maximized && "canvas-maximized")}
      onPointerDown={pointerDown}
      onPointerMove={pointerMove}
      onPointerUp={pointerEnd}
      onPointerCancel={pointerEnd}
      onWheel={(event) => {
        event.preventDefault();
        event.stopPropagation();
        if (event.ctrlKey || event.metaKey) zoom(-event.deltaY * 0.001);
        else setView((current) => ({ ...current, x: current.x - event.deltaX, y: current.y - event.deltaY }));
      }}
    >
      <div
        className="canvas-stage"
        style={{
          width: screenLayout.width,
          height: screenLayout.height,
          transform: `translate(${view.x}px,${view.y}px) scale(${view.scale})`,
        }}
      >
        <div className="absolute left-20 top-14">
          <p className="text-[11px] font-black uppercase tracking-[.16em] text-zinc-400">Interactive UI plan</p>
          <h3 className="mt-1 text-3xl font-bold tracking-tight">{plan.title}</h3>
          <p className="mt-1 max-w-xl text-sm text-zinc-500">Pan, zoom, inspect connected states, and pin comments directly to an artboard.</p>
        </div>
        {connectors.map((connector, index) => (
          <React.Fragment key={index}>
            <div className="canvas-connector" style={{ left: connector.x, top: connector.y, width: connector.width, transform: `rotate(${connector.angle}deg)` }} />
            <span className="connector-label" style={{ left: connector.labelX - 36, top: connector.labelY - 13 }}>
              {plan.screens[index + 1]?.transition?.trigger || `Step ${index + 1}`}
            </span>
          </React.Fragment>
        ))}
        {(plan.screens || []).map((screen, index) => (
          <Artboard
            key={`${screen.name}-${index}`}
            screen={screen}
            index={index}
            layout={screenLayout.layouts[index]}
            comments={comments.filter((comment) => comment.anchor?.screen === index)}
            onPin={onOpenComments}
          />
        ))}
      </div>
      <div className="canvas-controls absolute bottom-3 left-3 flex items-center rounded-lg border border-zinc-200 bg-white p-1 shadow-lg">
        <Button variant="ghost" size="icon" className="size-8" onClick={() => zoom(-0.1)}><Minus className="size-3" /></Button>
        <span className="w-12 text-center text-xs font-bold">{Math.round(view.scale * 100)}%</span>
        <Button variant="ghost" size="icon" className="size-8" onClick={() => zoom(0.1)}><Plus className="size-3" /></Button>
        <span className="mx-1 h-5 w-px bg-zinc-200" />
        <Button variant="ghost" size="icon" className="size-8" title="Reset canvas view" onClick={() => setView({ x: 18, y: 0, scale: 0.68 })}><RotateCcw className="size-3" /></Button>
      </div>
      <div className="canvas-controls absolute right-3 top-3 flex items-center rounded-lg border border-zinc-200 bg-white p-1 shadow-lg">
        <Button
          variant="ghost"
          size="icon"
          className="size-9"
          title={maximized ? "Close full-page canvas" : "Maximize canvas"}
          onClick={() => setMaximized((current) => !current)}
        >
          {maximized ? <Minimize2 className="size-4" /> : <Maximize2 className="size-4" />}
        </Button>
      </div>
      {maximized && (
        <div className="pointer-events-none absolute left-1/2 top-4 z-20 -translate-x-1/2 rounded-full bg-zinc-900/85 px-4 py-2 text-xs font-semibold text-white shadow-lg">
          Full-page canvas · Esc to close
        </div>
      )}
      {commentPreview && (
        <div
          className="region-draft-preview pointer-events-none fixed z-[105]"
          style={commentPreview}
        />
      )}
    </div>
  );
}

function CommentSheet({ open, setOpen, comments, setComments, focusedComment, setFocusedComment, onFocusComment }) {
  const listRef = useRef(null);
  useEffect(() => {
    if (!open || !focusedComment) return;
    const card = listRef.current?.querySelector(`[data-comment-id="${CSS.escape(focusedComment.id)}"]`);
    card?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }, [open, focusedComment]);

  if (!open) return null;
  const removeComment = async (event, comment) => {
    event.stopPropagation();
    const response = await fetch(`/api/comments/${encodeURIComponent(comment.id)}`, { method: "DELETE" });
    const payload = await response.json();
    if (!response.ok) return;
    setComments(payload);
    if (focusedComment?.id === comment.id) setFocusedComment(null);
  };
  const removeAll = async () => {
    if (!comments.length || !window.confirm("Delete all comments?")) return;
    const response = await fetch("/api/comments", { method: "DELETE" });
    const payload = await response.json();
    if (!response.ok) return;
    setComments(payload);
    setFocusedComment(null);
  };
  return (
      <aside className="sticky top-20 h-fit max-h-[calc(100vh-96px)] min-w-0 overflow-hidden rounded-xl bg-white p-4 shadow-sm lg:-mt-8">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-bold">Comments</h2>
          <div className="flex items-center gap-1">
            {!!comments.length && <Button variant="ghost" size="sm" className="text-zinc-400 hover:text-red-600" onClick={removeAll}><Trash2 className="size-3" />Delete all</Button>}
            <Button variant="ghost" size="icon" onClick={() => setOpen(false)}><X className="size-4" /></Button>
          </div>
        </div>
        <div ref={listRef} className="mt-3 max-h-[calc(100vh-10rem)] space-y-2 overflow-auto">
          {comments.length === 0 && <p className="text-sm text-zinc-400">No comments yet.</p>}
          {comments.map((comment) => (
            <Card
              key={comment.id}
              data-comment-id={comment.id}
              className={cn("cursor-pointer p-3 text-left transition", focusedComment?.id === comment.id ? "border-zinc-400 bg-zinc-50 ring-2 ring-zinc-200" : "hover:border-zinc-300")}
              onClick={() => onFocusComment(comment)}
            >
              <div className="flex gap-2">
                <p className="min-w-0 flex-1 text-sm leading-6 text-zinc-700">{comment.text}</p>
                <Button variant="ghost" size="icon" className="size-7 shrink-0 text-zinc-300 hover:text-red-600" title="Delete comment" onClick={(event) => removeComment(event, comment)}><Trash2 className="size-3" /></Button>
              </div>
              {comment.anchor?.kind === "text" && <p className="mt-2 border-l-2 border-zinc-400 pl-2 text-xs italic text-zinc-400">“{comment.anchor.quote}”</p>}
              <p className="mt-2 text-[10px] text-zinc-400">{new Date(comment.timestamp).toLocaleString()}</p>
            </Card>
          ))}
        </div>
      </aside>
  );
}

function QuickComment({ draft, onClose, onSaved }) {
  const [text, setText] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const textareaRef = useRef(null);

  useEffect(() => {
    setText("");
    setError("");
    window.setTimeout(() => textareaRef.current?.focus(), 0);
  }, [draft]);

  if (!draft) return null;

  const submit = async (event) => {
    event.preventDefault();
    if (!text.trim() || saving) return;
    setSaving(true);
    setError("");
    try {
      const response = await fetch("/api/comments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          author: "You",
          section: draft.anchor.section || "screens",
          text,
          anchor: draft.anchor,
        }),
      });
      const payload = await response.json();
      if (!response.ok) {
        setError(payload.error || "Could not save comment.");
        return;
      }
      onSaved(payload);
    } catch {
      setError("Could not reach the local comment server.");
    } finally {
      setSaving(false);
    }
  };

  const left = Math.min(draft.point.x + 12, window.innerWidth - 312);
  const top = Math.min(draft.point.y + 12, window.innerHeight - 180);
  return (
    <>
      <button className="fixed inset-0 z-[100] cursor-default" aria-label="Cancel comment" onClick={onClose} />
      <form
        className="fixed z-[110] w-[300px] rounded-xl border border-zinc-200 bg-white p-2 shadow-2xl"
        style={{ left: Math.max(12, left), top: Math.max(12, top) }}
        onSubmit={submit}
      >
        <textarea
          ref={textareaRef}
          className="min-h-20 w-full resize-none rounded-lg border-0 p-2 text-sm outline-none placeholder:text-zinc-400"
          value={text}
          onChange={(event) => setText(event.target.value)}
          onKeyDown={(event) => {
            if ((event.metaKey || event.ctrlKey) && event.key === "Enter") submit(event);
            if (event.key === "Escape") onClose();
          }}
          placeholder="Leave a comment for the agent…"
        />
        <div className="flex items-center justify-between px-1 pb-1">
          <span className="text-[10px] text-zinc-400">Ctrl/⌘ + Enter to send</span>
          <Button size="sm" type="submit" disabled={!text.trim() || saving}>
            <Send className="size-3" />{saving ? "Sending" : "Comment"}
          </Button>
        </div>
        {error && <p className="px-1 pb-1 text-xs font-medium text-red-600">{error}</p>}
      </form>
    </>
  );
}

function DocumentCommentPins({ comments, onOpen }) {
  const [renderVersion, setRenderVersion] = useState(0);

  useEffect(() => {
    const frame = window.requestAnimationFrame(() => setRenderVersion((value) => value + 1));
    return () => window.cancelAnimationFrame(frame);
  }, [comments]);

  return comments
    .filter((comment) => comment.anchor && comment.anchor.kind !== "canvas")
    .map((comment) => {
      const sectionId = groupedSectionId(comment.anchor.section || comment.section);
      const section = document.getElementById(sectionId);
      if (!section) return null;
      const targetIndex = Number(comment.anchor.selector);
      const target = Number.isInteger(targetIndex)
        ? section.querySelectorAll("[data-comment-target]")[targetIndex]
        : section;
      const mount = target || section;
      const isRegion = comment.anchor.kind === "region";
      const calloutX = isRegion
        ? Number(comment.anchor.x || 0) + Number(comment.anchor.width || 0)
        : Number(comment.anchor.x ?? 96);
      const calloutY = Number(comment.anchor.y ?? 8);
      return createPortal(
        <span className="comment-anchor-group contents" key={`${comment.id}-${renderVersion}`}>
          {isRegion && (
            <div
              className="comment-region absolute z-20"
              style={{
                left: `${comment.anchor.x}%`,
                top: `${comment.anchor.y}%`,
                width: `${comment.anchor.width}%`,
                height: `${comment.anchor.height}%`,
              }}
            />
          )}
          <button
            className="comment-callout absolute z-30 flex size-7 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-2 border-white bg-blue-500 text-white shadow-lg"
            style={{ left: `${calloutX}%`, top: `${calloutY}%` }}
            title={comment.text}
            onClick={(event) => onOpen(comment, { x: event.clientX, y: event.clientY })}
          >
            <MessageCircle className="size-3" />
          </button>
        </span>,
        mount,
      );
    });
}

function InlineCommentCard({ popover, onClose }) {
  if (!popover) return null;
  const left = Math.min(popover.point.x + 14, window.innerWidth - 326);
  const top = Math.min(popover.point.y + 14, window.innerHeight - 190);
  return (
    <Card
      className="fixed z-[120] w-[310px] p-4 shadow-2xl"
      style={{ left: Math.max(12, left), top: Math.max(12, top) }}
    >
      <div className="flex items-start gap-3">
        <div className="min-w-0 flex-1">
          <p className="text-sm leading-6 text-zinc-700">{popover.comment.text}</p>
          {popover.comment.anchor?.kind === "text" && (
            <p className="mt-3 border-l-2 border-zinc-400 pl-2 text-xs italic leading-5 text-zinc-400">
              “{popover.comment.anchor.quote}”
            </p>
          )}
          <p className="mt-3 text-[10px] text-zinc-400">{new Date(popover.comment.timestamp).toLocaleString()}</p>
        </div>
        <Button variant="ghost" size="icon" className="size-7 shrink-0" onClick={onClose}><X className="size-3" /></Button>
      </div>
    </Card>
  );
}

function SampleData({ data }) {
  if (!data) return null;
  return (
    <div data-comment-target>
      <div className="flex flex-wrap items-center gap-2">
        <h3 className="text-lg font-bold">Sample input data</h3>
        <Badge>{data.source}</Badge>
      </div>
      <p className="mt-2 max-w-3xl text-sm leading-6 text-zinc-500">{data.summary}</p>
      <div className="mt-4 grid gap-3 lg:grid-cols-2">
        {(data.records || []).map((record) => (
          <Card className="overflow-hidden" key={record.name}>
            <div className="border-b border-zinc-100 p-4">
              <h4 className="font-bold">{record.name}</h4>
              <p className="mt-1 text-xs text-zinc-400">Used in {record.used_in}</p>
            </div>
            <dl>
              {(record.fields || []).map((field) => (
                <div className="grid grid-cols-[minmax(100px,.7fr)_1.3fr] gap-3 border-b border-zinc-100 px-4 py-3 last:border-0" key={field.label}>
                  <dt className="text-xs font-bold text-zinc-500">{field.label}</dt>
                  <dd className="text-sm text-zinc-700">{field.value}</dd>
                </div>
              ))}
            </dl>
          </Card>
        ))}
      </div>
      {!!data.notes?.length && <List items={data.notes} />}
    </div>
  );
}

function App() {
  const [plan, setPlan] = useState(null);
  const [planContext, setPlanContext] = useState(null);
  const [comments, setComments] = useState([]);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [navOpen, setNavOpen] = useState(false);
  const [commentMode, setCommentMode] = useState(true);
  const [draftComment, setDraftComment] = useState(null);
  const [focusedComment, setFocusedComment] = useState(null);
  const [inlineComment, setInlineComment] = useState(null);
  const [active, setActive] = useState("objective");
  const [resetSignal, setResetSignal] = useState(0);
  const [toast, setToast] = useState("");
  const documentDrag = useRef(null);
  const [documentPreview, setDocumentPreview] = useState(null);

  useEffect(() => {
    Promise.all([fetch("./plan.json"), fetch("./comments.json"), fetch("./plan-context.json")])
      .then(async ([planResponse, commentsResponse, contextResponse]) => {
        if (!planResponse.ok) throw new Error("Could not load plan.json");
        const loadedPlan = await planResponse.json();
        setPlan(loadedPlan);
        setComments(commentsResponse.ok ? await commentsResponse.json() : []);
        setPlanContext(contextResponse.ok ? await contextResponse.json() : null);
        document.title = `${loadedPlan.title} — Distro Visual Plan`;
      });
  }, []);

  const sections = useMemo(() => {
    if (!plan) return [];
    const addExtensions = (base) => {
      const extensions = plan.extensions || [];
      const result = [];
      base.forEach((section) => {
        if (section.id === "questions") {
          extensions.filter((item) => item.placement === "before:questions").forEach((item) => result.push({ id: `extension-${item.id}`, title: item.nav_label || item.title }));
        }
        result.push(section);
        extensions.filter((item) => item.placement === `after:${section.id}`).forEach((item) => result.push({ id: `extension-${item.id}`, title: item.nav_label || item.title }));
      });
      extensions
        .filter((item) => !item.placement || item.placement === "end")
        .forEach((item) => result.push({ id: `extension-${item.id}`, title: item.nav_label || item.title }));
      return result;
    };
    if (plan.problem) {
      return [
        { id: "problem", title: "Problem & evidence" },
        ...(plan.success?.length ? [{ id: "success", title: "Success" }] : []),
        ...(plan.solution ? [{ id: "solution", title: "Solution" }] : []),
        ...(plan.screens?.length ? [{ id: "screens", title: "Experience" }] : []),
        ...((plan.sample_data || plan.architecture?.length || plan.files?.length || plan.steps?.length) ? [{ id: "technical", title: "Technical plan & data" }] : []),
        ...((plan.ux_evaluation || plan.evals?.length || plan.verification?.length) ? [{ id: "evaluation", title: "Evals & verification" }] : []),
        ...((plan.risks?.length || plan.open_questions?.length) ? [{ id: "risks", title: "Risks & questions" }] : []),
      ];
    }
    return addExtensions([
      { id: "objective", title: "Objective" },
      ...(plan.screens?.length ? [{ id: "screens", title: "UI review surface" }] : []),
      ...(plan.success?.length ? [{ id: "success", title: "Success" }] : []),
      { id: "scope", title: "Scope" },
      ...(plan.decisions?.length ? [{ id: "decisions", title: "Decisions" }] : []),
      ...(plan.architecture?.length ? [{ id: "architecture", title: "Architecture" }] : []),
      ...(plan.sample_data ? [{ id: "sample-data", title: "Sample input data" }] : []),
      ...(plan.files?.length ? [{ id: "files", title: "File map" }] : []),
      ...(plan.steps?.length ? [{ id: "steps", title: "Implementation" }] : []),
      ...(plan.evals?.length ? [{ id: "evals", title: "Evals" }] : []),
      ...(plan.risks?.length ? [{ id: "risks", title: "Risks" }] : []),
      { id: "verification", title: "Verification" },
      ...(plan.open_questions?.length ? [{ id: "questions", title: "Open questions" }] : []),
    ]);
  }, [plan]);

  useEffect(() => {
    if (!plan) return undefined;
    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => entry.isIntersecting && setActive(entry.target.id));
    }, { rootMargin: "-20% 0px -70% 0px" });
    sections.forEach(({ id }) => {
      const node = document.getElementById(id);
      if (node) observer.observe(node);
    });
    return () => observer.disconnect();
  }, [plan, sections]);

  useEffect(() => {
    if (!commentMode || !plan) return undefined;
    const pointerDown = (event) => {
      if (event.target.closest("[role='dialog'],aside,.canvas-viewport,.comment-callout,.comment-region")) return;
      const section = event.target.closest("[data-comment-section]");
      if (!section) return;
      documentDrag.current = {
        section,
        rect: section.getBoundingClientRect(),
        startX: event.clientX,
        startY: event.clientY,
      };
      setDocumentPreview({ left: event.clientX, top: event.clientY, width: 0, height: 0 });
      event.preventDefault();
    };
    const pointerMove = (event) => {
      if (!documentDrag.current) return;
      const current = documentDrag.current;
      const endX = Math.max(current.rect.left, Math.min(current.rect.right, event.clientX));
      const endY = Math.max(current.rect.top, Math.min(current.rect.bottom, event.clientY));
      setDocumentPreview({
        left: Math.min(current.startX, endX),
        top: Math.min(current.startY, endY),
        width: Math.abs(endX - current.startX),
        height: Math.abs(endY - current.startY),
      });
      event.preventDefault();
    };
    const pointerUp = (event) => {
      if (!documentDrag.current) return;
      const current = documentDrag.current;
      documentDrag.current = null;
      const endX = Math.max(current.rect.left, Math.min(current.rect.right, event.clientX));
      const endY = Math.max(current.rect.top, Math.min(current.rect.bottom, event.clientY));
      const left = Math.min(current.startX, endX);
      const top = Math.min(current.startY, endY);
      const width = Math.abs(endX - current.startX);
      const height = Math.abs(endY - current.startY);
      if (width >= 6 && height >= 6) {
        setDocumentPreview({ left, top, width, height });
        const context = captureRegionContext(current.section, { left, top, width, height });
        setDraftComment({
          anchor: {
            kind: "region",
            section: current.section.id,
            x: ((left - current.rect.left) / current.rect.width) * 100,
            y: ((top - current.rect.top) / current.rect.height) * 100,
            width: (width / current.rect.width) * 100,
            height: (height / current.rect.height) * 100,
            context,
          },
          point: { x: endX, y: endY },
        });
      } else {
        setDocumentPreview(null);
      }
    };
    document.addEventListener("pointerdown", pointerDown);
    document.addEventListener("pointermove", pointerMove);
    document.addEventListener("pointerup", pointerUp);
    return () => {
      document.removeEventListener("pointerdown", pointerDown);
      document.removeEventListener("pointermove", pointerMove);
      document.removeEventListener("pointerup", pointerUp);
    };
  }, [commentMode, plan]);

  const showToast = (message) => {
    setToast(message);
    window.setTimeout(() => setToast(""), 2200);
  };

  const focusComment = (comment, point) => {
    setFocusedComment(comment);
    setSheetOpen(true);
    if (point) setInlineComment({ comment, point });
    const sectionId = comment.anchor?.kind === "canvas"
      ? "screens"
      : groupedSectionId(comment.anchor?.section || comment.section);
    const section = document.getElementById(sectionId);
    if (!section) return;
    const targetIndex = Number(comment.anchor?.selector);
    const target = Number.isInteger(targetIndex)
      ? section.querySelectorAll("[data-comment-target]")[targetIndex]
      : section;
    const highlightTarget = target || section;
    document.querySelectorAll(".comment-highlight").forEach((node) => node.classList.remove("comment-highlight"));
    highlightTarget.classList.add("comment-highlight");
    highlightTarget.scrollIntoView({ behavior: "smooth", block: "center" });
    window.setTimeout(() => highlightTarget.classList.remove("comment-highlight"), 2400);
  };

  const copyForAgent = async () => {
    const feedback = comments.length
      ? comments.map((comment, index) => {
          const location = comment.anchor?.kind === "canvas"
            ? `UI screen: ${plan.screens?.[comment.anchor.screen]?.name || "unknown screen"}${comment.anchor.label ? `; target: ${comment.anchor.label}` : ""}`
            : comment.anchor?.kind === "text"
              ? `Section: ${comment.anchor.section || comment.section}; selected text: “${comment.anchor.quote}”`
              : `Section: ${comment.anchor?.section || comment.section}`;
          const context = comment.anchor?.context
            ? `\n   Highlighted context: ${comment.anchor.context}`
            : "";
          return `${index + 1}. ${comment.text}\n   Location: ${location}${context}`;
        }).join("\n")
      : "No reviewer comments yet.";
    const planBaseUrl = new URL(".", window.location.href).href;
    const sourcePath = planContext?.source_content || "the source content JSON used to generate this plan";
    const planPath = planContext?.plan_file || "plan.json in the served plan folder";
    const commentsPath = planContext?.comments_file || "comments.json in the served plan folder";
    const regenerationCommand = planContext
      ? `python3 "${planContext.generator}" --slug ${planContext.slug} --content "${planContext.source_content}" --out-dir "${planContext.out_dir}"`
      : "Regenerate the plan with the Distro Visual Plan skill.";
    const handoff = `Update the underlying Distro Visual Plan based on the reviewer comments below. Do not only change the visualizer UI or reply with a summary.

Plan: ${plan.title}
Plan URL: ${window.location.href}
Plan folder URL: ${planBaseUrl}
Plan content file: ${planPath}
Source content file to edit: ${sourcePath}
Comments file: ${commentsPath}

Required workflow:
1. Read the source content file, generated plan file, and comments file listed above.
2. Apply each comment to the source content file, including the relevant problem framing, metrics, solution, UI outline, technical details, evals, risks, or open questions.
3. Keep plan.json consistent if the source content file and generated plan file are different.
4. Preserve unaffected content and existing reviewer intent.
5. If a comment changes a UI screen, update that screen's labels, elements, states, rationale, and callout descriptions—not the renderer itself unless the feedback is explicitly about renderer behavior.
6. Regenerate the plan with:
   ${regenerationCommand}
7. Verify the updated local plan loads and the requested changes are visible.
8. Do not delete reviewer comments unless explicitly asked; they are the review record.

Reviewer comments:
${feedback}

Completion criteria:
- The plan source is updated, not merely the viewer.
- Every comment is addressed or explicitly surfaced as an unresolved open question.
- The regenerated visual plan is ready for another review pass.`;
    await navigator.clipboard.writeText(handoff);
    showToast("Plan update instructions copied for the coding agent.");
  };

  if (!plan) {
    return <div className="grid min-h-screen place-items-center text-sm font-medium text-zinc-500">Loading Distro Visual Plan…</div>;
  }

  return (
    <>
      <CommandBar
        comments={comments}
        commentMode={commentMode}
        onCommentMode={() => setCommentMode((current) => !current)}
        onSend={copyForAgent}
      />
      <div className={cn(
        "content-frame grid gap-7 pb-24 pt-28",
        commentMode || sheetOpen
          ? "review-frame lg:grid-cols-[160px_minmax(0,1fr)_360px]"
          : "lg:grid-cols-[176px_minmax(0,1fr)]",
      )}>
        <Navigation sections={sections} active={active} open={navOpen} setOpen={setNavOpen} />
        <main className="min-w-0">
          <header className="pb-16">
            <div className="flex flex-wrap items-center gap-2">
              {plan.customer && <Badge tone="customer">{plan.customer}</Badge>}
              {plan.updated && <span className="text-xs font-medium text-zinc-400">Updated {plan.updated}</span>}
            </div>
            <h1 className="mt-6 max-w-5xl text-5xl font-black leading-[.95] tracking-[-.055em] text-zinc-950 sm:text-7xl">{plan.title}</h1>
            <p className="mt-6 max-w-4xl text-xl leading-8 text-zinc-500 sm:text-2xl">{plan.subtitle || plan.objective}</p>
          </header>

          {plan.problem ? (
            <Section id="problem" title="Problem and evidence">
              <Card className="overflow-hidden">
                <div className="border-b border-zinc-100 p-6">
                  <p className="max-w-4xl text-xl font-semibold leading-8 text-zinc-900">{plan.problem.summary}</p>
                </div>
                <div className="grid divide-y divide-zinc-100 md:grid-cols-3 md:divide-x md:divide-y-0">
                  <div className="p-5"><p className="text-xs font-bold uppercase tracking-wider text-zinc-400">Who is affected</p><p className="mt-2 text-sm leading-6 text-zinc-600">{plan.problem.affected_users}</p></div>
                  <div className="p-5"><p className="text-xs font-bold uppercase tracking-wider text-zinc-400">Impact</p><p className="mt-2 text-sm leading-6 text-zinc-600">{plan.problem.impact}</p></div>
                  <div className="p-5"><p className="text-xs font-bold uppercase tracking-wider text-zinc-400">Why now</p><p className="mt-2 text-sm leading-6 text-zinc-600">{plan.problem.why_now}</p></div>
                </div>
              </Card>
              {!!plan.problem_metrics?.length && (
                <div className="mt-3 grid gap-3 md:grid-cols-3">
                  {plan.problem_metrics.map((item) => (
                    <Card key={item.label} className="p-5">
                      <div className="flex items-start justify-between gap-3">
                        <p className="text-4xl font-black tracking-[-.04em] text-zinc-950">{item.value}</p>
                        {item.trend && <Badge>{item.trend}</Badge>}
                      </div>
                      <h3 className="mt-4 font-bold">{item.label}</h3>
                      <p className="mt-2 text-sm leading-6 text-zinc-500">{item.context}</p>
                    </Card>
                  ))}
                </div>
              )}
              <ExtensionBlocks extensions={plan.extensions} placements={["after:problem", "after:evidence"]} />
            </Section>
          ) : (
            <Section id="objective" title="Objective">
              <Card className="p-6">
                <p className="text-lg font-medium leading-8 text-zinc-800">{plan.objective}</p>
                {plan.context && <p className="mt-4 max-w-4xl leading-7 text-zinc-500">{plan.context}</p>}
              </Card>
            </Section>
          )}
          {!plan.problem && <ExtensionSections extensions={plan.extensions} placement="after:problem" />}

          {!plan.problem && !!plan.problem_metrics?.length && (
            <Section id="evidence" title="Evidence and key numbers" intro="Current-state signals that quantify the customer problem and establish the baseline for the plan.">
              <div className="grid gap-3 md:grid-cols-3">
                {plan.problem_metrics.map((item) => (
                  <Card key={item.label} className="p-5">
                    <div className="flex items-start justify-between gap-3">
                      <p className="text-4xl font-black tracking-[-.04em] text-zinc-950">{item.value}</p>
                      {item.trend && <Badge>{item.trend}</Badge>}
                    </div>
                    <h3 className="mt-4 font-bold">{item.label}</h3>
                    <p className="mt-2 text-sm leading-6 text-zinc-500">{item.context}</p>
                  </Card>
                ))}
              </div>
            </Section>
          )}
          {!plan.problem && <ExtensionSections extensions={plan.extensions} placement="after:evidence" />}

          {!!plan.success?.length && (
            <Section id="success" title="What success looks like" className="text-zinc-900">
              <div className="grid gap-3 md:grid-cols-3">
                {plan.success.map((item) => (
                  <Card key={item.metric} className="p-5">
                    <p className="text-3xl font-black tracking-tight text-zinc-950">{item.target}</p>
                    <h3 className="mt-3 font-bold">{item.metric}</h3>
                    <p className="mt-2 text-sm leading-6 text-zinc-500">{item.note}</p>
                  </Card>
                ))}
              </div>
              {plan.problem && <ExtensionBlocks extensions={plan.extensions} placements={["after:success"]} />}
            </Section>
          )}
          {!plan.problem && <ExtensionSections extensions={plan.extensions} placement="after:success" />}

          {plan.solution && (
            <Section id="solution" title="Proposed solution">
              <Card className="overflow-hidden">
                <div className="p-6">
                  <p className="max-w-4xl text-xl font-semibold leading-8 text-zinc-900">{plan.solution.summary}</p>
                  <p className="mt-4 max-w-4xl leading-7 text-zinc-500">{plan.solution.experience}</p>
                </div>
                <div className="grid border-t border-zinc-100 md:grid-cols-[1fr_1.2fr]">
                  <div className="border-b border-zinc-100 p-5 md:border-b-0 md:border-r">
                    <p className="text-xs font-bold uppercase tracking-wider text-zinc-400">Product principles</p>
                    <List items={plan.solution.principles} icon={<Check className="size-3 text-zinc-700" />} />
                  </div>
                  <div className="p-5">
                    <p className="text-xs font-bold uppercase tracking-wider text-zinc-400">Why this approach</p>
                    <p className="mt-3 text-sm leading-7 text-zinc-600">{plan.solution.rationale}</p>
                  </div>
                </div>
              </Card>
              <div className="mt-3 grid gap-3 md:grid-cols-2">
                <Card className="p-5"><h3 className="font-bold">In scope</h3><List items={plan.scope} icon={<Check className="size-3 text-emerald-600" />} /></Card>
                <Card className="p-5"><h3 className="font-bold">Not in this cut</h3><List items={plan.non_goals} icon={<Minus className="size-3 text-zinc-400" />} /></Card>
              </div>
              {!!plan.decisions?.length && (
                <div className="mt-6" data-comment-target>
                  <h3 className="mb-3 text-lg font-bold">Key choices</h3>
                  <div className="grid gap-3 md:grid-cols-2">
                    {plan.decisions.map((item) => (
                      <Card key={item.title} className="border-l-4 border-l-zinc-700 p-5">
                        <h4 className="font-bold">{item.title}</h4>
                        <p className="mt-2 text-sm font-semibold text-zinc-800">{item.choice}</p>
                        <p className="mt-2 text-sm leading-6 text-zinc-500">{item.rationale}</p>
                      </Card>
                    ))}
                  </div>
                </div>
              )}
              <ExtensionBlocks extensions={plan.extensions} placements={["after:solution"]} />
            </Section>
          )}
          {!plan.problem && <ExtensionSections extensions={plan.extensions} placement="after:solution" />}

          {!!plan.screens?.length && (
            <Section id="screens" title="Experience and UI outline" intro="Inspect the proposed flow, screen states, rationale, and reviewer comments.">
              <Canvas
                plan={plan}
                comments={comments}
                commentMode={commentMode}
                draftActive={Boolean(draftComment)}
                onAnchor={setDraftComment}
                onOpenComments={focusComment}
                resetSignal={resetSignal}
              />
              {plan.problem && <ExtensionBlocks extensions={plan.extensions} placements={["after:screens"]} />}
            </Section>
          )}
          {!plan.problem && <ExtensionSections extensions={plan.extensions} placement="after:screens" />}

          {!plan.solution && (
            <Section id="scope" title="Scope and boundaries">
              <div className="grid gap-3 md:grid-cols-2">
                <Card className="p-5"><h3 className="font-bold">In scope</h3><List items={plan.scope} icon={<Check className="size-3 text-emerald-600" />} /></Card>
                <Card className="p-5"><h3 className="font-bold">Not in this cut</h3><List items={plan.non_goals} icon={<Minus className="size-3 text-zinc-400" />} /></Card>
              </div>
            </Section>
          )}

          {!plan.solution && !!plan.decisions?.length && (
            <Section id="decisions" title="Key decisions">
              <div className="grid gap-3 md:grid-cols-2">
                {plan.decisions.map((item) => <Card key={item.title} className="border-l-4 border-l-zinc-700 p-5"><h3 className="font-bold">{item.title}</h3><p className="mt-3 font-semibold text-zinc-800">{item.choice}</p><p className="mt-2 text-sm leading-6 text-zinc-500">{item.rationale}</p></Card>)}
              </div>
            </Section>
          )}

          {plan.problem && (plan.sample_data || plan.architecture?.length || plan.files?.length || plan.steps?.length) && (
            <Section id="technical" title="Technical plan and sample data">
              {!!plan.architecture?.length && (
                <div data-comment-target>
                  <h3 className="mb-3 text-lg font-bold">Architecture</h3>
                  <div className="grid gap-3 lg:grid-cols-3">
                    {plan.architecture.map((edge, index) => (
                      <Card key={`${edge.from}-${edge.to}-${index}`} className="p-5">
                        <div className="flex items-center gap-2 text-xs font-bold text-zinc-700"><span>{edge.from}</span><span>→</span><span>{edge.to}</span></div>
                        <p className="mt-3 text-sm leading-6 text-zinc-500">{edge.label}</p>
                      </Card>
                    ))}
                  </div>
                </div>
              )}
              {plan.sample_data && (
                <div className="mt-7">
                  <SampleData data={plan.sample_data} />
                </div>
              )}
              {!!plan.files?.length && (
                <div className="mt-7" data-comment-target>
                  <h3 className="mb-3 text-lg font-bold">File map</h3>
                  <Card className="overflow-hidden">
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-sm">
                        <thead className="bg-zinc-50 text-[11px] uppercase tracking-wider text-zinc-400"><tr><th className="p-4">Action</th><th className="p-4">Path</th><th className="p-4">Purpose</th></tr></thead>
                        <tbody>{plan.files.map((file) => <tr className="border-t border-zinc-100" key={file.path}><td className="p-4"><Badge>{file.action}</Badge></td><td className="p-4 font-mono text-xs">{file.path}</td><td className="p-4 text-zinc-500">{file.purpose}</td></tr>)}</tbody>
                      </table>
                    </div>
                  </Card>
                </div>
              )}
              {!!plan.steps?.length && (
                <div className="mt-7 space-y-3" data-comment-target>
                  <h3 className="text-lg font-bold">Implementation</h3>
                  {plan.steps.map((step, index) => (
                    <Card className="p-5" key={step.title}>
                      <div className="flex gap-4">
                        <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-zinc-900 text-sm font-black text-white">{index + 1}</span>
                        <div className="min-w-0">
                          <h4 className="font-bold">{step.title}</h4>
                          <p className="mt-2 leading-6 text-zinc-500">{step.description}</p>
                          <div className="mt-4 grid gap-4 md:grid-cols-2">
                            <div><p className="text-xs font-bold uppercase tracking-wider text-zinc-400">Reuse</p><List items={step.reuse} /></div>
                            <div><p className="text-xs font-bold uppercase tracking-wider text-zinc-400">Changes</p><List items={step.changes} /></div>
                          </div>
                          <div className="mt-4 rounded-xl bg-zinc-50 p-3 text-sm"><strong>Verify:</strong> {step.verify}</div>
                        </div>
                      </div>
                    </Card>
                  ))}
                </div>
              )}
              <ExtensionBlocks extensions={plan.extensions} placements={["after:architecture", "after:steps"]} />
            </Section>
          )}

          {!plan.problem && !!plan.architecture?.length && (
            <Section id="architecture" title="Technical architecture" intro="The system boundaries and handoffs required to support the proposed experience.">
              <div className="grid gap-3 lg:grid-cols-3">
                {plan.architecture.map((edge, index) => (
                  <Card key={`${edge.from}-${edge.to}-${index}`} className="p-5">
                    <div className="flex items-center gap-2 text-xs font-bold text-zinc-700"><span>{edge.from}</span><span>→</span><span>{edge.to}</span></div>
                    <p className="mt-3 text-sm leading-6 text-zinc-500">{edge.label}</p>
                  </Card>
                ))}
              </div>
            </Section>
          )}
          {!plan.problem && <ExtensionSections extensions={plan.extensions} placement="after:architecture" />}

          {!plan.problem && plan.sample_data && (
            <Section id="sample-data" title="Sample input data">
              <SampleData data={plan.sample_data} />
            </Section>
          )}

          {!plan.problem && !!plan.files?.length && (
            <Section id="files" title="File map">
              <Card className="overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="bg-zinc-50 text-[11px] uppercase tracking-wider text-zinc-400"><tr><th className="p-4">Action</th><th className="p-4">Path</th><th className="p-4">Purpose</th></tr></thead>
                    <tbody>{plan.files.map((file) => <tr className="border-t border-zinc-100" key={file.path}><td className="p-4"><Badge tone="blue">{file.action}</Badge></td><td className="p-4 font-mono text-xs">{file.path}</td><td className="p-4 text-zinc-500">{file.purpose}</td></tr>)}</tbody>
                  </table>
                </div>
              </Card>
            </Section>
          )}

          {!plan.problem && !!plan.steps?.length && (
            <Section id="steps" title="Implementation plan">
              <div className="space-y-3">
                {plan.steps.map((step, index) => (
                  <Card className="p-5" key={step.title}>
                    <div className="flex gap-4">
                      <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-zinc-900 text-sm font-black text-white">{index + 1}</span>
                      <div className="min-w-0">
                        <h3 className="font-bold">{step.title}</h3>
                        <p className="mt-2 leading-6 text-zinc-500">{step.description}</p>
                        <div className="mt-4 grid gap-4 md:grid-cols-2">
                          <div><p className="text-xs font-bold uppercase tracking-wider text-zinc-400">Reuse</p><List items={step.reuse} /></div>
                          <div><p className="text-xs font-bold uppercase tracking-wider text-zinc-400">Changes</p><List items={step.changes} /></div>
                        </div>
                        <div className="mt-4 rounded-xl bg-zinc-50 p-3 text-sm"><strong>Verify:</strong> {step.verify}</div>
                      </div>
                    </div>
                  </Card>
                ))}
              </div>
            </Section>
          )}
          {!plan.problem && <ExtensionSections extensions={plan.extensions} placement="after:steps" />}

          {plan.problem && (plan.ux_evaluation || plan.evals?.length || plan.verification?.length) && (
            <Section id="evaluation" title="Evals and verification">
              {plan.ux_evaluation && (
                <Card className="mb-3 p-5" data-comment-target>
                  <h3 className="font-bold">UX evaluation</h3>
                  <p className="mt-2 text-sm leading-6 text-zinc-500">{plan.ux_evaluation.summary}</p>
                  <div className="mt-4 grid gap-2 md:grid-cols-2">
                    {(plan.ux_evaluation.checks || []).map((check) => (
                      <div className="rounded-xl bg-zinc-50 p-3" key={`${check.area}-${check.finding}`}>
                        <div className="flex items-center justify-between gap-2">
                          <strong className="text-xs">{check.area}</strong>
                          <Badge>{check.status}</Badge>
                        </div>
                        <p className="mt-2 text-xs leading-5 text-zinc-500">{check.finding}</p>
                        {check.change && <p className="mt-2 text-xs leading-5 text-zinc-700"><strong>Change:</strong> {check.change}</p>}
                      </div>
                    ))}
                  </div>
                </Card>
              )}
              {!!plan.evals?.length && (
                <div className="space-y-3" data-comment-target>
                  {plan.evals.map((evaluation) => (
                    <Card className="p-5" key={evaluation.name}>
                      <div className="grid gap-5 lg:grid-cols-[1.2fr_1fr]">
                        <div>
                          <h3 className="font-bold">{evaluation.name}</h3>
                          <p className="mt-2 text-sm leading-6 text-zinc-500">{evaluation.scenario}</p>
                          <p className="mt-4 text-xs font-bold uppercase tracking-wider text-zinc-400">Success criteria</p>
                          <List items={evaluation.criteria} icon={<Check className="size-3 text-emerald-600" />} />
                        </div>
                        <div className="space-y-3">
                          <div className="rounded-xl bg-zinc-50 p-4">
                            <p className="text-xs font-bold uppercase tracking-wider text-zinc-400">Pass threshold</p>
                            <p className="mt-2 text-sm leading-6 text-zinc-700">{evaluation.threshold}</p>
                          </div>
                          <div className="rounded-xl bg-zinc-50 p-4">
                            <p className="text-xs font-bold uppercase tracking-wider text-zinc-400">Evidence</p>
                            <p className="mt-2 text-sm leading-6 text-zinc-700">{evaluation.evidence}</p>
                          </div>
                        </div>
                      </div>
                    </Card>
                  ))}
                </div>
              )}
              {!!plan.verification?.length && (
                <Card className="mt-3 p-5" data-comment-target>
                  <h3 className="font-bold">Verification</h3>
                  <List items={plan.verification} icon={<Check className="size-3 text-emerald-600" />} />
                </Card>
              )}
              <ExtensionBlocks extensions={plan.extensions} placements={["after:evals"]} />
            </Section>
          )}

          {!plan.problem && !!plan.evals?.length && (
            <Section id="evals" title="Evals" intro="Evaluation scenarios that test whether the solution improves the customer outcome—not only whether the implementation functions.">
              <div className="space-y-3">
                {plan.evals.map((evaluation) => (
                  <Card className="p-5" key={evaluation.name}>
                    <div className="grid gap-5 lg:grid-cols-[1.2fr_1fr]">
                      <div>
                        <h3 className="font-bold">{evaluation.name}</h3>
                        <p className="mt-2 text-sm leading-6 text-zinc-500">{evaluation.scenario}</p>
                        <p className="mt-4 text-xs font-bold uppercase tracking-wider text-zinc-400">Success criteria</p>
                        <List items={evaluation.criteria} icon={<Check className="size-3 text-emerald-600" />} />
                      </div>
                      <div className="space-y-3">
                        <div className="rounded-xl bg-zinc-50 p-4">
                          <p className="text-xs font-bold uppercase tracking-wider text-zinc-400">Pass threshold</p>
                          <p className="mt-2 text-sm leading-6 text-zinc-700">{evaluation.threshold}</p>
                        </div>
                        <div className="rounded-xl bg-zinc-50 p-4">
                          <p className="text-xs font-bold uppercase tracking-wider text-zinc-400">Evidence to capture</p>
                          <p className="mt-2 text-sm leading-6 text-zinc-700">{evaluation.evidence}</p>
                        </div>
                      </div>
                    </div>
                  </Card>
                ))}
              </div>
            </Section>
          )}
          {!plan.problem && <ExtensionSections extensions={plan.extensions} placement="after:evals" />}

          {plan.problem && (plan.risks?.length || plan.open_questions?.length) && (
            <Section id="risks" title="Risks and open questions">
              {!!plan.risks?.length && (
                <div className="grid gap-3 md:grid-cols-2" data-comment-target>
                  {plan.risks.map((item) => <Card key={item.risk} className="p-5"><h3 className="font-bold">{item.risk}</h3><p className="mt-2 text-sm leading-6 text-zinc-500">{item.mitigation}</p></Card>)}
                </div>
              )}
              {!!plan.open_questions?.length && (
                <div className="mt-3 grid gap-3 md:grid-cols-2" data-comment-target>
                  {plan.open_questions.map((item) => <Card key={item.question} className="p-5"><h3 className="font-bold">{item.question}</h3><List items={item.options} /><p className="mt-4 rounded-lg bg-zinc-100 p-3 text-sm text-zinc-700"><strong>Recommended:</strong> {item.recommended}</p></Card>)}
                </div>
              )}
              {!!plan.links?.length && (
                <div className="mt-3 grid gap-3 md:grid-cols-2" data-comment-target>
                  {plan.links.map((link) => <a key={link.url} href={link.url} target="_blank" rel="noreferrer"><Card className="flex items-center justify-between p-5 transition hover:border-zinc-400"><div><Badge>{link.type}</Badge><h3 className="mt-3 font-bold">{link.label}</h3></div><ExternalLink className="size-4 text-zinc-400" /></Card></a>)}
                </div>
              )}
              <ExtensionBlocks extensions={plan.extensions} placements={["before:questions", "end"]} />
            </Section>
          )}

          {!plan.problem && !!plan.risks?.length && (
            <Section id="risks" title="Risks and mitigations">
              <div className="grid gap-3 md:grid-cols-2">{plan.risks.map((item) => <Card key={item.risk} className="p-5"><h3 className="font-bold">{item.risk}</h3><p className="mt-2 text-sm leading-6 text-zinc-500">{item.mitigation}</p></Card>)}</div>
            </Section>
          )}

          {!plan.problem && <Section id="verification" title="Verification">
            <Card className="p-5"><List items={plan.verification} icon={<Check className="size-3 text-emerald-600" />} /></Card>
          </Section>}

          {!plan.problem && <ExtensionSections extensions={plan.extensions} placement="before:questions" />}

          {!plan.problem && !!plan.open_questions?.length && (
            <Section id="questions" title="Open questions">
              <div className="grid gap-3 md:grid-cols-2">{plan.open_questions.map((item) => <Card key={item.question} className="p-5"><h3 className="font-bold">{item.question}</h3><List items={item.options} /><p className="mt-4 rounded-lg bg-zinc-100 p-3 text-sm text-zinc-700"><strong>Recommended:</strong> {item.recommended}</p></Card>)}</div>
            </Section>
          )}

          {!plan.problem && !!plan.links?.length && (
            <Section id="links" title="References">
              <div className="grid gap-3 md:grid-cols-2">{plan.links.map((link) => <a key={link.url} href={link.url} target="_blank" rel="noreferrer"><Card className="flex items-center justify-between p-5 transition hover:border-zinc-400"><div><Badge>{link.type}</Badge><h3 className="mt-3 font-bold">{link.label}</h3></div><ExternalLink className="size-4 text-zinc-400" /></Card></a>)}</div>
            </Section>
          )}
          {!plan.problem && <ExtensionSections extensions={plan.extensions} placement="end" />}
        </main>
        <CommentSheet
          open={commentMode || sheetOpen}
          setOpen={(value) => {
            setSheetOpen(value);
            if (!value) setCommentMode(false);
          }}
          plan={plan}
          comments={comments}
          setComments={setComments}
          focusedComment={focusedComment}
          setFocusedComment={setFocusedComment}
          onFocusComment={focusComment}
        />
      </div>
      <DocumentCommentPins
        comments={comments}
        onOpen={focusComment}
      />
      {documentPreview && (
        <div
          className="region-draft-preview pointer-events-none fixed z-[105]"
          style={documentPreview}
        />
      )}
      <QuickComment
        draft={draftComment}
        onClose={() => {
          setDraftComment(null);
          setDocumentPreview(null);
        }}
        onSaved={(updatedComments) => {
          setComments(updatedComments);
          setDraftComment(null);
          setDocumentPreview(null);
        }}
      />
      <InlineCommentCard popover={inlineComment} onClose={() => setInlineComment(null)} />
      {toast && <div className="fixed bottom-5 left-1/2 z-[100] flex -translate-x-1/2 items-center gap-2 rounded-lg bg-zinc-900 px-4 py-3 text-sm font-semibold text-white shadow-xl"><Clipboard className="size-4" />{toast}</div>}
    </>
  );
}

function List({ items = [], icon }) {
  return (
    <ul className="mt-3 space-y-2">
      {items.map((item) => (
        <li className="flex gap-2 text-sm leading-6 text-zinc-600" key={item}>
          <span className="mt-1.5 grid size-4 shrink-0 place-items-center rounded-full bg-zinc-100">{icon || <span className="size-1 rounded-full bg-zinc-500" />}</span>
          {item}
        </li>
      ))}
    </ul>
  );
}

createRoot(document.getElementById("root")).render(<App />);
