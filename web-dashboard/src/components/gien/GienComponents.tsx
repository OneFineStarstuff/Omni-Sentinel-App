import React, { useState, ReactNode } from 'react';
import { ChevronDown, ChevronRight, X, Copy, Check, Terminal } from 'lucide-react';
import { StatusBadge } from '../ui/StatusBadge';

export interface MetricCardProps {
  label: string;
  value: string | number;
  sublabel?: string;
  threshold?: string;
  status?: string;
  sparklineData?: number[];
  onClick?: () => void;
}

export const MetricCard: React.FC<MetricCardProps> = ({
  label,
  value,
  sublabel,
  threshold,
  status = 'NOMINAL',
  sparklineData,
  onClick,
}) => {
  return (
    <div
      onClick={onClick}
      className={`bg-gray-900 border border-gray-800 rounded-xl p-4 flex flex-col justify-between transition-all ${
        onClick ? 'cursor-pointer hover:border-indigo-500/60' : ''
      }`}
    >
      <div className="flex items-start justify-between gap-2 mb-2">
        <span className="text-xs font-mono text-gray-400 uppercase tracking-wider">{label}</span>
        <StatusBadge status={status} size="sm" />
      </div>
      <div className="flex items-end justify-between gap-3 my-1">
        <div>
          <div className="text-2xl font-bold font-mono text-gray-100">{value}</div>
          {sublabel && <div className="text-xs text-gray-400 mt-0.5">{sublabel}</div>}
        </div>
        {sparklineData && sparklineData.length > 1 && (
          <div className="w-24 h-10">
            <SparklineChart
              data={sparklineData}
              color={
                status === 'CRITICAL'
                  ? '#ef4444'
                  : status === 'ELEVATED'
                  ? '#f59e0b'
                  : '#10b981'
              }
            />
          </div>
        )}
      </div>
      {threshold && (
        <div className="text-[11px] font-mono text-gray-500 border-t border-gray-800/80 pt-2 mt-2">
          Threshold: <span className="text-gray-300">{threshold}</span>
        </div>
      )}
    </div>
  );
};

export interface ExpandableSectionProps {
  title: string;
  subtitle?: string;
  badge?: string;
  defaultOpen?: boolean;
  children: ReactNode;
}

export const ExpandableSection: React.FC<ExpandableSectionProps> = ({
  title,
  subtitle,
  badge,
  defaultOpen = false,
  children,
}) => {
  const [isOpen, setIsOpen] = useState(defaultOpen);
  return (
    <div className="bg-gray-900 border border-gray-800 rounded-xl overflow-hidden">
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        aria-expanded={isOpen}
        className="w-full px-5 py-4 flex items-center justify-between text-left hover:bg-gray-800/50 transition-colors"
      >
        <div className="flex items-center gap-3 min-w-0">
          {isOpen ? (
            <ChevronDown className="w-4 h-4 text-indigo-400 shrink-0" />
          ) : (
            <ChevronRight className="w-4 h-4 text-gray-400 shrink-0" />
          )}
          <div className="min-w-0">
            <div className="text-sm font-semibold text-gray-100 font-mono truncate">{title}</div>
            {subtitle && <div className="text-xs text-gray-400 mt-0.5">{subtitle}</div>}
          </div>
        </div>
        {badge && <StatusBadge status={badge} size="sm" />}
      </button>
      {isOpen && <div className="px-5 pb-5 pt-2 border-t border-gray-800">{children}</div>}
    </div>
  );
};

export interface DetailDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: ReactNode;
}

export const DetailDrawer: React.FC<DetailDrawerProps> = ({
  isOpen,
  onClose,
  title,
  subtitle,
  children,
}) => {
  if (!isOpen) return null;
  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/70 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <div className="bg-gray-900 border-l border-gray-700 w-full max-w-2xl h-full flex flex-col shadow-2xl overflow-hidden">
        <div className="px-6 py-4 bg-gray-950 border-b border-gray-800 flex items-center justify-between">
          <div>
            <h3 className="text-base font-bold font-mono text-indigo-400">{title}</h3>
            {subtitle && <p className="text-xs font-mono text-gray-400 mt-0.5">{subtitle}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg bg-gray-800 hover:bg-gray-700 text-gray-300"
            aria-label="Close detail drawer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="p-6 overflow-y-auto flex-1 space-y-5">{children}</div>
      </div>
    </div>
  );
};

export interface ProgressBarProps {
  label?: string;
  value: number;
  max?: number;
  threshold?: number;
  colorClass?: string;
  sublabel?: string;
}

export const ProgressBar: React.FC<ProgressBarProps> = ({
  label,
  value,
  max = 100,
  threshold,
  colorClass = 'bg-indigo-500',
  sublabel,
}) => {
  const pct = Math.min(100, Math.max(0, (value / max) * 100));
  const thresholdPct = threshold ? Math.min(100, Math.max(0, (threshold / max) * 100)) : null;

  return (
    <div className="space-y-1.5 font-mono text-xs">
      <div className="flex justify-between items-center">
        {label ? <span className="text-gray-300 font-medium">{label}</span> : <span />}
        <span className="text-indigo-300 font-bold">
          {value}
          {max === 100 ? '%' : ` / ${max}`}
        </span>
      </div>
      <div className="relative h-2.5 w-full bg-gray-950 rounded-full overflow-hidden border border-gray-800">
        <div
          className={`h-full transition-all duration-300 ${colorClass}`}
          style={{ width: `${pct}%` }}
        />
        {thresholdPct !== null && (
          <div
            className="absolute top-0 bottom-0 w-0.5 bg-amber-400"
            style={{ left: `${thresholdPct}%` }}
            title={`Threshold: ${threshold}`}
          />
        )}
      </div>
      {sublabel && <div className="text-[10px] text-gray-400">{sublabel}</div>}
    </div>
  );
};

export interface SparklineChartProps {
  data: number[];
  color?: string;
  height?: number;
  width?: number;
}

export const SparklineChart: React.FC<SparklineChartProps> = ({
  data,
  color = '#6366f1',
  height = 38,
  width = 120,
}) => {
  if (!data || data.length < 2) return null;
  const min = Math.min(...data);
  const max = Math.max(...data);
  const range = max - min || 1;

  const points = data
    .map((val, i) => {
      const x = (i / (data.length - 1)) * width;
      const y = height - 4 - ((val - min) / range) * (height - 8);
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      className="w-full h-full overflow-visible"
      preserveAspectRatio="none"
      aria-label="24-hour trend sparkline"
    >
      <polyline
        fill="none"
        stroke={color}
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        points={points}
      />
    </svg>
  );
};

export interface RadarChartItem {
  label: string;
  normalizedValue: number; // 0 to 1
}

export const RadarChart: React.FC<{ items: RadarChartItem[] }> = ({ items }) => {
  const size = 280;
  const center = size / 2;
  const radius = 98;
  const count = items.length || 1;

  const getCoordinates = (index: number, rRatio: number) => {
    const angle = (Math.PI * 2 * index) / count - Math.PI / 2;
    return {
      x: center + radius * rRatio * Math.cos(angle),
      y: center + radius * rRatio * Math.sin(angle),
    };
  };

  const polygonPoints = items
    .map((item, idx) => {
      const pt = getCoordinates(idx, Math.min(1, Math.max(0.05, item.normalizedValue)));
      return `${pt.x.toFixed(1)},${pt.y.toFixed(1)}`;
    })
    .join(' ');

  return (
    <svg
      viewBox={`0 0 ${size} ${size}`}
      className="w-full max-w-[300px] mx-auto overflow-visible"
      aria-label="Normalized Systemic Risk Radar Chart"
    >
      {[0.25, 0.5, 0.75, 1.0].map((level) => (
        <circle
          key={level}
          cx={center}
          cy={center}
          r={radius * level}
          fill="none"
          stroke="#374151"
          strokeDasharray="2 2"
          strokeWidth="1"
        />
      ))}
      {items.map((item, idx) => {
        const outer = getCoordinates(idx, 1.0);
        const labelPos = getCoordinates(idx, 1.22);
        return (
          <g key={item.label}>
            <line
              x1={center}
              y1={center}
              x2={outer.x}
              y2={outer.y}
              stroke="#374151"
              strokeWidth="1"
            />
            <text
              x={labelPos.x}
              y={labelPos.y}
              textAnchor="middle"
              dominantBaseline="middle"
              fill="#cbd5e1"
              fontSize="9"
              fontFamily="monospace"
            >
              {item.label}
            </text>
          </g>
        );
      })}
      <polygon
        points={polygonPoints}
        fill="rgba(99, 102, 241, 0.28)"
        stroke="#818cf8"
        strokeWidth="2"
      />
      {items.map((item, idx) => {
        const pt = getCoordinates(idx, Math.min(1, Math.max(0.05, item.normalizedValue)));
        return <circle key={idx} cx={pt.x} cy={pt.y} r="3" fill="#22d3ee" />;
      })}
    </svg>
  );
};

export interface TimelineStep {
  id: string;
  time: string;
  title: string;
  subtitle?: string;
  status: 'COMPLETED' | 'ACTIVE' | 'PENDING';
}

export const TimelineVisualization: React.FC<{ steps: TimelineStep[] }> = ({ steps }) => {
  const width = 800;
  const height = 110;
  return (
    <div className="overflow-x-auto">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-full min-w-[640px] h-28"
        aria-label="Supervisory Timeline Visualization"
      >
        <line x1="50" y1="45" x2={width - 50} y2="45" stroke="#374151" strokeWidth="3" />
        {steps.map((step, i) => {
          const x = 50 + (i / Math.max(1, steps.length - 1)) * (width - 100);
          const color =
            step.status === 'COMPLETED'
              ? '#10b981'
              : step.status === 'ACTIVE'
              ? '#6366f1'
              : '#6b7280';
          return (
            <g key={step.id}>
              <circle cx={x} cy={45} r={9} fill={color} stroke="#111827" strokeWidth="2" />
              <text
                x={x}
                y={22}
                textAnchor="middle"
                fill="#9ca3af"
                fontSize="10"
                fontFamily="monospace"
              >
                {step.time}
              </text>
              <text
                x={x}
                y={72}
                textAnchor="middle"
                fill="#f3f4f6"
                fontSize="10"
                fontFamily="monospace"
                fontWeight="bold"
              >
                {step.title}
              </text>
              {step.subtitle && (
                <text
                  x={x}
                  y={88}
                  textAnchor="middle"
                  fill="#9ca3af"
                  fontSize="9"
                  fontFamily="monospace"
                >
                  {step.subtitle}
                </text>
              )}
            </g>
          );
        })}
      </svg>
    </div>
  );
};

export interface NodeGraphItem {
  id: string;
  label: string;
  x: number;
  y: number;
  size?: number;
  status: 'NOMINAL' | 'ELEVATED' | 'CRITICAL' | 'VERIFIED';
}

export interface NodeGraphEdge {
  from: string;
  to: string;
  label?: string;
}

export const NodeGraph: React.FC<{
  nodes: NodeGraphItem[];
  edges: NodeGraphEdge[];
  height?: number;
}> = ({ nodes, edges, height = 240 }) => {
  const nodeMap = new Map(nodes.map((n) => [n.id, n]));
  return (
    <svg
      viewBox={`0 0 680 ${height}`}
      className="w-full h-auto bg-gray-950/70 rounded-xl border border-gray-800"
      aria-label="Topology Node Graph"
    >
      {edges.map((edge, idx) => {
        const s = nodeMap.get(edge.from);
        const t = nodeMap.get(edge.to);
        if (!s || !t) return null;
        return (
          <g key={idx}>
            <line
              x1={s.x}
              y1={s.y}
              x2={t.x}
              y2={t.y}
              stroke="#374151"
              strokeWidth="1.5"
              strokeDasharray="3 3"
            />
          </g>
        );
      })}
      {nodes.map((node) => {
        const fill =
          node.status === 'CRITICAL'
            ? '#ef4444'
            : node.status === 'ELEVATED'
            ? '#f59e0b'
            : node.status === 'VERIFIED'
            ? '#22d3ee'
            : '#10b981';
        const r = node.size || 14;
        return (
          <g key={node.id}>
            <circle
              cx={node.x}
              cy={node.y}
              r={r}
              fill={fill}
              fillOpacity={0.22}
              stroke={fill}
              strokeWidth="2"
            />
            <circle cx={node.x} cy={node.y} r={4} fill={fill} />
            <text
              x={node.x}
              y={node.y + r + 13}
              textAnchor="middle"
              fill="#e5e7eb"
              fontSize="10"
              fontFamily="monospace"
            >
              {node.label}
            </text>
          </g>
        );
      })}
    </svg>
  );
};

export interface CodeBlockProps {
  title?: string;
  language?: string;
  code: string;
}

export const CodeBlock: React.FC<CodeBlockProps> = ({
  title = 'Policy / Specification',
  language = 'rego',
  code,
}) => {
  const [copied, setCopied] = useState(false);

  const handleCopy = () => {
    navigator.clipboard?.writeText(code);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div className="bg-gray-950 border border-gray-800 rounded-xl overflow-hidden font-mono text-xs">
      <div className="px-4 py-2 bg-gray-900 border-b border-gray-800 flex items-center justify-between">
        <div className="flex items-center gap-2 text-indigo-400">
          <Terminal className="w-3.5 h-3.5" />
          <span className="font-bold">{title}</span>
          <span className="text-[10px] px-1.5 py-0.5 rounded bg-gray-800 text-gray-400 uppercase">
            {language}
          </span>
        </div>
        <button
          type="button"
          onClick={handleCopy}
          className="px-2 py-1 rounded bg-gray-800 hover:bg-gray-700 text-gray-300 flex items-center gap-1 text-[10px]"
        >
          {copied ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
          {copied ? 'COPIED' : 'COPY'}
        </button>
      </div>
      <pre className="p-4 text-emerald-300/90 overflow-x-auto leading-relaxed whitespace-pre-wrap">
        {code}
      </pre>
    </div>
  );
};

export interface TaggedDocumentProps {
  title: string;
  abstractText: string;
  content?: ReactNode;
  children?: ReactNode;
  badge?: string;
  filingRef?: string;
}

export const TaggedDocument: React.FC<TaggedDocumentProps> = ({
  title,
  abstractText,
  content,
  children,
  badge = 'NOMINAL',
  filingRef = 'SGR-028-CFE-2026-07-001',
}) => {
  return (
    <div className="bg-gray-900 border border-gray-800 rounded-xl p-6 space-y-5 shadow-lg">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-gray-800 pb-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <span className="px-2 py-0.5 rounded bg-indigo-950/90 border border-indigo-700 text-indigo-300 font-mono text-xs font-bold">
              &lt;title&gt;
            </span>
            <span className="text-xs font-mono text-cyan-400">{filingRef}</span>
          </div>
          <h2 className="text-lg font-bold text-gray-100 font-mono">{title}</h2>
          <div className="text-[10px] font-mono text-indigo-400/70">&lt;/title&gt;</div>
        </div>
        <StatusBadge status={badge} size="lg" />
      </div>

      <div className="bg-gray-950/80 border border-gray-800 rounded-lg p-4 space-y-2">
        <div className="text-xs font-mono font-bold text-cyan-400">&lt;abstract&gt;</div>
        <p className="text-sm text-gray-300 leading-relaxed font-sans">{abstractText}</p>
        <div className="text-[10px] font-mono text-cyan-400/70">&lt;/abstract&gt;</div>
      </div>

      <div className="space-y-2">
        <div className="text-xs font-mono font-bold text-emerald-400">&lt;content&gt;</div>
        <div className="text-sm text-gray-200 space-y-4 pl-2 border-l-2 border-emerald-800/50">
          {content ?? children}
        </div>
        <div className="text-[10px] font-mono text-emerald-400/70">&lt;/content&gt;</div>
      </div>
    </div>
  );
};
